/*! Invoice USDC Kit core v1.0.0: invoice math, CSV/JSON export, USDC payment links. MIT-style per LICENSE. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.InvoiceCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CURRENCIES = {
    KRW: { decimals: 0, prefix: '₩', suffix: '' },
    USD: { decimals: 2, prefix: '$', suffix: '' },
    USDC: { decimals: 2, prefix: '', suffix: ' USDC' }
  };

  // Native (Circle-issued) USDC contracts. Always double-check before sending large amounts.
  var USDC_NETWORKS = {
    ethereum: { chainId: 1, name: 'Ethereum', contract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' },
    base: { chainId: 8453, name: 'Base', contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' },
    polygon: { chainId: 137, name: 'Polygon PoS', contract: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359' },
    arbitrum: { chainId: 42161, name: 'Arbitrum One', contract: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831' },
    optimism: { chainId: 10, name: 'OP Mainnet', contract: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85' }
  };

  var USDC_TOKEN_DECIMALS = 6;
  var RATE_SCALE = 3; // percentages accept up to 3 decimals (e.g. 3.3, 10, 12.875)
  var QTY_SCALE = 4;

  function InvoiceError(message, field) {
    var e = new Error(message);
    e.name = 'InvoiceError';
    e.field = field;
    return e;
  }

  function pow10(n) { var r = 1n; for (var i = 0; i < n; i++) r *= 10n; return r; }

  // Parse a non-negative decimal (string or number) into a BigInt scaled by 10^scale, rounding half up.
  function parseScaled(value, scale, field) {
    if (value === null || value === undefined || value === '') return 0n;
    var s = String(value).trim().replace(/[,\s_]/g, '');
    var m = /^\+?(\d*)(?:\.(\d*))?$/.exec(s);
    if (!m || (m[1] === '' && (m[2] === undefined || m[2] === ''))) {
      throw InvoiceError('Invalid number: "' + value + '"', field);
    }
    var intPart = m[1] || '0';
    var frac = m[2] || '';
    var kept = (frac + '0'.repeat(scale)).slice(0, scale);
    var result = BigInt(intPart) * pow10(scale) + BigInt(kept || '0');
    if (frac.length > scale && frac.charCodeAt(scale) >= 53 /* '5' */) result += 1n;
    return result;
  }

  // Half-up division for non-negative BigInts.
  function divRound(a, b) { return (2n * a + b) / (2n * b); }

  function toSafeNumber(big, field) {
    if (big > BigInt(Number.MAX_SAFE_INTEGER)) throw InvoiceError('Amount too large', field);
    return Number(big);
  }

  function currencyInfo(code) {
    var c = CURRENCIES[code];
    if (!c) throw InvoiceError('Unsupported currency: ' + code, 'currency');
    return c;
  }

  function toMinor(value, currency) {
    return toSafeNumber(parseScaled(value, currencyInfo(currency).decimals, 'amount'), 'amount');
  }

  function minorToDecimalString(minor, currency) {
    var d = currencyInfo(currency).decimals;
    var big = BigInt(minor);
    var neg = big < 0n;
    if (neg) big = -big;
    var p = pow10(d);
    var intPart = (big / p).toString();
    var frac = d ? '.' + (big % p).toString().padStart(d, '0') : '';
    return (neg ? '-' : '') + intPart + frac;
  }

  function formatMoney(minor, currency) {
    var c = currencyInfo(currency);
    var plain = minorToDecimalString(minor, currency);
    var neg = plain.charAt(0) === '-';
    if (neg) plain = plain.slice(1);
    var parts = plain.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + c.prefix + parts.join('.') + c.suffix;
  }

  function computeInvoice(inv) {
    var currency = inv.currency || 'USD';
    var d = currencyInfo(currency).decimals;
    var items = Array.isArray(inv.items) ? inv.items : [];
    var lines = [];
    var subtotal = 0n;
    items.forEach(function (it, i) {
      var qty = parseScaled(it.quantity === undefined ? 1 : it.quantity, QTY_SCALE, 'items.' + i + '.quantity');
      var unit = parseScaled(it.unitPrice, d, 'items.' + i + '.unitPrice');
      var amount = divRound(qty * unit, pow10(QTY_SCALE));
      subtotal += amount;
      lines.push({ description: String(it.description || ''), quantity: String(it.quantity === undefined ? 1 : it.quantity), unitMinor: toSafeNumber(unit), amountMinor: toSafeNumber(amount) });
    });

    var discount = parseScaled(inv.discount, d, 'discount');
    if (discount > subtotal) throw InvoiceError('Discount exceeds subtotal', 'discount');
    var afterDiscount = subtotal - discount;

    var taxMode = inv.taxMode || 'exclusive';
    if (['exclusive', 'inclusive', 'none'].indexOf(taxMode) < 0) throw InvoiceError('Invalid tax mode', 'taxMode');
    var rate = taxMode === 'none' ? 0n : parseScaled(inv.taxRate, RATE_SCALE, 'taxRate');
    var hundred = 100n * pow10(RATE_SCALE);
    if (rate > hundred) throw InvoiceError('Tax rate must be 0-100%', 'taxRate');
    var net, tax;
    if (taxMode === 'inclusive') {
      net = divRound(afterDiscount * hundred, hundred + rate);
      tax = afterDiscount - net;
    } else {
      net = afterDiscount;
      tax = divRound(net * rate, hundred);
    }
    var gross = net + tax;

    var wRate = parseScaled(inv.withholdingRate, RATE_SCALE, 'withholdingRate');
    if (wRate > hundred) throw InvoiceError('Withholding rate must be 0-100%', 'withholdingRate');
    var withholding = divRound(net * wRate, hundred);
    var total = gross - withholding;
    if (total < 0n) throw InvoiceError('Total cannot be negative', 'withholdingRate');

    var depRate = parseScaled(inv.depositPercent === undefined ? 0 : inv.depositPercent, RATE_SCALE, 'depositPercent');
    if (depRate > hundred) throw InvoiceError('Deposit must be 0-100%', 'depositPercent');
    var deposit = divRound(total * depRate, hundred);
    var finalPart = total - deposit;

    return {
      currency: currency,
      lines: lines,
      subtotalMinor: toSafeNumber(subtotal),
      discountMinor: toSafeNumber(discount),
      netMinor: toSafeNumber(net),
      taxMinor: toSafeNumber(tax),
      grossMinor: toSafeNumber(gross),
      withholdingMinor: toSafeNumber(withholding),
      totalMinor: toSafeNumber(total),
      depositMinor: toSafeNumber(deposit),
      finalMinor: toSafeNumber(finalPart),
      hasSplit: depRate > 0n && depRate < hundred
    };
  }

  function amountDueMinor(totals, stage) {
    if (stage === 'deposit') return totals.depositMinor;
    if (stage === 'final') return totals.finalMinor;
    return totals.totalMinor;
  }

  // Convert an invoice amount (minor units) into USDC cents. KRW needs a KRW-per-USDC rate.
  function usdcMinorFor(minor, currency, krwPerUsdc) {
    if (currency === 'USDC' || currency === 'USD') return minor;
    if (currency === 'KRW') {
      var rate = parseScaled(krwPerUsdc, 4, 'krwPerUsdc');
      if (rate <= 0n) throw InvoiceError('Enter a KRW per USDC rate', 'krwPerUsdc');
      return toSafeNumber(divRound(BigInt(minor) * 100n * pow10(4), rate));
    }
    throw InvoiceError('Unsupported currency: ' + currency, 'currency');
  }

  function usdcTokenUnits(usdcMinor) {
    return (BigInt(usdcMinor) * pow10(USDC_TOKEN_DECIMALS - 2)).toString();
  }

  function isEvmAddress(a) { return typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a.trim()); }

  function networkInfo(key) {
    var n = USDC_NETWORKS[key];
    if (!n) throw InvoiceError('Unknown network: ' + key, 'network');
    return n;
  }

  // EIP-681 payment request: wallets that support it pre-fill a USDC transfer.
  function eip681Uri(networkKey, to, usdcMinor) {
    if (!isEvmAddress(to)) throw InvoiceError('Invalid wallet address', 'wallet');
    var n = networkInfo(networkKey);
    return 'ethereum:' + n.contract + '@' + n.chainId + '/transfer?address=' + to.trim() + '&uint256=' + usdcTokenUnits(usdcMinor);
  }

  // Calldata for ERC-20 transfer(address,uint256).
  function erc20TransferData(to, tokenUnits) {
    if (!isEvmAddress(to)) throw InvoiceError('Invalid wallet address', 'wallet');
    return '0xa9059cbb' + to.trim().slice(2).toLowerCase().padStart(64, '0') + BigInt(tokenUnits).toString(16).padStart(64, '0');
  }

  function csvText(v) {
    var s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // block spreadsheet formula injection
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(inv, totals) {
    var t = totals || computeInvoice(inv);
    var cur = t.currency;
    var money = function (m) { return minorToDecimalString(m, cur); };
    var rows = [['type', 'description', 'quantity', 'unit_price', 'amount', 'currency']];
    rows.push(['meta', 'invoice_number', '', '', csvText(inv.number), '']);
    rows.push(['meta', 'issue_date', '', '', csvText(inv.issueDate), '']);
    rows.push(['meta', 'due_date', '', '', csvText(inv.dueDate), '']);
    rows.push(['meta', 'client', '', '', csvText(inv.client && inv.client.name), '']);
    t.lines.forEach(function (l) {
      rows.push(['item', csvText(l.description), csvText(l.quantity), money(l.unitMinor), money(l.amountMinor), cur]);
    });
    var summary = [
      ['subtotal', t.subtotalMinor], ['discount', t.discountMinor], ['net', t.netMinor], ['tax', t.taxMinor],
      ['withholding', t.withholdingMinor], ['total', t.totalMinor], ['deposit', t.depositMinor], ['final', t.finalMinor]
    ];
    summary.forEach(function (s) { rows.push(['summary', s[0], '', '', money(s[1]), cur]); });
    return rows.map(function (r) { return r.join(','); }).join('\r\n') + '\r\n';
  }

  function todayISO(offsetDays) {
    var d = new Date(Date.now() + (offsetDays || 0) * 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function defaultInvoice() {
    return {
      version: 1,
      lang: 'en',
      number: 'INV-' + todayISO().replace(/-/g, '') + '-001',
      issueDate: todayISO(),
      dueDate: todayISO(14),
      currency: 'USD',
      from: { name: 'Your Studio', email: 'hello@example.com', address: '', taxId: '' },
      client: { name: 'Client Co.', email: '', address: '', taxId: '' },
      items: [
        { description: 'Discovery & scoping', quantity: '1', unitPrice: '600' },
        { description: 'Automation build (hours)', quantity: '12', unitPrice: '95' }
      ],
      discount: '0',
      taxMode: 'exclusive',
      taxRate: '0',
      withholdingRate: '0',
      depositPercent: '50',
      stage: 'deposit',
      bankDetails: '',
      acceptUsdc: true,
      usdcNetwork: 'base',
      wallet: '',
      krwPerUsdc: '1400',
      notes: 'Thank you for your business.'
    };
  }

  var TEXT_FIELDS = ['number', 'issueDate', 'dueDate', 'bankDetails', 'wallet', 'notes', 'discount', 'taxRate', 'withholdingRate', 'depositPercent', 'krwPerUsdc'];
  var PARTY_FIELDS = ['name', 'email', 'address', 'taxId'];

  function clip(s, n) { return String(s === null || s === undefined ? '' : s).slice(0, n); }

  // Accept untrusted JSON (imports, share links) and return a clean invoice object.
  function normalizeInvoice(raw) {
    var base = defaultInvoice();
    if (!raw || typeof raw !== 'object') throw InvoiceError('Invoice JSON must be an object');
    var out = base;
    TEXT_FIELDS.forEach(function (f) { if (raw[f] !== undefined) out[f] = clip(raw[f], 2000); });
    ['from', 'client'].forEach(function (p) {
      var src = raw[p] && typeof raw[p] === 'object' ? raw[p] : {};
      out[p] = {};
      PARTY_FIELDS.forEach(function (f) { out[p][f] = clip(src[f], 500); });
    });
    if (raw.lang === 'ko' || raw.lang === 'en') out.lang = raw.lang;
    if (CURRENCIES[raw.currency]) out.currency = raw.currency;
    if (['exclusive', 'inclusive', 'none'].indexOf(raw.taxMode) >= 0) out.taxMode = raw.taxMode;
    if (['full', 'deposit', 'final'].indexOf(raw.stage) >= 0) out.stage = raw.stage;
    if (USDC_NETWORKS[raw.usdcNetwork]) out.usdcNetwork = raw.usdcNetwork;
    if (typeof raw.acceptUsdc === 'boolean') out.acceptUsdc = raw.acceptUsdc;
    if (Array.isArray(raw.items)) {
      out.items = raw.items.slice(0, 200).map(function (it) {
        it = it && typeof it === 'object' ? it : {};
        return { description: clip(it.description, 500), quantity: clip(it.quantity === undefined ? '1' : it.quantity, 30), unitPrice: clip(it.unitPrice, 30) };
      });
    }
    computeInvoice(out); // throws on invalid numbers
    return out;
  }

  function bytesToB64url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function encodeShare(inv) {
    return bytesToB64url(new TextEncoder().encode(JSON.stringify(inv)));
  }

  function decodeShare(token) {
    var b64 = String(token).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return normalizeInvoice(JSON.parse(new TextDecoder().decode(bytes)));
  }

  return {
    CURRENCIES: CURRENCIES,
    USDC_NETWORKS: USDC_NETWORKS,
    parseScaled: parseScaled,
    toMinor: toMinor,
    minorToDecimalString: minorToDecimalString,
    formatMoney: formatMoney,
    computeInvoice: computeInvoice,
    amountDueMinor: amountDueMinor,
    usdcMinorFor: usdcMinorFor,
    usdcTokenUnits: usdcTokenUnits,
    isEvmAddress: isEvmAddress,
    eip681Uri: eip681Uri,
    erc20TransferData: erc20TransferData,
    toCSV: toCSV,
    defaultInvoice: defaultInvoice,
    normalizeInvoice: normalizeInvoice,
    encodeShare: encodeShare,
    decodeShare: decodeShare
  };
});

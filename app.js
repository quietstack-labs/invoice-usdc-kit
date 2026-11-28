/* Invoice USDC Kit UI. All rendering uses textContent / DOM APIs (no innerHTML with user data). */
(function () {
  'use strict';
  var C = window.InvoiceCore;
  var CFG = window.INVOICE_KIT_CONFIG || {};
  var STORE_KEY = 'invoice-usdc-kit:draft:v1';
  var UI_LANG_KEY = 'invoice-usdc-kit:ui-lang';

  var I18N = {
    en: {
      appName: 'Invoice USDC Kit', new: 'New', importJson: 'Import JSON', exportJson: 'Export JSON', exportCsv: 'Export CSV',
      shareLink: 'Copy pay link', printPdf: 'Download PDF', clientBanner: 'You are viewing an invoice shared with you. Nothing is sent to any server.',
      editCopy: 'Edit a copy', sectionInvoice: 'Invoice', invoiceNo: 'Invoice #', issueDate: 'Issue date', dueDate: 'Due date',
      currency: 'Currency', invoiceLang: 'Invoice language', from: 'From', billTo: 'Bill to', name: 'Name / company', email: 'Email',
      address: 'Address', taxId: 'Tax / business ID', items: 'Line items', addItem: '+ Add item', sectionTax: 'Tax, withholding & split',
      discount: 'Discount (amount)', taxMode: 'Tax mode', taxExclusive: 'Add tax on top', taxInclusive: 'Prices include tax', taxNone: 'No tax',
      taxRate: 'Tax / VAT %', withholdingRate: 'Withholding % (e.g. 3.3)', depositPercent: 'Deposit %', stage: 'This invoice requests',
      stageDeposit: 'Deposit', stageFinal: 'Final balance', stageFull: 'Full amount', presets: 'Presets:', presetKrVat: 'KR VAT 10%',
      presetKrFree: 'KR freelancer 3.3%', presetSplit: '50/50 split', presetNone: 'No tax', sectionPayment: 'Payment',
      bankDetails: 'Bank / wire / PayPal details', acceptUsdc: 'Accept USDC (EVM)', network: 'Network', wallet: 'Your wallet address (0x…)',
      krwPerUsdc: 'KRW per 1 USDC', notes: 'Notes / terms',
      privacy: 'Private by design: everything runs in your browser. No account, no server, no tracking. Your draft is saved only in this browser.',
      ctaTitle: 'Run this under your own brand.', ctaText: 'Get the full white-label source (license, tests, Gumroad-ready docs).',
      ctaBuy: 'Buy White-Label Source — $17.40 (40% OFF · CYBER40)', ctaCustom: 'Need Custom Automation? ($1,900)',
      description: 'Description', qty: 'Qty', unitPrice: 'Unit price', amount: 'Amount', remove: 'Remove',
      copied: 'Copied', linkCopied: 'Pay link copied. Anyone with the link can view this invoice.', saved: 'Downloaded',
      imported: 'Invoice imported', importFailed: 'Could not import: ', confirmNew: 'Start a new invoice? The current draft will be replaced.',
      noMetaMask: 'No browser wallet found. Copy the address or scan the QR code instead.', txSent: 'Transaction sent: ',
      walletHint: 'Add a valid 0x wallet address to show the USDC QR code.', rateHint: 'Add a KRW per USDC rate to show the USDC amount.'
    },
    ko: {
      appName: '인보이스 USDC 키트', new: '새로 만들기', importJson: 'JSON 불러오기', exportJson: 'JSON 내보내기', exportCsv: 'CSV 내보내기',
      shareLink: '결제 링크 복사', printPdf: 'PDF 다운로드', clientBanner: '공유받은 청구서를 보고 있습니다. 어떤 서버로도 전송되지 않습니다.',
      editCopy: '사본 편집', sectionInvoice: '청구서', invoiceNo: '청구서 번호', issueDate: '발행일', dueDate: '지급 기한',
      currency: '통화', invoiceLang: '청구서 언어', from: '공급자', billTo: '청구 대상', name: '이름 / 상호', email: '이메일',
      address: '주소', taxId: '사업자등록번호', items: '품목', addItem: '+ 품목 추가', sectionTax: '세금 · 원천징수 · 분할',
      discount: '할인 (금액)', taxMode: '세금 방식', taxExclusive: '별도 부과', taxInclusive: '단가에 포함', taxNone: '세금 없음',
      taxRate: '부가세 %', withholdingRate: '원천징수 % (예: 3.3)', depositPercent: '선금 %', stage: '이번 청구',
      stageDeposit: '선금', stageFinal: '잔금', stageFull: '전액', presets: '프리셋:', presetKrVat: '부가세 10%',
      presetKrFree: '프리랜서 3.3%', presetSplit: '선금/잔금 50:50', presetNone: '세금 없음', sectionPayment: '결제',
      bankDetails: '계좌 / 송금 정보', acceptUsdc: 'USDC (EVM) 결제 허용', network: '네트워크', wallet: '받을 지갑 주소 (0x…)',
      krwPerUsdc: '1 USDC 당 원화', notes: '비고 / 조건',
      privacy: '모든 처리는 브라우저 안에서만 이뤄집니다. 계정·서버·추적이 없으며, 초안은 이 브라우저에만 저장됩니다.',
      ctaTitle: '내 브랜드로 운영하세요.', ctaText: '화이트라벨 전체 소스(라이선스, 테스트, 판매용 문서 포함).',
      ctaBuy: '화이트라벨 소스 구매 — $17.40 (40% 할인 · CYBER40)', ctaCustom: '맞춤 자동화 의뢰 ($1,900)',
      description: '내역', qty: '수량', unitPrice: '단가', amount: '금액', remove: '삭제',
      copied: '복사됨', linkCopied: '결제 링크를 복사했습니다. 링크가 있는 사람은 이 청구서를 볼 수 있습니다.', saved: '다운로드됨',
      imported: '불러왔습니다', importFailed: '불러오기 실패: ', confirmNew: '새 청구서를 시작할까요? 현재 초안이 대체됩니다.',
      noMetaMask: '브라우저 지갑이 없습니다. 주소를 복사하거나 QR 코드를 스캔하세요.', txSent: '트랜잭션 전송됨: ',
      walletHint: 'USDC QR 코드를 표시하려면 올바른 0x 지갑 주소를 입력하세요.', rateHint: 'USDC 금액을 표시하려면 환율(1 USDC 당 원화)을 입력하세요.'
    }
  };

  // Labels printed on the invoice itself (follow invoice language, not UI language).
  var DOC = {
    en: {
      title: 'INVOICE', number: 'Invoice #', issued: 'Issued', due: 'Due', from: 'From', billTo: 'Bill to', taxId: 'Tax ID',
      description: 'Description', qty: 'Qty', unitPrice: 'Unit price', amount: 'Amount', subtotal: 'Subtotal', discount: 'Discount',
      net: 'Net (supply value)', tax: 'Tax / VAT', taxIncl: 'incl.', withholding: 'Withholding', total: 'Total',
      deposit: 'Deposit', final: 'Final balance', dueNow: 'Amount due now', paid: 'Payment', bank: 'Bank / transfer',
      usdc: 'Pay with USDC', network: 'Network', token: 'Token contract', wallet: 'Send to', usdcAmount: 'USDC amount',
      rate: 'Rate', copy: 'Copy', payMetaMask: 'Pay with MetaMask', scan: 'Scan with a wallet app (EIP-681)',
      warn: 'Send only native USDC on the network shown. Transfers on the wrong network may be lost.', notes: 'Notes',
      stage: { deposit: 'Deposit invoice', final: 'Final balance invoice', full: '' }
    },
    ko: {
      title: '청구서', number: '청구서 번호', issued: '발행일', due: '지급 기한', from: '공급자', billTo: '청구 대상', taxId: '사업자번호',
      description: '내역', qty: '수량', unitPrice: '단가', amount: '금액', subtotal: '소계', discount: '할인',
      net: '공급가액', tax: '부가세', taxIncl: '포함', withholding: '원천징수', total: '청구 합계',
      deposit: '선금', final: '잔금', dueNow: '이번 청구 금액', paid: '결제', bank: '계좌 이체',
      usdc: 'USDC 결제', network: '네트워크', token: '토큰 컨트랙트', wallet: '받는 주소', usdcAmount: 'USDC 금액',
      rate: '환율', copy: '복사', payMetaMask: 'MetaMask로 결제', scan: '지갑 앱으로 스캔 (EIP-681)',
      warn: '표시된 네트워크의 네이티브 USDC만 보내세요. 다른 네트워크로 보내면 분실될 수 있습니다.', notes: '비고',
      stage: { deposit: '선금 청구', final: '잔금 청구', full: '' }
    }
  };

  var state;
  var uiLang = 'en';
  var clientView = false;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function t(key) { return (I18N[uiLang] && I18N[uiLang][key]) || I18N.en[key] || key; }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'class') el.className = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  function storageGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storageSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function copyText(text) {
    var done = function () { toast(t('copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    }
    fallbackCopy(text); done();
    return Promise.resolve();
  }
  function fallbackCopy(text) {
    var ta = h('textarea', { style: 'position:fixed;opacity:0' });
    ta.value = text;
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    ta.remove();
  }

  function download(name, mime, content) {
    var blob = new Blob([content], { type: mime });
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast(t('saved') + ': ' + name);
  }

  function safeName() { return String(state.number || 'invoice').replace(/[^\w.-]+/g, '_').slice(0, 60) || 'invoice'; }

  // ---------- state <-> form ----------
  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, obj); }
  function setPath(obj, path, v) {
    var ks = path.split('.'), last = ks.pop();
    var tgt = ks.reduce(function (o, k) { return o[k] = o[k] || {}; }, obj);
    tgt[last] = v;
  }

  function fillForm() {
    $all('[data-field]').forEach(function (el) {
      var v = getPath(state, el.getAttribute('data-field'));
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v === undefined ? '' : v;
    });
    renderItems();
  }

  function renderItems() {
    var wrap = $('#items');
    wrap.textContent = '';
    wrap.appendChild(h('div', { class: 'item-row head' }, h('span', { text: t('description') }), h('span', { text: t('qty') }), h('span', { text: t('unitPrice') }), h('span')));
    state.items.forEach(function (it, i) {
      var mk = function (key, cls, mode) {
        var inp = h('input', { class: cls, 'aria-label': t(key === 'unitPrice' ? 'unitPrice' : key === 'quantity' ? 'qty' : 'description') });
        if (mode) inp.setAttribute('inputmode', mode);
        inp.value = it[key];
        inp.addEventListener('input', function () { state.items[i][key] = inp.value; update(); });
        return inp;
      };
      wrap.appendChild(h('div', { class: 'item-row' },
        mk('description', 'desc'), mk('quantity', 'num', 'decimal'), mk('unitPrice', 'num', 'decimal'),
        h('button', { type: 'button', class: 'icon', title: t('remove'), 'aria-label': t('remove'), text: '×', onclick: function () { state.items.splice(i, 1); renderItems(); update(); } })
      ));
    });
  }

  function applyUiLang() {
    document.documentElement.lang = uiLang;
    $all('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $('#btn-lang').textContent = uiLang === 'en' ? '한국어' : 'English';
    if (CFG.brandName) $('#brand-name').textContent = CFG.brandName;
    renderItems();
  }

  // ---------- preview ----------
  function row(label, value, cls) { return h('tr', { class: cls || '' }, h('th', { scope: 'row', text: label }), h('td', { text: value })); }

  function party(L, label, p) {
    return h('div', { class: 'party' },
      h('div', { class: 'label', text: label }),
      h('div', { class: 'pname', text: p.name || '' }),
      p.email ? h('div', { text: p.email }) : null,
      p.address ? h('div', { class: 'pre', text: p.address }) : null,
      p.taxId ? h('div', { text: L.taxId + ': ' + p.taxId }) : null);
  }

  function qrSvg(text) {
    var q = window.QR.encode(text), s = window.QR.toSvgPath(q, 4);
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + s.viewBox + ' ' + s.viewBox);
    svg.setAttribute('class', 'qr');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR code');
    svg.setAttribute('shape-rendering', 'crispEdges');
    var bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('width', s.viewBox); bg.setAttribute('height', s.viewBox); bg.setAttribute('fill', '#fff');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', s.path); path.setAttribute('fill', '#000');
    svg.appendChild(bg); svg.appendChild(path);
    return svg;
  }

  function usdcBlock(L, totals, dueMinor) {
    if (!state.acceptUsdc) return null;
    var net = C.USDC_NETWORKS[state.usdcNetwork];
    var box = h('div', { class: 'usdc' }, h('div', { class: 'label', text: L.usdc }));
    var usdcMinor;
    try { usdcMinor = C.usdcMinorFor(dueMinor, state.currency, state.krwPerUsdc); }
    catch (e) { if (!clientView) box.appendChild(h('p', { class: 'hint no-print', text: t('rateHint') })); return box; }
    if (!C.isEvmAddress(state.wallet)) { if (!clientView) box.appendChild(h('p', { class: 'hint no-print', text: t('walletHint') })); return box; }
    var wallet = state.wallet.trim();
    var uri = C.eip681Uri(state.usdcNetwork, wallet, usdcMinor);
    var info = h('table', { class: 'kv' },
      row(L.usdcAmount, C.formatMoney(usdcMinor, 'USDC'), 'strong'),
      state.currency === 'KRW' ? row(L.rate, '1 USDC = ' + C.formatMoney(C.toMinor(state.krwPerUsdc, 'KRW'), 'KRW')) : null,
      row(L.network, net.name + ' (chain ' + net.chainId + ')'),
      row(L.token, net.contract));
    var addr = h('div', { class: 'addr' }, h('span', { class: 'label', text: L.wallet }), h('code', { text: wallet }),
      h('button', { type: 'button', class: 'ghost small no-print', text: L.copy, onclick: function () { copyText(wallet); } }));
    var pay = h('button', { type: 'button', class: 'primary small no-print', text: L.payMetaMask, onclick: function () { payWithWallet(net, wallet, usdcMinor); } });
    box.appendChild(h('div', { class: 'usdc-grid' },
      h('div', null, info, addr, pay, h('p', { class: 'warn', text: L.warn })),
      h('figure', { class: 'qr-fig' }, qrSvg(uri), h('figcaption', { text: L.scan }))));
    return box;
  }

  function renderPreview() {
    var L = DOC[state.lang] || DOC.en;
    var paper = $('#paper');
    var err = $('#error');
    var totals;
    try { totals = C.computeInvoice(state); err.hidden = true; }
    catch (e) { err.textContent = e.message; err.hidden = false; return; }
    var cur = state.currency;
    var fm = function (m) { return C.formatMoney(m, cur); };
    var dueMinor = C.amountDueMinor(totals, state.stage);

    var lines = h('tbody');
    totals.lines.forEach(function (l) {
      lines.appendChild(h('tr', null, h('td', { text: l.description }), h('td', { class: 'num', text: l.quantity }), h('td', { class: 'num', text: fm(l.unitMinor) }), h('td', { class: 'num', text: fm(l.amountMinor) })));
    });

    var sums = h('table', { class: 'sums' },
      row(L.subtotal, fm(totals.subtotalMinor)),
      totals.discountMinor ? row(L.discount, '-' + fm(totals.discountMinor)) : null,
      state.taxMode !== 'none' ? row(L.net, fm(totals.netMinor)) : null,
      state.taxMode !== 'none' ? row(L.tax + ' ' + (state.taxRate || 0) + '%' + (state.taxMode === 'inclusive' ? ' (' + L.taxIncl + ')' : ''), fm(totals.taxMinor)) : null,
      totals.withholdingMinor ? row(L.withholding + ' ' + state.withholdingRate + '%', '-' + fm(totals.withholdingMinor)) : null,
      row(L.total, fm(totals.totalMinor), 'total'),
      totals.hasSplit ? row(L.deposit + ' ' + state.depositPercent + '%', fm(totals.depositMinor), state.stage === 'deposit' ? 'hl' : '') : null,
      totals.hasSplit ? row(L.final, fm(totals.finalMinor), state.stage === 'final' ? 'hl' : '') : null);

    var stageLabel = totals.hasSplit ? L.stage[state.stage] : '';
    paper.textContent = '';
    paper.appendChild(h('header', { class: 'doc-head' },
      h('div', null, h('h1', { text: L.title }), stageLabel ? h('div', { class: 'stage', text: stageLabel }) : null),
      h('table', { class: 'kv meta' }, row(L.number, state.number || ''), row(L.issued, state.issueDate || ''), row(L.due, state.dueDate || ''))));
    paper.appendChild(h('div', { class: 'parties' }, party(L, L.from, state.from || {}), party(L, L.billTo, state.client || {})));
    paper.appendChild(h('table', { class: 'lines' },
      h('thead', null, h('tr', null, h('th', { text: L.description }), h('th', { class: 'num', text: L.qty }), h('th', { class: 'num', text: L.unitPrice }), h('th', { class: 'num', text: L.amount }))),
      lines));
    paper.appendChild(sums);
    paper.appendChild(h('div', { class: 'due-now' }, h('span', { text: L.dueNow }), h('strong', { text: fm(dueMinor) })));
    if (state.bankDetails) paper.appendChild(h('div', { class: 'pay-block' }, h('div', { class: 'label', text: L.bank }), h('div', { class: 'pre', text: state.bankDetails })));
    var u = usdcBlock(L, totals, dueMinor);
    if (u) paper.appendChild(u);
    if (state.notes) paper.appendChild(h('div', { class: 'notes' }, h('div', { class: 'label', text: L.notes }), h('div', { class: 'pre', text: state.notes })));
  }

  function syncVisibility() {
    $('#usdc-fields').hidden = !state.acceptUsdc;
    $('#rate-field').hidden = state.currency !== 'KRW';
  }

  function update() {
    syncVisibility();
    renderPreview();
    if (!clientView) storageSet(STORE_KEY, JSON.stringify(state));
  }

  // ---------- wallet payment ----------
  function payWithWallet(net, to, usdcMinor) {
    var eth = window.ethereum;
    if (!eth || !eth.request) { toast(t('noMetaMask')); return; }
    var chainHex = '0x' + net.chainId.toString(16);
    var from;
    eth.request({ method: 'eth_requestAccounts' }).then(function (accts) {
      from = accts[0];
      return eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: chainHex }] });
    }).then(function () {
      return eth.request({ method: 'eth_sendTransaction', params: [{ from: from, to: net.contract, data: C.erc20TransferData(to, C.usdcTokenUnits(usdcMinor)), value: '0x0' }] });
    }).then(function (hash) { toast(t('txSent') + hash); }, function (e) { toast((e && e.message) || String(e)); });
  }

  // ---------- events ----------
  function bind() {
    var sel = $('#sel-network');
    Object.keys(C.USDC_NETWORKS).forEach(function (k) { sel.appendChild(h('option', { value: k, text: C.USDC_NETWORKS[k].name })); });

    $('#editor').addEventListener('input', function (e) {
      var f = e.target.getAttribute('data-field');
      if (!f) return;
      setPath(state, f, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
      update();
    });
    $('#editor').addEventListener('submit', function (e) { e.preventDefault(); });
    $('#btn-add-item').addEventListener('click', function () { state.items.push({ description: '', quantity: '1', unitPrice: '0' }); renderItems(); update(); });

    $all('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-preset');
        if (p === 'kr-vat') { state.taxMode = 'exclusive'; state.taxRate = '10'; state.withholdingRate = '0'; }
        if (p === 'kr-freelancer') { state.taxMode = 'none'; state.taxRate = '0'; state.withholdingRate = '3.3'; }
        if (p === 'split') { state.depositPercent = '50'; state.stage = 'deposit'; }
        if (p === 'none') { state.taxMode = 'none'; state.taxRate = '0'; state.withholdingRate = '0'; }
        fillForm(); update();
      });
    });

    $('#btn-lang').addEventListener('click', function () { uiLang = uiLang === 'en' ? 'ko' : 'en'; storageSet(UI_LANG_KEY, uiLang); applyUiLang(); });
    $('#btn-new').addEventListener('click', function () {
      if (!window.confirm(t('confirmNew'))) return;
      state = C.defaultInvoice(); state.lang = uiLang; applyDefaults(); fillForm(); update();
    });
    $('#btn-print').addEventListener('click', function () { window.print(); });
    $('#btn-json').addEventListener('click', function () { download(safeName() + '.json', 'application/json', JSON.stringify(state, null, 2)); });
    $('#btn-csv').addEventListener('click', function () {
      try { download(safeName() + '.csv', 'text/csv;charset=utf-8', '﻿' + C.toCSV(state)); } catch (e) { toast(e.message); }
    });
    $('#btn-share').addEventListener('click', function () {
      var url = location.href.split('#')[0] + '#i=' + C.encodeShare(state);
      copyText(url).then(function () { toast(t('linkCopied')); });
    });
    $('#file-import').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      f.text().then(function (txt) {
        state = C.normalizeInvoice(JSON.parse(txt));
        fillForm(); update(); toast(t('imported'));
      }).catch(function (err) { toast(t('importFailed') + err.message); });
      e.target.value = '';
    });
    $('#btn-edit-copy').addEventListener('click', function () {
      clientView = false;
      document.body.classList.remove('client-view');
      $('#client-banner').hidden = true;
      history.replaceState(null, '', location.pathname + location.search);
      fillForm(); update();
    });

    var buy = $('#cta-buy'), custom = $('#cta-custom');
    if (CFG.buyUrl) buy.href = CFG.buyUrl; else buy.hidden = true;
    if (CFG.customUrl) custom.href = CFG.customUrl; else custom.hidden = true;
  }

  function applyDefaults() {
    if (CFG.defaultCurrency && C.CURRENCIES[CFG.defaultCurrency]) state.currency = CFG.defaultCurrency;
    if (CFG.defaultNetwork && C.USDC_NETWORKS[CFG.defaultNetwork]) state.usdcNetwork = CFG.defaultNetwork;
  }

  function init() {
    uiLang = storageGet(UI_LANG_KEY) || ((navigator.language || '').toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en');
    if (CFG.brandName) document.title = CFG.brandName;
    var m = /^#i=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (m) {
      try { state = C.decodeShare(m[1]); clientView = true; } catch (e) { state = null; }
    }
    if (!state) {
      var saved = storageGet(STORE_KEY);
      try { state = saved ? C.normalizeInvoice(JSON.parse(saved)) : null; } catch (e) { state = null; }
    }
    if (!state) { state = C.defaultInvoice(); state.lang = uiLang; applyDefaults(); }
    bind();
    applyUiLang();
    if (clientView) { document.body.classList.add('client-view'); $('#client-banner').hidden = false; }
    fillForm();
    update();
  }

  init();
})();

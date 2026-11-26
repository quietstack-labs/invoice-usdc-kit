'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const C = require(path.join(__dirname, '..', 'invoice-core.js'));
const QR = require(path.join(__dirname, '..', 'qr.js'));

const WALLET = '0x9bf9be52795B16B15984Cb031bA26A8718a05737';
const base = (over) => Object.assign({ currency: 'USD', items: [], discount: '0', taxMode: 'none', taxRate: '0', withholdingRate: '0', depositPercent: '0' }, over);

test('parseScaled rounds half up and rejects junk', () => {
  assert.equal(C.parseScaled('1.005', 2), 101n);
  assert.equal(C.parseScaled('1.004', 2), 100n);
  assert.equal(C.parseScaled('1,234.5', 2), 123450n);
  assert.equal(C.parseScaled('', 2), 0n);
  assert.equal(C.parseScaled('.5', 0), 1n);
  assert.throws(() => C.parseScaled('-1', 2), /Invalid number/);
  assert.throws(() => C.parseScaled('1e3', 2), /Invalid number/);
  assert.throws(() => C.parseScaled('abc', 2), /Invalid number/);
});

test('line totals avoid floating point errors', () => {
  const t = C.computeInvoice(base({ items: [{ description: 'a', quantity: '3', unitPrice: '0.1' }, { description: 'b', quantity: '1.5', unitPrice: '0.2' }] }));
  assert.equal(t.lines[0].amountMinor, 30);
  assert.equal(t.lines[1].amountMinor, 30);
  assert.equal(t.subtotalMinor, 60);
  assert.equal(C.formatMoney(t.totalMinor, 'USD'), '$0.60');
});

test('USD exclusive tax with discount', () => {
  const t = C.computeInvoice(base({ items: [{ quantity: '12', unitPrice: '95' }, { quantity: '1', unitPrice: '600' }], discount: '40', taxMode: 'exclusive', taxRate: '8.875' }));
  assert.equal(t.subtotalMinor, 174000);
  assert.equal(t.netMinor, 170000);
  assert.equal(t.taxMinor, 15088); // 1700 * 8.875% = 150.875 -> 150.88
  assert.equal(t.totalMinor, 185088);
});

test('KRW VAT 10% exclusive', () => {
  const t = C.computeInvoice(base({ currency: 'KRW', items: [{ quantity: '1', unitPrice: '3,000,000' }], taxMode: 'exclusive', taxRate: '10' }));
  assert.equal(t.netMinor, 3000000);
  assert.equal(t.taxMinor, 300000);
  assert.equal(t.totalMinor, 3300000);
  assert.equal(C.formatMoney(t.totalMinor, 'KRW'), '₩3,300,000');
});

test('KRW VAT 10% inclusive splits supply value and VAT', () => {
  const t = C.computeInvoice(base({ currency: 'KRW', items: [{ quantity: '1', unitPrice: '1100000' }], taxMode: 'inclusive', taxRate: '10' }));
  assert.equal(t.netMinor, 1000000);
  assert.equal(t.taxMinor, 100000);
  assert.equal(t.totalMinor, 1100000);
  const odd = C.computeInvoice(base({ currency: 'KRW', items: [{ quantity: '1', unitPrice: '10001' }], taxMode: 'inclusive', taxRate: '10' }));
  assert.equal(odd.netMinor + odd.taxMinor, 10001);
  assert.equal(odd.netMinor, 9092);
});

test('Korean freelancer 3.3% withholding', () => {
  const t = C.computeInvoice(base({ currency: 'KRW', items: [{ quantity: '1', unitPrice: '2000000' }], withholdingRate: '3.3' }));
  assert.equal(t.withholdingMinor, 66000);
  assert.equal(t.totalMinor, 1934000);
});

test('50/50 deposit split always sums to total', () => {
  const t = C.computeInvoice(base({ items: [{ quantity: '1', unitPrice: '1000.01' }], depositPercent: '50' }));
  assert.equal(t.depositMinor, 50001);
  assert.equal(t.finalMinor, 50000);
  assert.equal(t.depositMinor + t.finalMinor, t.totalMinor);
  assert.equal(t.hasSplit, true);
  assert.equal(C.amountDueMinor(t, 'deposit'), 50001);
  assert.equal(C.amountDueMinor(t, 'final'), 50000);
  assert.equal(C.amountDueMinor(t, 'full'), 100001);
  for (const pct of ['0', '30', '33.333', '100']) {
    const s = C.computeInvoice(base({ currency: 'KRW', items: [{ quantity: '7', unitPrice: '142857' }], depositPercent: pct, taxMode: 'exclusive', taxRate: '10' }));
    assert.equal(s.depositMinor + s.finalMinor, s.totalMinor, pct);
  }
});

test('validation errors', () => {
  assert.throws(() => C.computeInvoice(base({ items: [{ quantity: '1', unitPrice: '10' }], discount: '11' })), /Discount exceeds/);
  assert.throws(() => C.computeInvoice(base({ taxMode: 'exclusive', taxRate: '101' })), /Tax rate/);
  assert.throws(() => C.computeInvoice(base({ depositPercent: '150' })), /Deposit/);
  assert.throws(() => C.computeInvoice(base({ currency: 'EUR' })), /Unsupported currency/);
});

test('USDC conversion, token units and EIP-681 URI', () => {
  assert.equal(C.usdcMinorFor(150000, 'USD'), 150000);
  assert.equal(C.usdcMinorFor(1400000, 'KRW', '1400'), 100000); // 1,400,000 KRW / 1400 = 1000.00 USDC
  assert.equal(C.usdcMinorFor(1000, 'KRW', '1388.5'), 72); // 0.7202 -> 0.72
  assert.throws(() => C.usdcMinorFor(1000, 'KRW', ''), /rate/);
  assert.equal(C.usdcTokenUnits(123456), '1234560000');
  assert.equal(C.eip681Uri('base', WALLET, 123456),
    'ethereum:0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913@8453/transfer?address=' + WALLET + '&uint256=1234560000');
  assert.throws(() => C.eip681Uri('base', '0x123', 1), /Invalid wallet/);
  assert.equal(C.isEvmAddress(WALLET), true);
  assert.equal(C.isEvmAddress('0xZZ'), false);
});

test('ERC-20 transfer calldata', () => {
  const data = C.erc20TransferData(WALLET, '1000000');
  assert.equal(data, '0xa9059cbb' + '0'.repeat(24) + WALLET.slice(2).toLowerCase() + '00000000000000000000000000000000000000000000000000000000000f4240');
  assert.equal(data.length, 2 + 8 + 128);
});

test('CSV export: structure, totals and escaping', () => {
  const inv = Object.assign(C.defaultInvoice(), {
    number: 'INV-7', issueDate: '2026-11-27', dueDate: '2026-12-11', currency: 'USD',
    client: { name: 'ACME, Inc.' },
    items: [{ description: 'Build "bot"', quantity: '2', unitPrice: '100' }, { description: '=HYPERLINK("x")', quantity: '1', unitPrice: '50' }],
    taxMode: 'exclusive', taxRate: '10', withholdingRate: '0', depositPercent: '50'
  });
  const csv = C.toCSV(inv);
  const lines = csv.trimEnd().split('\r\n');
  assert.equal(lines[0], 'type,description,quantity,unit_price,amount,currency');
  assert.ok(lines.includes('meta,client,,,"ACME, Inc.",'));
  assert.ok(lines.includes('item,"Build ""bot""",2,100.00,200.00,USD'));
  assert.ok(lines.includes('item,"\'=HYPERLINK(""x"")",1,50.00,50.00,USD'));
  assert.ok(lines.includes('summary,tax,,,25.00,USD'));
  assert.ok(lines.includes('summary,total,,,275.00,USD'));
  assert.ok(lines.includes('summary,deposit,,,137.50,USD'));
  assert.ok(lines.includes('summary,final,,,137.50,USD'));
  assert.ok(csv.endsWith('\r\n'));
  const krw = C.toCSV(Object.assign(C.defaultInvoice(), { currency: 'KRW', items: [{ description: 'x', quantity: '1', unitPrice: '1000' }], depositPercent: '0' }));
  assert.ok(krw.includes('summary,total,,,1000,KRW'));
});

test('JSON import normalization and share link round trip', () => {
  const inv = Object.assign(C.defaultInvoice(), { lang: 'ko', currency: 'KRW', notes: '감사합니다 ✓', wallet: WALLET, items: [{ description: '개발', quantity: '1', unitPrice: '500000' }] });
  const round = C.decodeShare(C.encodeShare(inv));
  assert.deepEqual(round, C.normalizeInvoice(JSON.parse(JSON.stringify(inv))));
  assert.equal(round.notes, '감사합니다 ✓');
  const cleaned = C.normalizeInvoice({ currency: 'DOGE', lang: 'xx', evil: '<script>', items: [{ description: 5, unitPrice: '10' }] });
  assert.equal(cleaned.currency, 'USD');
  assert.equal(cleaned.lang, 'en');
  assert.equal(cleaned.evil, undefined);
  assert.equal(cleaned.items[0].description, '5');
  assert.throws(() => C.normalizeInvoice({ items: [{ unitPrice: 'NaN' }] }), /Invalid number/);
  assert.throws(() => C.normalizeInvoice(null), /object/);
});

test('QR encoder produces a valid-size symbol for an EIP-681 URI', () => {
  const q = QR.encode(C.eip681Uri('ethereum', WALLET, 99999999));
  assert.equal(q.size, q.version * 4 + 17);
  assert.equal(q.modules.length, q.size);
  // finder pattern corners are dark
  assert.equal(q.modules[0][0], true);
  assert.equal(q.modules[0][q.size - 1], true);
  assert.equal(q.modules[q.size - 1][0], true);
  const svg = QR.toSvgPath(q, 4);
  assert.equal(svg.viewBox, q.size + 8);
  assert.ok(svg.path.startsWith('M4 4h1v1h-1z'));
  assert.throws(() => QR.encode('x'.repeat(3000)), /too long/);
});

# Invoice USDC Kit

💼 **Get the full kit:** [Freelancer Invoice & USDC Kit ($29)](https://playmaster72.gumroad.com/l/zbldni) — ready-to-use invoice templates, USDC payment-request flow and setup guide.


**Live app:** https://quietstack-labs.github.io/invoice-usdc-kit/

A private, zero-dependency invoice generator for freelancers and agencies that bill in **KRW, USD or USDC on EVM chains**. It runs entirely in the browser: no account, no server, no tracking, nothing to install. Your draft is saved only in your own browser.

## Features

- **Currencies:** KRW (₩, no decimals), USD ($) and USDC. Totals use exact integer math, so `3 × 0.10` is always `0.30`.
- **USDC payments:** native USDC on Base, Ethereum, Polygon PoS, Arbitrum One and OP Mainnet. Each invoice gets an [EIP-681](https://eips.ethereum.org/EIPS/eip-681) QR code, a copy-address button and a **Pay with MetaMask** button that pre-fills the transfer. KRW invoices convert at a KRW-per-USDC rate you enter.
- **Tax:** add tax on top, prices that include tax (splits out the supply value and VAT), or no tax. Presets: Korean VAT 10%, Korean freelancer 3.3% withholding, 50/50 split.
- **Deposit / final split:** set any deposit percentage (50% by default). Choose whether this invoice asks for the deposit, the final balance or the full amount. Deposit + final always equals the total, down to the last cent or won.
- **English / Korean:** switch the interface and the printed invoice separately.
- **Export:** PDF through the browser's print dialog (A4), JSON (re-importable) and CSV (Excel-safe UTF-8, guarded against formula injection).
- **Pay link:** "Copy pay link" stores the whole invoice inside the link's `#` fragment. Your client opens a read-only view with the QR code and MetaMask button. The fragment never reaches a server, but anyone with the link can read the invoice.

## Use it

1. Open the live app, or open `index.html` locally. It works straight from disk too.
2. Fill in your details, line items, tax and payment info.
3. Click **Download PDF** and pick "Save as PDF", or **Copy pay link** to send the link to your client.

## Rebrand it (Personal and Agency licenses)

Edit `config.js`:

```js
window.INVOICE_KIT_CONFIG = {
  brandName: 'Acme Billing',
  buyUrl: '',                 // '' hides the footer button
  customUrl: 'https://acme.example/contact',
  defaultCurrency: 'KRW',     // KRW | USD | USDC
  defaultNetwork: 'base'      // base | ethereum | polygon | arbitrum | optimism
};
```

Colors live in the `:root` variables at the top of `styles.css`. Interface text lives in `I18N` and the printed labels live in `DOC`, both in `app.js`. To deploy, push the folder to any static host: GitHub Pages, Netlify, Cloudflare Pages or S3.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | App markup |
| `styles.css` | Screen and print styles |
| `app.js` | UI, i18n, preview, exports, wallet payment |
| `invoice-core.js` | Invoice math, CSV/JSON, USDC/EIP-681 helpers (works in Node and the browser) |
| `qr.js` | Zero-dependency QR encoder (byte mode, ECC M, versions 1-40) |
| `config.js` | White-label settings |
| `test/` | `node --test` unit tests |

## Tests

```sh
npm test
```

You need Node 18 or later, and there are no dependencies to install. The tests cover decimal parsing, line totals, exclusive and inclusive VAT, 3.3% withholding, deposit/final splits, validation, KRW→USDC conversion, EIP-681 URIs, ERC-20 calldata, CSV escaping, JSON import and pay-link round trips, and the structure of the QR output.

## Rounding rules

All amounts are rounded half-up to the currency's smallest unit: 1 won or 1 cent. Line totals are rounded first, then summed. Tax and withholding are computed on the supply value, and the deposit is computed on the final total. The final balance is the total minus the deposit, so the two parts always add up. Withholding uses one combined rate (for example 3.3%). If your accountant rounds income tax and local tax separately, check the result against theirs.

## Safety notes

- Check the token contract and network shown on the invoice before you share it. Transfers on the wrong network can be lost.
- Wallet addresses are checked for format (`0x` + 40 hex characters). The app does not verify the EIP-55 checksum.
- This tool does not give tax advice.

## Custom work

Need invoicing tied into your CRM, Stripe, Notion, Slack or on-chain payment detection? [Request custom automation](https://github.com/quietstack-labs/invoice-usdc-kit/issues/new?labels=custom&title=Custom%20automation%20request). Projects start at $1,900.

## License

Free to use for your own invoicing. Rebranding, self-hosting for a business and client deployments require a paid license. See [LICENSE.txt](LICENSE.txt).

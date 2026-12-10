# Admin thermal receipt (nota) printing — design

## Intent
Admins of the business unit print food-and-drink receipts (nota) on a Rongta RPP02N 58 mm thermal printer paired to a Windows laptop over Bluetooth. They type the lines (e.g. "Nasi Kotak, 35.000, 30 pack, total 1.050.000"), insert a logo, preview, then print.

## Goals
- Admin-only page `/admin/nota` plus a menu entry in the admin area.
- Form: business name, address/phone, receipt lines (name, price, qty), auto subtotal and total, auto date and receipt number, free footer text.
- Logo: admin uploads PNG/JPG; it is scaled to max 384 dots wide and converted to 1-bit with dithering. Logo and business data are saved in the database so any admin device reuses them.
- Preview and print come from the same 384-px-wide canvas, so the preview matches the paper.

## Non-goals
Receipt history, stock, tax, multiple printers, iOS/Android support, auto-cut tuning.

## Constraints
- Next.js 16 with basePath `/qr-signer`; read `node_modules/next/dist/docs/` before writing routes.
- Printing runs only in the browser (Chrome/Edge); no server-side printing.
- Hardware cannot be tested here. Transport code follows common ESC/POS patterns and is verified on the real printer afterwards.

## Approaches considered
1. Web Serial over the Windows virtual COM port of the paired classic-Bluetooth printer (chosen as primary; fits laptop plus RPP02N).
2. Web Bluetooth (BLE GATT) — kept as second transport; RPP02N BLE support is unverified.
3. Browser print dialog with 58 mm CSS — fallback.
4. RawBT Android app — rejected (user prints from a laptop).

All transports share one ESC/POS byte builder (raster `GS v 0` image from the canvas, then line feeds), so only the send step differs.

## Design
- `lib/nota/render.ts`: draws the receipt on a canvas at 384 px width; returns the 1-bit bitmap.
- `lib/nota/escpos.ts`: init + raster image + feed bytes.
- `lib/nota/transport.ts`: `serial`, `bluetooth` (chunked writes), `browser print` senders.
- `components/nota/*`: form, logo uploader (client-side dither), preview, printer picker and print buttons.
- DB: one table `NotaPengaturan` (single row: nama usaha, alamat, footer, logo as small base64 PNG) with a Prisma migration. API `app/api/admin/nota/pengaturan` (GET/PUT) guarded by the existing admin session check.
- Printer choice is remembered through the browser's granted ports/devices.

## Left to the builder
Exact BLE service/characteristic UUID list, chunk size, receipt typography, number formatting (`id-ID`), and the admin menu placement.

# Admin Thermal Receipt (Nota) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins build a food-and-drink receipt, insert a saved logo, preview it, and print it to a 58 mm Bluetooth thermal printer (Rongta RPP02N) from a Windows laptop.

**Architecture:** Pure TS modules (`lib/nota/*`) do money formatting, 1-bit logo dithering, and ESC/POS byte building; they have no imports from each other or from the `@/` alias, so `node --test` runs them directly (Node 24 strips types). A client component draws the receipt on a 384-px canvas used for both preview and print. Transports (Web Serial, Web Bluetooth, browser print) only differ in how the bytes leave the browser. One `NotaPengaturan` row stores business data and logo.

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` first), Prisma 6, NextAuth admin check via `requireAdminRole`, Tailwind 4, browser Canvas / Web Serial / Web Bluetooth. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-nota-thermal-design.md`

## Global Constraints

- basePath is `/qr-signer`: client `fetch` and `<img src>` use the explicit `/qr-signer/...` prefix.
- Admin-only: pages and API use `requireAdminRole(["SUPERADMIN", "ADMIN"])` from `@/lib/security`.
- Paper 58 mm, print width 384 dots; logo max width 384 dots, 1-bit.
- Money and numbers formatted with `id-ID` (`35.000`, `1.050.000`), prefix `Rp`.
- UI text Indonesian. Migration folder name format `YYYYMMDDHHMM_name`, after `202611261200_korpri_kiriman_publik`.
- No new npm dependencies. Do not commit unrelated untracked files (`append_*.py`, `build_dokter_ahli_pertama.mjs`, `outputs/`).

## Review Focus

- Qty or price empty, zero, negative, or non-numeric: line total 0, never `NaN`.
- Very long item name: wraps to several lines, never clipped.
- Logo that is transparent PNG: transparent pixels become white, not black.
- Logo wider or taller than allowed: scaled down, never upscaled; height capped so a huge image cannot flood the printer.
- Printer not chosen, port busy, user cancels the picker: clear Indonesian error toast, no crash, fallback button still works.
- Raster byte count when width is not a multiple of 8.
- Zero receipt lines: print is disabled.

---

## File Structure

- `lib/nota/format.ts` — money format, line totals, receipt total, word wrap helper.
- `lib/nota/dither.ts` — RGBA to 1-bit (threshold plus Floyd–Steinberg).
- `lib/nota/escpos.ts` — ESC/POS bytes from a 1-bit bitmap.
- `lib/nota/transport.ts` — browser-only senders (serial, bluetooth, print).
- `components/nota/nota-builder.tsx` — form, canvas preview, logo upload, print buttons.
- `app/admin/nota/page.tsx` — server page, loads settings.
- `app/api/admin/nota/pengaturan/route.ts` — GET/PUT settings.
- `prisma/schema.prisma` + migration — `NotaPengaturan`.
- `components/dashboard/sidebar.tsx` — menu entry.
- `tests/nota/*.test.ts` — `node --test` tests.

---

### Task 1: Pure receipt math and formatting

**Files:**
- Create: `lib/nota/format.ts`, `tests/nota/format.test.ts`

**Interfaces:**
- Produces:
  - `type NotaItem = { nama: string; harga: number; qty: number }`
  - `formatRupiah(n: number): string` returns `"1.050.000"` (no prefix)
  - `lineTotal(item: NotaItem): number` (non-finite or negative inputs count as 0)
  - `notaTotal(items: NotaItem[]): number`
  - `wrapText(text: string, maxChars: number): string[]`

- [ ] **Step 1: Write failing tests** (`node:test`, `node:assert/strict`): `formatRupiah(1050000) === "1.050.000"`; `lineTotal({nama:"Nasi Kotak",harga:35000,qty:30}) === 1050000`; `lineTotal({nama:"x",harga:NaN,qty:2}) === 0`; `lineTotal({nama:"x",harga:-5,qty:2}) === 0`; `notaTotal([])===0`; `wrapText("Nasi kotak ayam bakar komplit", 12)` returns lines each ≤ 12 chars; a single 30-char word with limit 12 is split into 12/12/6.
- [ ] **Step 2:** Run `node --test tests/nota/format.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement the five exports in `lib/nota/format.ts` (use `Intl.NumberFormat("id-ID")`; round totals to integers).
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(nota): receipt math and formatting`.

### Task 2: Logo dithering and ESC/POS builder

**Files:**
- Create: `lib/nota/dither.ts`, `lib/nota/escpos.ts`, `tests/nota/dither.test.ts`, `tests/nota/escpos.test.ts`

**Interfaces:**
- Produces:
  - `type Bitmap = { width: number; height: number; data: Uint8Array }` (one byte per pixel, `1` = black, `0` = white)
  - `rgbaToBitmap(rgba: Uint8ClampedArray, width: number, height: number): Bitmap` (alpha composited on white, luminance, Floyd–Steinberg)
  - `buildEscPos(bitmap: Bitmap, opts?: { feedLines?: number }): Uint8Array` — `ESC @`, then `GS v 0` (`0x1D 0x76 0x30 0x00`, xL xH, yL yH, rows of `ceil(width/8)` bytes, MSB first, black = bit 1), then `ESC d n` feed (default 4).

- [ ] **Step 1: Write failing tests:** all-white RGBA gives all-0 bitmap; all-black opaque gives all-1; fully transparent black pixel gives 0 (white); output of `buildEscPos` for a 10×2 all-black bitmap starts with `1B 40 1D 76 30 00 02 00 02 00` and the first row is `FF C0` (padding bits 0); byte count equals `2 + 8 + 2*2 + 3`.
- [ ] **Step 2:** Run `node --test tests/nota/dither.test.ts tests/nota/escpos.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement both files.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(nota): 1-bit dither and ESC/POS raster builder`.

### Task 3: Settings storage (DB + API)

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/202612101000_nota_pengaturan/migration.sql`, `app/api/admin/nota/pengaturan/route.ts`

**Interfaces:**
- Produces model `NotaPengaturan { id String @id @default("singleton"); namaUsaha String @default(""); alamat String @default(""); footer String @default("Terima kasih"); logo String? ; updatedBy String?; updatedAt DateTime @updatedAt }` — `logo` is a PNG data URL, max 150 000 chars.
- Produces API: `GET` returns `{ namaUsaha, alamat, footer, logo }`; `PUT` takes the same fields, validates lengths (nama ≤ 60, alamat ≤ 160, footer ≤ 120, logo must start with `data:image/png;base64,` and be ≤ 150 000 chars, or `null` to clear), upserts `id="singleton"`, sets `updatedBy` to the session user. Both return 401 when `requireAdminRole` fails.

- [ ] **Step 1:** Add the model with a Indonesian doc comment like neighbouring models; write the matching SQL migration by hand (`CREATE TABLE "NotaPengaturan" ...`).
- [ ] **Step 2:** Implement the route following `app/api/admin/korpri/foto/route.ts` for the auth pattern.
- [ ] **Step 3:** Run `npx prisma validate` (expected: valid) and `npx tsc --noEmit` (expected: no errors in new files). If `prisma generate` hits EPERM, stop the dev server and retry.
- [ ] **Step 4:** Commit `feat(nota): settings table and API`.

### Task 4: Transports

**Files:**
- Create: `lib/nota/transport.ts`

**Interfaces:**
- Consumes: `Uint8Array` from `buildEscPos`.
- Produces:
  - `sendViaSerial(bytes: Uint8Array): Promise<void>` — `navigator.serial.requestPort()` once per page (reuse the granted port from `navigator.serial.getPorts()` first), open at 9600 baud, write in 512-byte chunks, close.
  - `sendViaBluetooth(bytes: Uint8Array): Promise<void>` — `requestDevice({ acceptAllDevices: true, optionalServices: [...known printer service UUIDs] })`, find the first writable characteristic, write in 100-byte chunks with `writeValueWithoutResponse` falling back to `writeValue`.
  - `printViaBrowser(canvas: HTMLCanvasElement): void` — opens a print window containing the canvas PNG with `@page { size: 58mm auto; margin: 0 }`.
  - `class NotaPrintError extends Error` with Indonesian messages for: API unsupported, user cancelled (`NotFoundError` / `AbortError`), port busy, write failure.

- [ ] **Step 1:** Implement per the signatures. Known BLE services to list: `000018f0-0000-1000-8000-00805f9b34fb`, `0000ff00-0000-1000-8000-00805f9b34fb`, `e7810a71-73ae-499d-8c15-faa9aef0c3f2`, `49535343-fe7d-4ae5-8fa9-9fafd205e455`.
- [ ] **Step 2:** Run `npx tsc --noEmit`. Expected: no errors in `lib/nota/transport.ts` (add `@types/w3c-web-serial`/`web-bluetooth` only if the compiler lacks the types; otherwise use local minimal `declare` types and add no dependency).
- [ ] **Step 3:** Commit `feat(nota): serial, bluetooth and browser print transports`.

### Task 5: Page, builder UI and menu

**Files:**
- Create: `app/admin/nota/page.tsx`, `components/nota/nota-builder.tsx`
- Modify: `components/dashboard/sidebar.tsx` (add `{ href: "/admin/nota", label: "Nota", icon: Receipt, show: role === "SUPERADMIN" || role === "ADMIN" }` next to the IPTV entry)

**Interfaces:**
- Consumes: Tasks 1–4. Page loads `NotaPengaturan` (or defaults) with `prisma`, passes it as props, same layout pattern as `app/admin/tv/page.tsx`.
- `NotaBuilder` props: `{ initial: { namaUsaha: string; alamat: string; footer: string; logo: string | null } }`.

- [ ] **Step 1:** Build the component:
  - Business fields (nama, alamat, footer) and a "Simpan pengaturan" button calling the Task 3 PUT.
  - Logo uploader: read the file into an offscreen canvas scaled down to ≤ 384 px wide and ≤ 160 px tall (never upscaled), run `rgbaToBitmap`, store the result as a PNG data URL, and show "Hapus logo".
  - Item rows (nama, harga, qty) with add/remove; live total from `notaTotal`.
  - A canvas 384 px wide drawing: logo centered, nama usaha bold centered, alamat centered wrapped, date and nomor (`yyyymmdd-HHmm`), a dashed rule, each item as name line(s) then `qty x harga` left and line total right, rule, `TOTAL` right-aligned, footer centered. Redraw on any change. Use monospace 22 px text so wrapping uses `wrapText` with the measured char limit.
  - Buttons: "Cetak (Serial/COM)", "Cetak (Bluetooth BLE)", "Cetak lewat browser". Serial and BLE: read pixels from the same canvas, `rgbaToBitmap`, `buildEscPos`, send. Disabled when there are zero valid lines. Errors show `NotaPrintError.message` via `sonner` toast.
  - Show a short hint: pair the printer in Windows Settings first; use Chrome or Edge.
- [ ] **Step 2:** Run `npx tsc --noEmit` and `npm run lint -- app/admin/nota components/nota lib/nota`. Expected: no new errors.
- [ ] **Step 3:** Run the dev server on port 3100 (`npx next dev -p 3100`), open `/qr-signer/admin/nota` in the built-in browser, add the line "Nasi Kotak / 35000 / 30", and check the preview shows total `1.050.000`, a long name wraps, a logo upload renders black-and-white, and an empty qty row does not produce `NaN`. Stop the server afterwards.
- [ ] **Step 4:** Commit `feat(nota): admin receipt builder with preview and printing`.

### Task 6: Verify on the real printer (user)

- [ ] **Step 1:** User pairs the RPP02N in Windows, opens `/admin/nota` in Chrome/Edge, presses "Cetak (Serial/COM)", and picks the printer's outgoing COM port.
- [ ] **Step 2:** If nothing prints, try "Cetak (Bluetooth BLE)"; if neither works, use "Cetak lewat browser". Report the result so the transport can be corrected (baud rate, BLE UUID, chunk size).
- [ ] **Step 3:** Deploy: `git pull`, `docker compose build signer`, `docker compose up -d signer`, `docker compose exec signer npx prisma migrate deploy`. Web Serial and Web Bluetooth need HTTPS, which production has.

## Self-Review

- Spec coverage: admin page and menu (Task 5), form and totals (1, 5), logo upload, dither, DB storage (2, 3, 5), shared canvas for preview and print (5), Serial/BLE/browser transports (4, 5), non-goals untouched.
- Types: `NotaItem`, `Bitmap`, `buildEscPos`, `rgbaToBitmap`, `sendViaSerial`, `sendViaBluetooth`, `printViaBrowser`, `NotaPrintError` are named identically wherever used.

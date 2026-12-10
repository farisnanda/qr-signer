// Browser-only transports for sending ESC/POS bytes to a 58 mm thermal printer.
// No top-level browser API access: safe to import in server/Next builds.

export class NotaPrintError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotaPrintError";
  }
}

// Minimal local typings (no @types packages for Web Serial / Web Bluetooth).
interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  forget?(): Promise<void>;
  writable: WritableStream<Uint8Array> | null;
}
interface SerialLike {
  getPorts(): Promise<SerialPortLike[]>;
  requestPort(): Promise<SerialPortLike>;
}
interface BluetoothCharacteristicLike {
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValue(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
}
interface BluetoothServiceLike {
  getCharacteristics(): Promise<BluetoothCharacteristicLike[]>;
}
interface BluetoothServerLike {
  getPrimaryServices(): Promise<BluetoothServiceLike[]>;
  disconnect(): void;
}
interface BluetoothDeviceLike {
  gatt?: { connect(): Promise<BluetoothServerLike> };
}
interface BluetoothLike {
  requestDevice(options: {
    acceptAllDevices: boolean;
    optionalServices: string[];
  }): Promise<BluetoothDeviceLike>;
}
type NavigatorLike = { serial?: SerialLike; bluetooth?: BluetoothLike };

const SERIAL_CHUNK = 512;
const BLE_CHUNK = 100;
const BLE_DELAY_MS = 20;
const BLE_DISCONNECT_DELAY_MS = 300;
const BLE_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
];

let cachedPort: SerialPortLike | null = null;

function nav(): NavigatorLike {
  return (typeof navigator === "undefined" ? {} : navigator) as NavigatorLike;
}

const CANCELLED = "Pemilihan printer dibatalkan.";
const CANCELLED_BLE = "Pemilihan printer dibatalkan atau Bluetooth tidak aktif.";
const SERIAL_TIMEOUT_MS = 10_000;
const SERIAL_TIMEOUT_MSG =
  "Printer tidak merespons. Coba pilih port COM lain (klik 'Pilih printer lain').";

function errName(e: unknown): string | undefined {
  return (e as { name?: string } | null)?.name;
}

// Wrap a device/port picker: NotFoundError/AbortError there means user cancelled.
async function pick<T>(fn: () => Promise<T>, msg = CANCELLED): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const n = errName(e);
    if (n === "NotFoundError" || n === "AbortError") {
      throw new NotaPrintError(msg);
    }
    throw e;
  }
}

function toPrintError(e: unknown, kind: "serial" | "ble"): NotaPrintError {
  if (e instanceof NotaPrintError) return e;
  const name = errName(e);
  const msg = e instanceof Error ? e.message : String(e);
  if (kind === "serial") {
    if (name === "InvalidStateError" || name === "NetworkError") {
      return new NotaPrintError("Port printer sedang dipakai aplikasi lain.");
    }
    return new NotaPrintError(`Gagal mengirim ke printer: ${msg}`);
  }
  if (name === "NotFoundError") {
    return new NotaPrintError("Layanan cetak printer tidak ditemukan.");
  }
  if (name === "NetworkError" || name === "InvalidStateError") {
    return new NotaPrintError("Gagal terhubung ke printer Bluetooth.");
  }
  return new NotaPrintError(`Gagal mengirim ke printer: ${msg}`);
}

export async function sendViaSerial(bytes: Uint8Array): Promise<void> {
  const serial = nav().serial;
  if (!serial) {
    throw new NotaPrintError(
      "Browser ini tidak mendukung Web Serial. Gunakan Chrome atau Edge.",
    );
  }
  try {
    if (!cachedPort) {
      const granted = await serial.getPorts();
      cachedPort = granted[0] ?? (await pick(() => serial.requestPort()));
    }
    const port = cachedPort;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new NotaPrintError(SERIAL_TIMEOUT_MSG)),
        SERIAL_TIMEOUT_MS,
      );
    });
    const work = (async () => {
      await port.open({ baudRate: 9600 });
      try {
        const writable = port.writable;
        if (!writable) throw new Error("Port tidak dapat ditulis.");
        const writer = writable.getWriter();
        try {
          for (let i = 0; i < bytes.length; i += SERIAL_CHUNK) {
            await writer.write(bytes.subarray(i, i + SERIAL_CHUNK));
          }
          await writer.close(); // kuras buffer sebelum port ditutup
        } catch (e) {
          try {
            writer.releaseLock();
          } catch {
            // ignore
          }
          throw e;
        }
      } finally {
        await port.close().catch(() => undefined);
      }
    })();
    work.catch(() => undefined); // hindari unhandled rejection bila kalah balapan
    try {
      await Promise.race([work, timeout]);
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    cachedPort = null;
    throw toPrintError(e, "serial");
  }
}

/** Lupakan port serial yang sudah diizinkan agar pemilih port muncul lagi. */
export async function forgetSerialPrinter(): Promise<void> {
  const ports = new Set<SerialPortLike>();
  if (cachedPort) ports.add(cachedPort);
  try {
    for (const p of (await nav().serial?.getPorts()) ?? []) ports.add(p);
  } catch {
    // ignore
  }
  cachedPort = null;
  for (const p of ports) {
    try {
      await p.forget?.();
    } catch {
      // ignore
    }
  }
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function sendViaBluetooth(bytes: Uint8Array): Promise<void> {
  const bluetooth = nav().bluetooth;
  if (!bluetooth) {
    throw new NotaPrintError(
      "Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome atau Edge.",
    );
  }
  let server: BluetoothServerLike | null = null;
  try {
    const device = await pick(
      () =>
        bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: BLE_SERVICES,
        }),
      CANCELLED_BLE,
    );
    if (!device.gatt) throw new Error("Perangkat tidak mendukung GATT.");
    server = await device.gatt.connect();
    let target: BluetoothCharacteristicLike | null = null;
    for (const svc of await server.getPrimaryServices()) {
      const found = (await svc.getCharacteristics()).find(
        (c) => c.properties.write || c.properties.writeWithoutResponse,
      );
      if (found) {
        target = found;
        break;
      }
    }
    if (!target) throw new Error("Karakteristik tulis tidak ditemukan.");
    for (let i = 0; i < bytes.length; i += BLE_CHUNK) {
      const chunk = bytes.slice(i, i + BLE_CHUNK);
      if (
        target.properties.writeWithoutResponse &&
        target.writeValueWithoutResponse
      ) {
        await target.writeValueWithoutResponse(chunk);
      } else {
        await target.writeValue(chunk);
      }
      await sleep(BLE_DELAY_MS);
    }
  } catch (e) {
    throw toPrintError(e, "ble");
  } finally {
    try {
      if (server) await sleep(BLE_DISCONNECT_DELAY_MS);
      server?.disconnect();
    } catch {
      // ignore
    }
  }
}

export function printViaBrowser(canvas: HTMLCanvasElement): void {
  const win = window.open("", "_blank", "width=400,height=600");
  if (!win) {
    throw new NotaPrintError(
      "Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.",
    );
  }
  const src = canvas.toDataURL("image/png");
  win.document.write(
    `<!doctype html><html><head><title>Nota</title><style>` +
      `@page { margin: 0 }` +
      `html,body{margin:0;padding:0}` +
      `img{display:block;width:48mm;image-rendering:pixelated}` +
      `</style></head><body><img id="n" src="${src}"></body></html>`,
  );
  win.document.close();
  const img = win.document.getElementById("n") as HTMLImageElement | null;
  const go = () => {
    win.focus();
    win.print();
  };
  if (!img || img.complete) go();
  else img.onload = go;
}

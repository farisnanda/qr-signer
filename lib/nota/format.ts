export type NotaItem = { nama: string; harga: number; qty: number };

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

export function formatRupiah(n: number): string {
  return nf.format(Math.round(Number.isFinite(n) ? n : 0));
}

export function lineTotal(item: NotaItem): number {
  const { harga, qty } = item;
  if (!Number.isFinite(harga) || !Number.isFinite(qty) || harga < 0 || qty < 0) return 0;
  const total = Math.round(harga * qty);
  return Number.isFinite(total) ? total : 0;
}

export function notaTotal(items: NotaItem[]): number {
  return items.reduce((sum, it) => sum + lineTotal(it), 0);
}

export function wrapText(text: string, maxChars: number): string[] {
  const max = Math.max(1, Math.floor(maxChars) || 1);
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let w = word;
    while (w.length > max) {
      if (cur) {
        lines.push(cur);
        cur = "";
      }
      lines.push(w.slice(0, max));
      w = w.slice(max);
    }
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= max) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

/** Format Indonesia: "." pemisah ribuan, "," desimal; spasi dan awalan "Rp" diabaikan. Tidak valid -> 0. */
export function parseAngka(s: string): number {
  const t = s.trim().replace(/^rp\.?/i, "").replace(/\s+/g, "");
  if (!/^-?[\d.]*(,\d*)?$/.test(t)) return 0;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

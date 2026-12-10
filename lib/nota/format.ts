export type NotaItem = { nama: string; harga: number; qty: number };

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

export function formatRupiah(n: number): string {
  return nf.format(Math.round(Number.isFinite(n) ? n : 0));
}

export function lineTotal(item: NotaItem): number {
  const { harga, qty } = item;
  if (!Number.isFinite(harga) || !Number.isFinite(qty) || harga < 0 || qty < 0) return 0;
  return Math.round(harga * qty);
}

export function notaTotal(items: NotaItem[]): number {
  return items.reduce((sum, it) => sum + lineTotal(it), 0);
}

export function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let w = word;
    while (w.length > maxChars) {
      if (cur) {
        lines.push(cur);
        cur = "";
      }
      lines.push(w.slice(0, maxChars));
      w = w.slice(maxChars);
    }
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Nota de encomenda em PDF. Recebe a biblioteca por parâmetro para servir tanto o browser como as funções.
export interface OrderPdf {
  company: { name: string; nif: string; address: string; email: string };
  supplier: { name: string; nif: string; address: string };
  number: string; date: string; expected_date: string | null; delivery_address: string; notes: string; cost_center: string;
  lines: { description: string; unit: string; qty: number; unit_price: number; vat_rate: number; net: number }[];
  net: number; vat: number; total: number;
}
// deno-lint-ignore no-explicit-any
export async function orderPdf(lib: any, o: OrderPdf): Promise<Uint8Array> {
  const doc = await lib.PDFDocument.create();
  const reg = await doc.embedFont(lib.StandardFonts.Helvetica), bold = await doc.embedFont(lib.StandardFonts.HelveticaBold);
  const ink = lib.rgb(0.16, 0.16, 0.16), grey = lib.rgb(0.46, 0.46, 0.46), gold = lib.rgb(0.71, 0.63, 0.45);
  const L = 48, R = 547;
  const eur = (n: number) => n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " €";
  const num = (n: number) => String(Number(n)).replace(".", ",");
  const day = (s: string) => s.split("-").reverse().join("/");
  // As fontes padrão só cobrem WinAnsi: troca o que não existe em vez de rebentar.
  const safe = (s: string) => [...(s ?? "").replace(/[\r\n\t]+/g, " ")].map((c) => { try { reg.encodeText(c); return c; } catch { return "?"; } }).join("");
  let page = doc.addPage([595, 842]), y = 790;
  const text = (s: string, x: number, size = 9, font = reg, color = ink) => page.drawText(safe(s), { x, y, size, font, color });
  const right = (s: string, x: number, size = 9, font = reg, color = ink) => text(s, x - font.widthOfTextAtSize(safe(s), size), size, font, color);
  const wrap = (s: string, w: number, size = 9) => {
    const out: string[] = []; let cur = "";
    for (const word of safe(s).split(/\s+/)) {
      let rest = word;
      const next = cur ? `${cur} ${rest}` : rest;
      if (reg.widthOfTextAtSize(next, size) <= w) { cur = next; continue; }
      if (cur) out.push(cur);
      while (reg.widthOfTextAtSize(rest, size) > w) { let k = rest.length; while (k > 1 && reg.widthOfTextAtSize(rest.slice(0, k), size) > w) k--; out.push(rest.slice(0, k)); rest = rest.slice(k); }
      cur = rest;
    }
    if (cur) out.push(cur);
    return out;
  };
  const block = (s: string, x: number, w: number, color = ink) => { for (const l of wrap(s, w)) { text(l, x, 9, reg, color); y -= 12; } };
  const head = () => {
    page.drawRectangle({ x: L, y: y - 6, width: R - L, height: 20, color: lib.rgb(0.96, 0.95, 0.92) });
    text("Descrição", L + 6, 8, bold); right("Qtd.", 340, 8, bold); right("Preço", 410, 8, bold); right("IVA", 450, 8, bold); right("Valor", R - 6, 8, bold); y -= 22;
  };

  text(o.company.name, L, 15, bold); right("NOTA DE ENCOMENDA", R, 11, bold, gold); y -= 16;
  text(`NIF ${o.company.nif}`, L, 9, reg, grey); right(o.number, R, 11, bold); y -= 12;
  const y0 = y; block([o.company.address, o.company.email].filter(Boolean).join(" · "), L, 280, grey);
  const yl = y; y = y0; right(`Data: ${day(o.date)}`, R, 9, reg, grey); y -= 12;
  if (o.expected_date) { right(`Entrega prevista: ${day(o.expected_date)}`, R, 9, reg, grey); y -= 12; }
  y = Math.min(y, yl) - 14;
  const top = y; text("FORNECEDOR", L, 7, bold, gold); y -= 13; text(o.supplier.name, L, 10, bold); y -= 13; text(`NIF ${o.supplier.nif || "—"}`, L, 9, reg, grey); y -= 12; block(o.supplier.address, L, 230, grey);
  const bottom = y; y = top; text("ENTREGA / OBRA", 310, 7, bold, gold); y -= 13; if (o.cost_center) { text(o.cost_center, 310, 10, bold); y -= 13; } block(o.delivery_address, 310, 230, grey);
  y = Math.min(y, bottom) - 20; head();
  for (const l of o.lines) {
    const rows = wrap(l.description, 240);
    if (y - rows.length * 12 < 70) { page = doc.addPage([595, 842]); y = 790; head(); }
    right(`${num(l.qty)} ${l.unit}`, 340); right(eur(l.unit_price), 410); right(`${num(l.vat_rate)}%`, 450); right(eur(l.net), R - 6);
    for (const row of rows) { text(row, L + 6); y -= 12; }
    page.drawLine({ start: { x: L, y: y + 5 }, end: { x: R, y: y + 5 }, thickness: 0.5, color: lib.rgb(0.9, 0.9, 0.9) }); y -= 7;
  }
  const notes = wrap(o.notes, 270);
  if (y - Math.max(70, notes.length * 12) < 60) { page = doc.addPage([595, 842]); y = 790; }
  y -= 8; const yt = y;
  for (const [k, v] of [["Total sem IVA", o.net], ["IVA", o.vat]] as const) { text(k, 390, 9, reg, grey); right(eur(v), R - 6); y -= 14; }
  text("Total", 390, 11, bold); right(eur(o.total), R - 6, 11, bold);
  y = yt; if (o.notes) { text("OBSERVAÇÕES", L, 7, bold, gold); y -= 13; for (const n of notes) { text(n, L, 9, reg, grey); y -= 12; } }
  y = 34; text(`Indique a referência ${o.number} na fatura e na guia. Este documento não serve de fatura.`, L, 7, reg, grey);
  return doc.save();
}

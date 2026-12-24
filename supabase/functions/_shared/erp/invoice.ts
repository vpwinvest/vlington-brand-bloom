// Regras de leitura de documentos portugueses. Sem dependências: usado no browser, nas funções e nos testes.

export type DocType = "FT" | "FR" | "FS" | "NC" | "ND" | "RE" | "OUTRO";
export interface DocLine { description: string; qty: number; unit_price: number; vat_rate: number; net: number }
export interface ExtractedDoc {
  doc_type: DocType;
  seller_name: string; seller_nif: string;
  buyer_name: string; buyer_nif: string;
  number: string; atcud: string;
  issue_date: string; due_date: string | null;
  currency: string;
  net: number; vat: number; withholding: number; total: number;
  reverse_charge: boolean;
  iban: string;
  lines: DocLine[];
  references: { number: string; amount: number }[];
}
export type Ingest =
  | { rpc: "erp_ingest_purchase" | "erp_ingest_sale" | "erp_ingest_receipt"; payload: Record<string, unknown> }
  | { rpc: null; reason: string };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const cleanNif = (s: string) => s.replace(/[^0-9A-Za-z]/g, "").toUpperCase().replace(/^PT(?=\d{9}$)/, "");

export function validNif(raw: string): boolean {
  const n = cleanNif(raw);
  if (!/^[1235689]\d{8}$/.test(n)) return false;
  const sum = [...n.slice(0, 8)].reduce((a, d, i) => a + Number(d) * (9 - i), 0);
  const c = 11 - (sum % 11);
  return Number(n[8]) === (c >= 10 ? 0 : c);
}

const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Código QR obrigatório nas faturas portuguesas (Portaria 195/2020). */
export function parseAtQr(text: string): Partial<ExtractedDoc> | null {
  const f: Record<string, string> = {};
  for (const part of text.trim().split("*")) {
    const i = part.indexOf(":");
    if (i > 0) f[part.slice(0, i)] = part.slice(i + 1);
  }
  if (!f.A || !f.D || !f.G || !/^\d{8}$/.test(f.F ?? "") || !f.O) return null;
  const type = (["FT", "FR", "FS", "NC", "ND"].includes(f.D) ? f.D : ["RE", "RG", "RC"].includes(f.D) ? "RE" : "OUTRO") as DocType;
  const gross = Number(f.O), taxes = Number(f.N ?? 0), withholding = Number(f.P ?? 0);
  if ([gross, taxes, withholding].some(Number.isNaN)) return null;
  return {
    doc_type: type, seller_nif: cleanNif(f.A), buyer_nif: cleanNif(f.B ?? ""), number: f.G, atcud: f.H ?? "",
    issue_date: `${f.F.slice(0, 4)}-${f.F.slice(4, 6)}-${f.F.slice(6)}`,
    vat: r2(taxes), net: r2(gross - taxes), withholding: r2(withholding), total: r2(gross - withholding),
  };
}

const EMPTY: ExtractedDoc = {
  doc_type: "OUTRO", seller_name: "", seller_nif: "", buyer_name: "", buyer_nif: "", number: "", atcud: "", issue_date: "", due_date: null,
  currency: "EUR", net: 0, vat: 0, withholding: 0, total: 0, reverse_charge: false, iban: "", lines: [], references: [],
};

/** Junta a leitura por IA ao QR. O QR manda: é gerado pelo programa certificado do emissor. */
export function mergeQr(ai: ExtractedDoc | null, qr: Partial<ExtractedDoc> | null): { doc: ExtractedDoc; conflicts: string[] } {
  const conflicts: string[] = [];
  if (ai && qr) {
    if (cleanNif(ai.seller_nif) !== qr.seller_nif) conflicts.push("O NIF do emissor no texto é diferente do que está no código QR.");
    if (Math.abs(ai.total - (qr.total ?? 0)) > 0.02) conflicts.push("O total no texto é diferente do que está no código QR.");
  }
  return { doc: { ...EMPTY, ...(ai ?? {}), ...(qr ?? {}) }, conflicts };
}

/** Decide o destino do documento (compra, venda, recibo) e o que precisa de confirmação humana. */
export function toIngest(d: ExtractedDoc, ownNif: string, extra: { file_path?: string; source?: string; blocking?: string[]; warnings?: string[] } = {}): Ingest {
  const own = cleanNif(ownNif), seller = cleanNif(d.seller_nif), buyer = cleanNif(d.buyer_nif);
  if (d.doc_type === "OUTRO") return { rpc: null, reason: "Não é uma fatura nem um recibo." };
  if (!own) return { rpc: null, reason: "Falta indicar o NIF da empresa nas Definições." };
  if (!d.number.trim() || !isDate(d.issue_date)) return { rpc: null, reason: "Não foi possível ler o número ou a data do documento." };
  const file = { file_path: extra.file_path ?? null };
  if (seller === own) {
    if (d.doc_type === "RE") return { rpc: "erp_ingest_receipt", payload: { ...file, number: d.number, customer_nif: buyer, customer_name: d.buyer_name, date: d.issue_date, total: r2(d.total), references: d.references } };
    return { rpc: "erp_ingest_sale", payload: { ...file, doc_type: d.doc_type, number: d.number, atcud: d.atcud, customer_nif: buyer, customer_name: d.buyer_name, issue_date: d.issue_date, due_date: isDate(d.due_date) ? d.due_date : null, net: r2(d.net), vat: r2(d.vat), total: r2(d.net + d.vat), lines: d.lines } };
  }
  if (d.doc_type === "RE") return { rpc: null, reason: "Recibo de fornecedor: guardado, não precisa de lançamento." };

  const blocking = [...(extra.blocking ?? [])], warnings = [...(extra.warnings ?? [])];
  const net = r2(d.net), withholding = r2(d.withholding), total = r2(Math.abs(d.total));
  let vat = r2(d.vat);
  if (Math.abs(net + vat - withholding - total) > 0.05) {
    blocking.push(`Os valores não batem certo: ${net} + IVA ${vat} − retenção ${withholding} ≠ ${total}.`);
    vat = r2(total + withholding - net);
  }
  if (total === 0) blocking.push("O total lido é zero.");
  if (!seller) blocking.push("Não foi possível ler o NIF do fornecedor.");
  else if (/^\d{9}$/.test(seller) && !validNif(seller)) blocking.push("O NIF do fornecedor é inválido.");
  if (!buyer) warnings.push("A fatura não indica o NIF da empresa.");
  else if (buyer !== own) blocking.push(`A fatura está em nome de outro contribuinte (${buyer}).`);
  if (d.currency && d.currency !== "EUR") blocking.push(`Fatura em ${d.currency}: converta os valores para euros.`);
  if (Date.parse(d.issue_date) > Date.now() + 2 * 864e5) blocking.push("A data da fatura está no futuro.");
  return {
    rpc: "erp_ingest_purchase",
    payload: {
      ...file, source: extra.source ?? "email", doc_type: d.doc_type, supplier_nif: seller, supplier_name: d.seller_name, number: d.number, atcud: d.atcud,
      issue_date: d.issue_date, due_date: isDate(d.due_date) && d.due_date >= d.issue_date ? d.due_date : null, net, vat, withholding, total, reverse_charge: d.reverse_charge, iban: d.iban, lines: d.lines, blocking, warnings,
    },
  };
}

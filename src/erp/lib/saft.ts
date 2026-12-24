// SAF-T (PT) exportado do EBIZ → pedidos de importação. Corre todo no browser.
export interface SaftResult { nif: string; sales: Record<string, unknown>[]; receipts: Record<string, unknown>[] }

export function decodeXml(buf: ArrayBuffer): string {
  const head = new TextDecoder("latin1").decode(buf.slice(0, 200));
  return new TextDecoder(head.match(/encoding=["']([^"']+)/i)?.[1] ?? "utf-8").decode(buf);
}
export function parseSaft(xml: string): SaftResult {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const kids = (e: Element | null | undefined, n: string) => (e ? [...e.children].filter((c) => c.localName === n) : []);
  const get = (e: Element | null | undefined, ...path: string[]) => path.reduce<Element | undefined>((x, n) => kids(x, n)[0], e ?? undefined);
  const txt = (e: Element | null | undefined, ...path: string[]) => get(e, ...path)?.textContent?.trim() ?? "";
  const num = (e: Element | null | undefined, ...path: string[]) => Number(txt(e, ...path) || 0);
  const root = doc.documentElement;
  if (root?.localName !== "AuditFile") throw new Error("O ficheiro não é um SAF-T válido.");
  const nif = txt(root, "Header", "TaxRegistrationNumber");
  const cust = new Map(kids(get(root, "MasterFiles"), "Customer").map((c) => [txt(c, "CustomerID"), { customer_nif: txt(c, "CustomerTaxID"), customer_name: txt(c, "CompanyName") }]));
  const src = get(root, "SourceDocuments");
  const sales = kids(get(src, "SalesInvoices"), "Invoice").filter((i) => ["FT", "FR", "FS", "NC", "ND"].includes(txt(i, "InvoiceType"))).map((i) => ({
    doc_type: txt(i, "InvoiceType"), number: txt(i, "InvoiceNo"), atcud: txt(i, "ATCUD"), issue_date: txt(i, "InvoiceDate"),
    cancelled: txt(i, "DocumentStatus", "InvoiceStatus") === "A", ...cust.get(txt(i, "CustomerID")),
    net: num(i, "DocumentTotals", "NetTotal"), vat: num(i, "DocumentTotals", "TaxPayable"), total: num(i, "DocumentTotals", "GrossTotal"),
    lines: kids(i, "Line").map((l) => ({ description: txt(l, "ProductDescription") || txt(l, "Description"), qty: num(l, "Quantity"), unit_price: num(l, "UnitPrice"), vat_rate: num(l, "Tax", "TaxPercentage"), net: Math.abs(num(l, "CreditAmount") || num(l, "DebitAmount")) })),
  }));
  const receipts = kids(get(src, "Payments"), "Payment").filter((p) => txt(p, "DocumentStatus", "PaymentStatus") !== "A").map((p) => ({
    number: txt(p, "PaymentRefNo"), date: txt(p, "TransactionDate"), ...cust.get(txt(p, "CustomerID")), total: num(p, "DocumentTotals", "GrossTotal"),
    references: kids(p, "Line").map((l) => ({ number: txt(l, "SourceDocumentID", "OriginatingON"), amount: num(l, "CreditAmount") - num(l, "DebitAmount") })),
  }));
  // Faturas antes de notas de crédito e recibos, por data, para que as ligações existam.
  sales.sort((a, b) => a.issue_date.localeCompare(b.issue_date));
  return { nif, sales, receipts };
}

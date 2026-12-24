import { describe, expect, it } from "vitest";
import { type ExtractedDoc, mergeQr, parseAtQr, toIngest, validNif } from "../../../supabase/functions/_shared/erp/invoice.ts";
import { parseSaft } from "./saft";
import { forecast, summary } from "./calc";

const OWN = "500000000";
const QR = "A:501234560*B:500000000*C:PT*D:FT*E:N*F:20261222*G:FT F26/20*H:J6NB2C6Z-20*I1:PT*I7:11000.00*I8:2530.00*N:2530.00*O:13530.00*Q:WYkS*R:2442";
const p = (x: ReturnType<typeof toIngest>) => ("payload" in x ? x.payload : {}) as Record<string, unknown> & { blocking: string[] };

describe("documentos", () => {
  it("valida NIF", () => { expect(validNif("501234560")).toBe(true); expect(validNif("PT 501 234 560")).toBe(true); expect(validNif("501234561")).toBe(false); });
  it("lê o QR fiscal", () => {
    expect(parseAtQr(QR)).toMatchObject({ doc_type: "FT", seller_nif: "501234560", number: "FT F26/20", issue_date: "2026-12-22", net: 11000, vat: 2530, total: 13530 });
    expect(parseAtQr(QR + "*P:100.00")).toMatchObject({ withholding: 100, total: 13430 });
    expect(parseAtQr("https://exemplo.pt")).toBeNull();
  });
  const doc = mergeQr(null, parseAtQr(QR)).doc;
  it("encaminha para compras, vendas e recibos", () => {
    expect(toIngest(doc, OWN).rpc).toBe("erp_ingest_purchase"); expect(p(toIngest(doc, OWN)).blocking).toEqual([]);
    expect(toIngest(doc, "501234560").rpc).toBe("erp_ingest_sale");
    expect(toIngest({ ...doc, doc_type: "RE" }, "501234560").rpc).toBe("erp_ingest_receipt");
    expect(toIngest({ ...doc, doc_type: "OUTRO" }, OWN).rpc).toBeNull();
    expect(toIngest(doc, "").rpc).toBeNull();
  });
  it("bloqueia valores incoerentes, outro contribuinte, NIF inválido e moeda estrangeira", () => {
    for (const bad of [{ net: 1 }, { buyer_nif: "502222220" }, { seller_nif: "501234561" }, { currency: "USD" }, { total: 0, net: 0, vat: 0 }]) expect(p(toIngest({ ...doc, ...bad }, OWN)).blocking.length).toBeGreaterThan(0);
  });
  it("QR prevalece sobre a IA e assinala conflitos", () => {
    const m = mergeQr({ ...doc, total: 1, seller_name: "X" } as ExtractedDoc, parseAtQr(QR));
    expect(m.doc.total).toBe(13530); expect(m.doc.seller_name).toBe("X"); expect(m.conflicts).toHaveLength(1);
  });
});

it("SAF-T: faturas, anuladas e recibos", () => {
  const r = parseSaft(`<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:PT_1.04_01"><Header><TaxRegistrationNumber>500000000</TaxRegistrationNumber></Header>
  <MasterFiles><Customer><CustomerID>7</CustomerID><CustomerTaxID>501234560</CustomerTaxID><CompanyName>Cli</CompanyName></Customer></MasterFiles>
  <SourceDocuments><SalesInvoices><Invoice><InvoiceNo>FT F26/20</InvoiceNo><ATCUD>X-20</ATCUD><DocumentStatus><InvoiceStatus>A</InvoiceStatus></DocumentStatus><InvoiceDate>2026-12-22</InvoiceDate><InvoiceType>FT</InvoiceType><CustomerID>7</CustomerID>
  <Line><ProductDescription>Obra</ProductDescription><Quantity>1</Quantity><UnitPrice>100</UnitPrice><CreditAmount>100</CreditAmount><Tax><TaxPercentage>23</TaxPercentage></Tax></Line>
  <DocumentTotals><TaxPayable>23</TaxPayable><NetTotal>100</NetTotal><GrossTotal>123</GrossTotal></DocumentTotals></Invoice></SalesInvoices>
  <Payments><Payment><PaymentRefNo>RE 1/1</PaymentRefNo><TransactionDate>2026-12-23</TransactionDate><CustomerID>7</CustomerID><Line><SourceDocumentID><OriginatingON>FT F26/20</OriginatingON></SourceDocumentID><CreditAmount>123</CreditAmount></Line><DocumentTotals><GrossTotal>123</GrossTotal></DocumentTotals></Payment></Payments></SourceDocuments></AuditFile>`);
  expect(r.sales[0]).toMatchObject({ number: "FT F26/20", cancelled: true, customer_nif: "501234560", total: 123, lines: [{ net: 100, vat_rate: 23 }] });
  expect(r.receipts[0]).toMatchObject({ number: "RE 1/1", references: [{ number: "FT F26/20", amount: 123 }] });
  expect(() => parseSaft("<a/>")).toThrow();
});

describe("dashboard", () => {
  const s = (o: object) => ({ status: "emitida", issue_date: "2026-12-05", due_date: "2026-12-10", signed_net: 100, signed_vat: 23, open_amount: 123, ...o }) as never;
  const c = (o: object) => ({ status: "lancada", issue_date: "2026-11-05", due_date: "2027-01-10", signed_net: 40, signed_vat: 9.2, open_amount: 49.2, ...o }) as never;
  it("ignora rascunhos, anuladas e por rever; separa vencido", () => {
    const r = summary([s({}), s({ status: "por_emitir" }), s({ issue_date: "2025-12-05", open_amount: 0 })], [c({}), c({ status: "rever" }), c({ status: "anulada" })], "2026-12-24");
    expect(r).toMatchObject({ sales: 100, purchases: 40, result: 60, receivable: 123, receivableOverdue: 123, payable: 49.2, payableOverdue: 0 });
    expect(r.vatQuarter).toBeCloseTo(13.8);
  });
  it("previsão acumula por prazo", () => expect(forecast(1000, [s({})], [c({})], "2026-12-24", [30]).map((x) => x.balance)).toEqual([1073.8]));
});

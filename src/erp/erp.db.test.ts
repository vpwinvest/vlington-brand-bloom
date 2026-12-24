// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ADMIN = "00000000-0000-0000-0000-000000000001", VIEW = "00000000-0000-0000-0000-000000000002", OUT = "00000000-0000-0000-0000-000000000003";
let db: PGlite;
const as = async (uid: string, role = "authenticated") => {
  await db.exec(`reset role; select set_config('app.uid','${uid}',false), set_config('app.role','${role}',false); set role ${role};`);
};
const rpc = async <T = string>(fn: string, ...args: unknown[]) => {
  const ph = args.map((a, i) => `$${i + 1}${a !== null && typeof a === "object" ? "::jsonb" : ""}`).join(",");
  const r = await db.query<{ v: T }>(`select public.${fn}(${ph}) v`, args.map((a) => (a !== null && typeof a === "object" ? JSON.stringify(a) : a)));
  return r.rows[0].v;
};
const one = async (sql: string, p: unknown[] = []) => (await db.query<Record<string, never>>(sql, p)).rows[0] as Record<string, unknown>;
let cc = "", bank = "", wh = "", item = "";

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync("src/erp/demo/stubs.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/20261224120000_erp.sql", "utf8"));
  await db.exec(`insert into auth.users values ('${ADMIN}','a@x.pt',now()),('${VIEW}','v@x.pt',now()),('${OUT}','o@x.pt',now());
    insert into erp_members(user_id,email,role) values ('${ADMIN}','a@x.pt','admin'),('${VIEW}','v@x.pt','leitura');`);
  await as(ADMIN);
  cc = (await one("insert into erp_cost_centers(name) values ('Obra A') returning id")).id as string;
  bank = (await one("insert into erp_accounts(name,opening_balance) values ('Banco',1000) returning id")).id as string;
  wh = (await one("insert into erp_warehouses(name) values ('Central') returning id")).id as string;
  item = (await one("insert into erp_items(sku,name) values ('T1','Tijolo') returning id")).id as string;
}, 60000);

const inv = (o = {}) => ({ supplier_nif: "501234560", supplier_name: "Forn", doc_type: "FT", number: "FT A/1", issue_date: "2026-12-01", net: 100, vat: 23, total: 123, warnings: [], blocking: [], lines: [], ...o });

describe("permissões", () => {
  it("quem não é membro não vê nem altera nada", async () => {
    await as(OUT);
    expect((await db.query("select * from erp_v_purchases")).rows).toHaveLength(0);
    expect((await db.query("select * from erp_settings")).rows).toHaveLength(0);
    await expect(rpc("erp_ingest_purchase", inv())).rejects.toThrow(/permissão/);
    await expect(db.query("insert into erp_members(user_id,email,role) values ($1,'o@x.pt','admin')", [OUT])).rejects.toThrow();
    await expect(rpc("erp_claim_invite", "errado")).rejects.toThrow(/inválido/);
  });
  it("leitura não escreve, e ninguém chama funções internas nem edita documentos à mão", async () => {
    await as(VIEW);
    await expect(db.query("insert into erp_cost_centers(name) values ('X')")).rejects.toThrow();
    await expect(rpc("erp_save_order", { lines: [] })).rejects.toThrow(/permissão/);
    await as(ADMIN);
    await expect(db.query("select erp_pay('out',null,null,null,null,null,null,null,null)")).rejects.toThrow(/permission denied/);
    await expect(db.query("update erp_purchases set total = 1")).rejects.toThrow(/permission denied/);
  });
  it("visitante anónimo não tem qualquer acesso", async () => {
    await as("", "anon");
    await expect(db.query("select * from erp_parties")).rejects.toThrow(/permission denied/);
    await expect(rpc("erp_ingest_purchase", inv())).rejects.toThrow(/permission denied/);
  });
  it("convite só serve uma vez e só para o e-mail certo", async () => {
    await as(ADMIN);
    const code = (await one("insert into erp_invites(email,role) values ('o@x.pt','leitura') returning code")).code as string;
    await as(VIEW); await expect(rpc("erp_claim_invite", code)).rejects.toThrow();
    await as(OUT); expect(await rpc("erp_claim_invite", code)).toBe("leitura");
    await expect(rpc("erp_claim_invite", code)).rejects.toThrow();
  });
});

describe("compras", () => {
  it("entra sozinha, fica à espera do centro de custo, e não duplica", async () => {
    await as("", "service_role");
    const r = await rpc<{ result: string; purchase_id: string }>("erp_ingest_purchase", inv());
    expect(r.result).toBe("por_classificar");
    expect((await rpc<{ result: string }>("erp_ingest_purchase", inv({ number: "Fatura A / 1" }))).result).toBe("duplicado");
    await as(ADMIN);
    await rpc("erp_classify_purchase", r.purchase_id, cc);
    expect((await one("select status, open_amount::float o from erp_v_purchases where id=$1", [r.purchase_id]))).toEqual({ status: "lancada", o: 123 });
  });
  it("sugere o último centro de custo do fornecedor", async () => {
    const r = await rpc<{ purchase_id: string }>("erp_ingest_purchase", inv({ number: "FT A/2" }));
    expect((await one("select suggested_cost_center s from erp_v_purchases where id=$1", [r.purchase_id])).s).toBe(cc);
  });
  it("IBAN trocado bloqueia: não conta para saldos nem pode ser paga", async () => {
    await db.query("update erp_parties set iban='PT50000100000000000000001' where nif='501234560'");
    const r = await rpc<{ result: string; purchase_id: string }>("erp_ingest_purchase", inv({ number: "FT A/3", iban: "PT50 9999 0000 0000 0000 0000 9" }));
    expect(r.result).toBe("rever");
    const d = await one("select supplier_id s, open_amount::float o from erp_v_purchases where id=$1", [r.purchase_id]);
    expect(d.o).toBe(0);
    await expect(rpc("erp_register_payment", { direction: "out", party_id: d.s, allocations: [{ id: r.purchase_id, amount: 123 }] })).rejects.toThrow(/inválido/);
    await expect(rpc("erp_classify_purchase", r.purchase_id, cc)).rejects.toThrow(/Reveja/);
  });
  it("totais incoerentes são recusados", async () => {
    await expect(rpc("erp_save_purchase", inv({ number: "Z", total: 200 }))).rejects.toThrow();
  });
  it("fatura-recibo fica paga ao classificar", async () => {
    const r = await rpc<{ purchase_id: string }>("erp_ingest_purchase", inv({ number: "FR 1", doc_type: "FR" }));
    await rpc("erp_classify_purchase", r.purchase_id, cc, bank);
    expect((await one("select open_amount::float o from erp_v_purchases where id=$1", [r.purchase_id])).o).toBe(0);
    expect((await one("select balance::float b from erp_v_accounts where id=$1", [bank])).b).toBe(877);
  });
  it("stock entra com a fatura e é estornado ao anular; editar não duplica", async () => {
    const base = inv({ number: "ST1", cost_center_id: cc, warehouse_id: wh, lines: [{ item_id: item, description: "Tijolo", qty: 10, unit_price: 10, vat_rate: 23, net: 100 }] });
    const id = await rpc("erp_save_purchase", base);
    await rpc("erp_save_purchase", { ...base, id });
    expect((await one("select qty::float q from erp_v_stock where item_id=$1 and warehouse_id=$2", [item, wh])).q).toBe(10);
    await rpc("erp_cancel_purchase", id);
    expect((await one("select qty::float q from erp_v_stock where item_id=$1 and warehouse_id=$2", [item, wh])).q).toBe(0);
  });
});

describe("tesouraria", () => {
  it("paga fatura menos nota de crédito e a conta corrente bate certo", async () => {
    const mk = async (n: string, t: string, net: number, vat: number) => (await rpc<{ purchase_id: string }>("erp_ingest_purchase", inv({ supplier_nif: "502222220", supplier_name: "B", number: n, doc_type: t, net, vat, total: net + vat }))).purchase_id;
    const f = await mk("F1", "FT", 100, 23), c = await mk("C1", "NC", 20, 4.6);
    const p = (await one("select supplier_id s from erp_purchases where id=$1", [f])).s;
    await expect(rpc("erp_register_payment", { direction: "out", party_id: p, allocations: [{ id: f, amount: 200 }] })).rejects.toThrow(/excede/);
    const y = await rpc("erp_register_payment", { direction: "out", party_id: p, account_id: bank, allocations: [{ id: f, amount: 123 }, { id: c, amount: -24.6 }] });
    expect((await one("select amount::float a, receipt_status r from erp_payments where id=$1", [y]))).toEqual({ a: 98.4, r: "nao_aplicavel" });
    expect(Number((await one("select sum(credit-debit) s from erp_v_ledger where party_id=$1", [p])).s)).toBe(0);
    await rpc("erp_cancel_payment", y);
    expect(Number((await one("select sum(open_amount) s from erp_v_purchases where supplier_id=$1", [p])).s)).toBe(98.4);
  });
});

describe("faturação EBIZ", () => {
  it("rascunho → por emitir → o PDF do EBIZ fecha-a → recebimento → recibo automático", async () => {
    const cust = (await one("insert into erp_parties(name,nif,is_customer) values ('Cli','503333330',true) returning id")).id;
    const s = { customer_id: cust, issue_date: "2026-12-10", status: "por_emitir", warehouse_id: wh, lines: [{ description: "Serviço", qty: 1, unit_price: 11000, vat_rate: 23 }] };
    const id = await rpc("erp_save_sale", s);
    expect((await one("select open_amount::float o from erp_v_sales where id=$1", [id])).o).toBe(0);
    const r = await rpc<{ result: string; sale_id: string }>("erp_ingest_sale", { doc_type: "FT", number: "FT F26/20", customer_nif: "503333330", customer_name: "Cli", issue_date: "2026-12-10", net: 11000, vat: 2530, total: 13530 });
    expect(r).toEqual({ result: "emitida", sale_id: id });
    await expect(rpc("erp_save_sale", { ...s, id })).rejects.toThrow(/não se altera/);
    const y = await rpc("erp_register_payment", { direction: "in", party_id: cust, account_id: bank, allocations: [{ id, amount: 13530 }] });
    expect((await one("select receipt_status r from erp_payments where id=$1", [y])).r).toBe("por_emitir");
    const rc = { number: "RE R26/1", customer_nif: "503333330", customer_name: "Cli", date: "2026-12-11", total: 13530, references: [{ number: "FT F26/20", amount: 13530 }] };
    expect((await rpc<{ result: string }>("erp_ingest_receipt", rc)).result).toBe("emitido");
    expect((await rpc<{ result: string }>("erp_ingest_receipt", rc)).result).toBe("duplicado");
    expect(Number((await one("select sum(debit-credit) s from erp_v_ledger where party_id=$1", [cust])).s)).toBe(0);
  });
  it("recibo sem fatura não vira adiantamento; nome provisório é corrigido", async () => {
    expect((await rpc<{ result: string }>("erp_ingest_receipt", { number: "RE 9", customer_nif: "505555550", customer_name: "", date: "2026-01-08", total: 5, references: [] })).result).toBe("sem_fatura");
    expect((await one("select count(*)::int n from erp_payments where receipt_number='RE 9'")).n).toBe(0);
    await rpc("erp_ingest_purchase", inv({ supplier_nif: "505555550", supplier_name: "Nome Real", number: "Q1" }));
    expect((await one("select name from erp_parties where nif='505555550'")).name).toBe("Nome Real");
  });
  it("documentos antigos do EBIZ: cria fatura e recibo; IVA zero exige motivo", async () => {
    await rpc("erp_ingest_sale", { doc_type: "FT", number: "FT 2025/30", customer_nif: "504444440", customer_name: "D", issue_date: "2026-01-02", net: 17500, vat: 0, total: 17500 });
    const r = await rpc<{ result: string }>("erp_ingest_receipt", { number: "RE R26/2", customer_nif: "504444440", customer_name: "D", date: "2026-01-08", total: 17500, references: [{ number: "FT 2025/30", amount: 17500 }] });
    expect(r.result).toBe("criado");
    expect((await one("select open_amount::float o from erp_v_sales where number='FT 2025/30'")).o).toBe(0);
    const c = (await one("select id from erp_parties where nif='504444440'")).id;
    await expect(rpc("erp_save_sale", { customer_id: c, issue_date: "2026-12-10", status: "por_emitir", lines: [{ description: "x", qty: 1, unit_price: 1, vat_rate: 0 }] })).rejects.toThrow(/isenção/);
  });
});

describe("encomendas e stock", () => {
  it("numera, envia, recebe parcialmente e dá entrada em armazém", async () => {
    const sup = (await one("select id from erp_parties where nif='501234560'")).id;
    const o = { supplier_id: sup, lines: [{ item_id: item, description: "Tijolo", qty: 10, unit_price: 2, vat_rate: 23 }] };
    const id = await rpc("erp_save_order", o); await rpc("erp_save_order", o);
    expect((await db.query<{ number: string }>("select number from erp_orders order by created_at")).rows.map((r) => r.number.split("/")[1])).toEqual(["1", "2"]);
    const line = (await one("select id from erp_order_lines where order_id=$1", [id])).id;
    await expect(rpc("erp_receive_order", id, wh, [{ line_id: line, qty: 4 }])).rejects.toThrow(/enviadas/);
    await rpc("erp_set_order_status", id, "enviada", "f@x.pt");
    await rpc("erp_receive_order", id, wh, [{ line_id: line, qty: 4 }]);
    expect((await one("select status from erp_orders where id=$1", [id])).status).toBe("parcial");
    await expect(rpc("erp_receive_order", id, wh, [{ line_id: line, qty: 7 }])).rejects.toThrow(/inválida/);
    await expect(rpc("erp_move_stock", { item_id: item, warehouse_id: wh, qty: 5, reason: "consumo" })).rejects.toThrow(/Só existem 4/);
    await rpc("erp_receive_order", id, wh, [{ line_id: line, qty: 6 }]);
    expect((await one("select status from erp_orders where id=$1", [id])).status).toBe("recebida");
  });
});

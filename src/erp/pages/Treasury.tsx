import { FileText, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { openFile, useAccounts, useAction, useErp, useList, useParties } from "../hooks";
import { countsPurchase, countsSale, day, eur, r2, today } from "../lib/calc";
import type { Account, Payment, Purchase, Sale } from "../types";
import { Btn, Drawer, Num, NumInput, Page, Panel, PartyPick, Select, Table, Tabs, Tag, Text, opts } from "../ui";

type Doc = { id: string; party_id: string; party: string; number: string; due: string; open: number };
type View = "receber" | "pagar" | "recibos" | "movimentos" | "contas";
export default function Treasury() {
  const [sp, setSp] = useSearchParams(), view = (["receber", "pagar", "recibos", "movimentos", "contas"].includes(sp.get("ver") ?? "") ? sp.get("ver") : "receber") as View;
  const { canWrite, api } = useErp(), sales = useList<Sale>("erp_v_sales", "issue_date", false), buys = useList<Purchase>("erp_v_purchases", "issue_date", false), pays = useList<Payment>("erp_v_payments", "date", false), acc = useAccounts(), { run, busy } = useAction();
  const [pay, setPay] = useState<{ dir: "in" | "out"; party: string; doc?: string } | null>(null), [receipt, setReceipt] = useState<Payment | null>(null), [mov, setMov] = useState<Payment | null>(null);
  const byDue = (a: Doc, b: Doc) => a.due.localeCompare(b.due);
  const inn = useMemo<Doc[]>(() => (sales.data ?? []).filter((s) => countsSale(s) && s.open_amount !== 0).map((s) => ({ id: s.id, party_id: s.customer_id, party: s.customer_name, number: s.number ?? "", due: s.due_date, open: s.open_amount })).sort(byDue), [sales.data]);
  const out = useMemo<Doc[]>(() => (buys.data ?? []).filter((s) => countsPurchase(s) && s.open_amount !== 0).map((s) => ({ id: s.id, party_id: s.supplier_id, party: s.supplier_name, number: s.number, due: s.due_date, open: s.open_amount })).sort(byDue), [buys.data]);
  const waiting = (pays.data ?? []).filter((p) => p.receipt_status === "por_emitir" && !p.cancelled);
  const docs = view === "receber" ? inn : out, dir = view === "receber" ? "in" : "out", q = view === "receber" ? sales : buys, now = today();
  const setAccount = (p: Payment, a: string) => run((x) => x.rpc("erp_set_payment_account", { p_id: p.id, p_account: a || null }), "Conta atualizada.");
  return <Page title="Tesouraria" actions={canWrite && <><Btn onClick={() => setPay({ dir: "out", party: "" })}>Registar pagamento</Btn><Btn kind="main" onClick={() => setPay({ dir: "in", party: "" })}><Plus />Registar recebimento</Btn></>}>
    <Tabs value={view} onChange={(v) => setSp({ ver: v }, { replace: true })} items={[["receber", "A receber", inn.length], ["pagar", "A pagar", out.length], ["recibos", "Recibos por emitir", waiting.length], ["movimentos", "Movimentos"], ["contas", "Contas"]]} />
    {(view === "receber" || view === "pagar") && <><p className="mb-3 text-sm text-[#5b5852]">Total em aberto <strong className="tabular-nums text-foreground">{eur(r2(docs.reduce((t, d) => t + d.open, 0)))}</strong></p>
      <Table key={view} rows={docs} loading={q.isLoading} error={q.error} id={(d) => d.id} empty="Nada em aberto." file={view} search={(d) => `${d.party} ${d.number} ${d.open}`} onOpen={canWrite ? (d) => setPay({ dir, party: d.party_id, doc: d.id }) : undefined}
        card={(d) => ({ title: d.party, sub: `${d.number} · vence ${day(d.due)}`, right: eur(d.open), tag: d.open < 0 ? <Tag tone="blue">Crédito</Tag> : d.due < now ? <Tag tone="red">Vencida</Tag> : undefined })}
        cols={[{ h: "Vencimento", c: (d) => <span className={d.due < now && d.open > 0 ? "font-medium text-[#a02c20]" : ""}>{day(d.due)}</span>, v: (d) => d.due }, { h: view === "receber" ? "Cliente" : "Fornecedor", c: (d) => <span className="font-medium">{d.party}</span>, v: (d) => d.party }, { h: "Documento", c: (d) => d.number, v: (d) => d.number }, { h: "Em aberto", right: true, c: (d) => eur(d.open), v: (d) => d.open }, ...(canWrite ? [{ h: "", right: true, c: () => <span className="text-[13px] font-medium text-[#7a5e1a]">{view === "receber" ? "Receber" : "Pagar"}</span> }] : [])]} /></>}
    {view === "recibos" && <><p className="mb-3 text-sm text-[#5b5852]">Emita o recibo no EBIZ. Quando o PDF chegar ao e-mail de receção, o número fica registado sozinho.</p><Table rows={waiting} loading={pays.isLoading} error={pays.error} id={(p) => p.id} onOpen={canWrite ? setReceipt : undefined} empty="Todos os recibos estão emitidos."
      card={(p) => ({ title: p.party_name, sub: `${day(p.date)} · ${p.documents ?? "Adiantamento"}`, right: eur(p.amount) })} cols={[{ h: "Recebido", c: (p) => day(p.date) }, { h: "Cliente", c: (p) => <span className="font-medium">{p.party_name}</span> }, { h: "Faturas", c: (p) => p.documents ?? "Adiantamento" }, { h: "Valor", right: true, c: (p) => eur(p.amount) }]} /></>}
    {view === "movimentos" && <Table rows={pays.data ?? []} loading={pays.isLoading} error={pays.error} id={(p) => p.id} onOpen={setMov} empty="Ainda não há movimentos." file="movimentos" search={(p) => `${p.party_name} ${p.documents ?? ""} ${p.reference} ${p.receipt_number ?? ""} ${p.amount}`}
      card={(p) => ({ title: p.party_name, sub: `${day(p.date)} · ${p.documents ?? "Adiantamento"}`, right: <Amt p={p} />, tag: p.cancelled ? <Tag tone="grey">Anulado</Tag> : undefined })}
      cols={[{ h: "Data", c: (p) => day(p.date), v: (p) => p.date }, { h: "Entidade", c: (p) => <span className="font-medium">{p.party_name}</span>, v: (p) => p.party_name }, { h: "Documentos", c: (p) => p.documents ?? "Adiantamento", v: (p) => p.documents ?? "" }, { h: "Recibo", c: (p) => p.receipt_number ?? (p.receipt_status === "por_emitir" ? <Tag tone="amber">Por emitir</Tag> : "—"), v: (p) => p.receipt_number ?? "" }, { h: "Conta", c: (p) => p.account_name ?? <Tag tone="amber">Por indicar</Tag>, v: (p) => p.account_name ?? "" }, { h: "Valor", right: true, c: (p) => <Amt p={p} />, v: (p) => (p.cancelled ? 0 : p.direction === "in" ? p.amount : -p.amount) }]} />}
    {view === "contas" && <Accounts accounts={acc.all} />}
    {pay && <Pay {...pay} docs={pay.dir === "in" ? inn : out} onClose={() => setPay(null)} />}
    {receipt && <Receipt p={receipt} onClose={() => setReceipt(null)} />}
    {mov && <Drawer open onClose={() => setMov(null)} title={mov.party_name} sub={`${mov.direction === "in" ? "Recebimento" : "Pagamento"} de ${day(mov.date)}`} footer={<>{mov.receipt_file && <Btn onClick={() => openFile(api, mov.receipt_file!)}><FileText />Ver recibo</Btn>}{canWrite && !mov.cancelled && <Btn kind="danger" busy={busy} onClick={async () => { if (confirm("Anular este movimento? As faturas voltam a ficar em aberto.")) { const r = await run((a) => a.rpc("erp_cancel_payment", { p_id: mov.id }), "Movimento anulado."); if (r.ok) setMov(null); } }}>Anular</Btn>}</>}>
      <dl className="grid grid-cols-2 gap-4 text-sm">{[["Valor", eur(mov.amount)], ["Método", mov.method], ["Documentos", mov.documents ?? "Adiantamento"], ["Referência", mov.reference || "—"], ["Recibo", mov.receipt_number ?? "—"], ["Estado", mov.cancelled ? "Anulado" : "Válido"]].map(([k, v]) => <div key={k}><dt className="text-[#6f6c65]">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
      <Select label="Conta" disabled={!canWrite || mov.cancelled || busy} value={mov.account_id} empty="Por indicar" options={opts(acc.active)} onChange={async (v) => { const r = await setAccount(mov, v); if (r.ok) setMov({ ...mov, account_id: v || null }); }} /></Drawer>}
  </Page>;
}
const Amt = ({ p }: { p: Payment }) => <span className={p.cancelled ? "text-[#8b8880] line-through" : p.direction === "in" ? "text-[#22643d]" : ""}>{p.direction === "in" ? "+" : "−"}{eur(p.amount)}</span>;

function Pay({ dir, party: p0, doc, docs, onClose }: { dir: "in" | "out"; party: string; doc?: string; docs: Doc[]; onClose: () => void }) {
  const parties = useParties(), acc = useAccounts(), { run, busy } = useAction();
  const [party, setParty] = useState(p0), [sel, setSel] = useState<Record<string, number>>(() => { const d = docs.find((x) => x.id === doc); return d ? { [d.id]: d.open } : {}; });
  const [account, setAccount] = useState<string | null>(null), [date, setDate] = useState(today()), [method, setMethod] = useState("Transferência"), [reference, setRef] = useState(""), [extra, setExtra] = useState(0);
  const mine = docs.filter((d) => d.party_id === party), total = r2(Object.values(sel).reduce((a, b) => a + b, 0) + extra), chosen = account ?? acc.active[0]?.id ?? "", info = parties.all.find((x) => x.id === party);
  const save = async () => {
    if (!party) return toast.error(dir === "in" ? "Escolha o cliente." : "Escolha o fornecedor.");
    const allocations = Object.entries(sel).map(([id, amount]) => ({ id, amount }));
    if (!allocations.length && total <= 0) return toast.error("Escolha as faturas ou indique um valor.");
    const r = await run((a) => a.rpc("erp_register_payment", { p: { direction: dir, party_id: party, account_id: chosen || null, date, method, reference, allocations, amount: total } }), dir === "in" ? "Recebimento registado. Recibo pedido." : "Pagamento registado.");
    if (r.ok) onClose();
  };
  return <Drawer open onClose={onClose} title={dir === "in" ? "Registar recebimento" : "Registar pagamento"} footer={<><strong className="mr-auto self-center text-lg tabular-nums">{eur(total)}</strong><Btn kind="main" busy={busy} disabled={total < 0} onClick={save}>{dir === "in" ? "Registar e pedir recibo" : "Registar pagamento"}</Btn></>}>
    <PartyPick label={dir === "in" ? "Cliente" : "Fornecedor"} parties={parties.active.filter((x) => (dir === "in" ? x.is_customer : x.is_supplier))} value={party} onChange={(v) => { setParty(v); setSel({}); }} />
    {dir === "out" && info?.iban && <p className="text-sm text-[#5b5852]">IBAN na ficha: <span className="select-all font-medium text-foreground">{info.iban}</span></p>}
    {party && <Panel title="Documentos em aberto">{mine.length ? <ul className="divide-y divide-[#f0eee8] pb-1">{mine.map((d) => <li key={d.id} className="flex items-center gap-3 px-4 py-2.5"><label className="flex min-h-11 flex-1 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-[#b08a2e]" checked={d.id in sel} onChange={(e) => setSel((s) => { const n = { ...s }; if (e.target.checked) n[d.id] = d.open; else delete n[d.id]; return n; })} /><span><span className="block font-medium">{d.number}</span><span className="text-[#6f6c65]">vence {day(d.due)} · {eur(d.open)}</span></span></label>{d.id in sel && <NumInput aria-label={`Valor de ${d.number}`} className="w-32" value={sel[d.id]} onChange={(n) => setSel((s) => ({ ...s, [d.id]: r2(n) }))} />}</li>)}</ul> : <p className="px-4 pb-4 text-sm text-[#6f6c65]">Sem documentos em aberto.</p>}</Panel>}
    <div className="grid grid-cols-2 gap-3"><Text type="date" label="Data" value={date} onChange={setDate} /><Select label="Conta" value={chosen} onChange={setAccount} empty="Indicar depois" options={opts(acc.active)} /><Select label="Método" value={method} onChange={setMethod} options={["Transferência", "Multibanco", "MB WAY", "Cheque", "Numerário", "Débito direto"].map((x) => [x, x])} /><Text label="Referência" value={reference} onChange={setRef} /></div>
    <Num label="Adiantamento, sem fatura" value={extra} onChange={(v) => setExtra(Math.max(0, r2(v)))} />
    {dir === "out" && <p className="text-sm text-[#6f6c65]">Isto regista o pagamento. A transferência faz-se no banco.</p>}
  </Drawer>;
}
function Receipt({ p, onClose }: { p: Payment; onClose: () => void }) {
  const [n, setN] = useState(""), { run, busy } = useAction();
  return <Drawer open onClose={onClose} title={`Recibo para ${p.party_name}`} sub={`${eur(p.amount)} · ${p.documents ?? "Adiantamento"}`} footer={<Btn kind="main" busy={busy} disabled={!n.trim()} onClick={async () => { const r = await run((a) => a.rpc("erp_mark_receipt_issued", { p_id: p.id, p_number: n }), "Recibo registado."); if (r.ok) onClose(); }}>Registar recibo</Btn>}><p className="text-sm text-[#5b5852]">Emita o recibo no EBIZ e escreva aqui o número, ou reencaminhe o PDF para o e-mail de receção.</p><Text label="Número do recibo" placeholder="RE R26/5" value={n} onChange={setN} /></Drawer>;
}
function Accounts({ accounts }: { accounts: Account[] }) {
  const { canWrite } = useErp(), { run, busy } = useAction(), [edit, setEdit] = useState<Partial<Account> | null>(null);
  return <><Table<Account> rows={accounts} id={(a) => a.id} onOpen={canWrite ? setEdit : undefined} empty="Adicione a primeira conta bancária." card={(a) => ({ title: a.name, sub: a.iban, right: eur(a.balance) })} cols={[{ h: "Conta", c: (a) => <span className="font-medium">{a.name}</span> }, { h: "IBAN", c: (a) => a.iban || "—" }, { h: "Saldo inicial", right: true, c: (a) => eur(a.opening_balance) }, { h: "Saldo", right: true, c: (a) => <strong>{eur(a.balance)}</strong> }]} />
    {canWrite && <Btn className="mt-3" onClick={() => setEdit({ name: "", iban: "", opening_balance: 0, active: true })}><Plus />Nova conta</Btn>}
    {edit && <Drawer open onClose={() => setEdit(null)} title={edit.id ? edit.name! : "Nova conta"} footer={<Btn kind="main" busy={busy} disabled={!edit.name?.trim()} onClick={async () => { const row = { name: edit.name, iban: edit.iban, opening_balance: edit.opening_balance, active: edit.active }; const r = await run((a) => edit.id ? a.update("erp_accounts", ["id", edit.id], row) : a.insert("erp_accounts", row), "Conta guardada."); if (r.ok) setEdit(null); }}>Guardar</Btn>}><Text label="Nome" value={edit.name ?? ""} onChange={(name) => setEdit({ ...edit, name })} /><Text label="IBAN" value={edit.iban ?? ""} onChange={(iban) => setEdit({ ...edit, iban })} /><Num label="Saldo inicial" value={edit.opening_balance ?? 0} onChange={(opening_balance) => setEdit({ ...edit, opening_balance })} /><Select label="Estado" value={edit.active ? "1" : "0"} onChange={(v) => setEdit({ ...edit, active: v === "1" })} options={[["1", "Ativa"], ["0", "Inativa"]]} /></Drawer>}</>;
}

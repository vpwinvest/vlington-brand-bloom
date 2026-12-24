import { AlertTriangle, Check, FileText, Loader2, Mail, Plus, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { type ExtractedDoc, type Ingest, mergeQr, toIngest } from "../../../supabase/functions/_shared/erp/invoice.ts";
import type { Backend } from "../backend";
import { openFile, useAccounts, useAction, useCostCenters, useErp, useItems, useList, useParties, useSettings, useWarehouses } from "../hooks";
import { day, eur, r2, today } from "../lib/calc";
import type { Inbox, Line, Purchase } from "../types";
import { Area, Btn, Drawer, Lines, Num, Page, Panel, PartyPick, Pick, Select, Table, Tabs, Tag, Text, opts } from "../ui";

export const DOC_TYPES: [string, string][] = [["FT", "Fatura"], ["FR", "Fatura-recibo"], ["FS", "Fatura simplificada"], ["NC", "Nota de crédito"], ["ND", "Nota de débito"]];

/** Lê o documento (QR no dispositivo + IA no servidor) e lança-o no sítio certo. */
export async function intake(api: Backend, file: File, ownNif: string): Promise<string> {
  if (file.size > 20 * 1024 * 1024) throw new Error("O ficheiro excede 20 MB.");
  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Use PDF, JPG ou PNG.");
  const { readQr } = await import("../lib/scan");
  const qr = await readQr(file).catch(() => null);
  const path = await api.upload(file);
  let ai: ExtractedDoc | null = null, fail = "";
  try { ai = (await api.invoke<{ doc: ExtractedDoc }>("erp-extract", { path })).doc; } catch (e) { fail = e instanceof Error ? e.message : ""; }
  if (!ai && !qr) throw new Error(`Não encontrei o código QR da fatura. ${fail} Lance-a à mão em "Nova".`);
  const { doc, conflicts } = mergeQr(ai, qr);
  const out: Ingest = toIngest(doc, ownNif, { file_path: path, source: "upload", blocking: conflicts, warnings: ai ? [] : ["Lida só pelo código QR: confirme o nome do fornecedor e o vencimento."] });
  if ("reason" in out) throw new Error(out.reason);
  const r = await api.rpc<{ result: string; detail?: string }>(out.rpc, { p: out.payload });
  const where = { erp_ingest_purchase: "Compras", erp_ingest_sale: "Faturação", erp_ingest_receipt: "Tesouraria" }[out.rpc];
  if (r.result === "duplicado") return `${doc.number}: já estava em ${where}.`;
  if (["ambiguo", "sem_fatura", "excede"].includes(r.result)) throw new Error(`${doc.number}: não consegui associar o recibo a uma fatura ou recebimento. Registe-o em Tesouraria.`);
  return `${doc.number}: ${r.result === "rever" ? "lida, mas precisa de revisão" : `lançada em ${where}`}.`;
}
export function UploadButton({ label = "Carregar faturas" }: { label?: string }) {
  const ref = useRef<HTMLInputElement>(null), [n, setN] = useState(0), { run } = useAction(), nif = useSettings()?.company_nif ?? "";
  const go = async (files: File[]) => { for (let i = 0; i < files.length; i++) { setN(files.length - i); const r = await run((api) => intake(api, files[i], nif)); if (r.ok) toast.success(r.value); } setN(0); };
  return <><Btn kind="main" busy={n > 0} onClick={() => ref.current?.click()}>{!n && <Upload />}{n ? `A ler (${n})` : label}</Btn><input ref={ref} type="file" multiple hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void go(f); }} /></>;
}
export const payTag = (open: number, total: number, due: string) => open === 0 ? <Tag tone="green">Liquidada</Tag> : total > 0 && due < today() ? <Tag tone="red">Vencida</Tag> : open !== total ? <Tag tone="blue">Parcial</Tag> : <Tag tone="grey">Em aberto</Tag>;
const tag = (p: Purchase) => p.status === "anulada" ? <Tag tone="grey">Anulada</Tag> : p.status === "rever" ? <Tag tone="red">Rever</Tag> : p.status === "por_classificar" ? <Tag tone="amber">Sem centro</Tag> : payTag(p.open_amount, p.signed_total, p.due_date);

export default function Purchases() {
  const { canWrite, api } = useErp(), q = useList<Purchase>("erp_v_purchases", "issue_date", false), inbox = useList<Inbox>("erp_inbox", "received_at", false);
  const cc = useCostCenters(), cfg = useSettings(), { run, busy } = useAction();
  const [tab, setTab] = useState<"tratar" | "todas" | "email">("tratar"), [fcc, setFcc] = useState(""), [edit, setEdit] = useState<Purchase | "new" | null>(null);
  const rows = q.data ?? [], pend = rows.filter((p) => p.status === "rever" || p.status === "por_classificar");
  const all = rows.filter((p) => !fcc || p.cost_center_id === fcc);
  const poll = async () => { const r = await run((a) => a.invoke<{ processed: number }>("erp-mail-poll", {})); if (r.ok) toast.success(r.value.processed ? `${r.value.processed} documentos novos.` : "Sem documentos novos."); };
  return <Page title="Compras" actions={canWrite && <><Btn onClick={() => setEdit("new")}><Plus />Nova</Btn><UploadButton /></>}>
    <Tabs value={tab} onChange={setTab} items={[["tratar", "Por tratar", pend.length], ["todas", "Todas"], ["email", "E-mails recebidos"]]} />
    {tab === "tratar" && (q.isLoading ? <p className="p-8 text-center text-sm text-[#6f6c65]">A carregar</p> : q.error ? <p className="p-8 text-center text-sm text-red-700">Não foi possível carregar as faturas.</p> : pend.length ? <ul className="space-y-3">{pend.map((p) => <Pending key={p.id} p={p} centers={opts(cc.active)} onOpen={() => setEdit(p)} />)}</ul> : <Panel><div className="p-10 text-center"><Check className="mx-auto size-6 text-[#22643d]" /><p className="mt-2 font-medium">Está tudo classificado</p><p className="mt-1 text-sm text-[#6f6c65]">{cfg?.inbox_address ? `Reencaminhe faturas para ${cfg.inbox_address} e aparecem aqui.` : "Carregue um PDF ou configure o e-mail de receção nas Definições."}</p></div></Panel>)}
    {tab === "todas" && <Table rows={all} loading={q.isLoading} error={q.error} id={(p) => p.id} onOpen={setEdit} empty="Ainda não há faturas de compra." file="compras" search={(p) => `${p.supplier_name} ${p.supplier_nif} ${p.number} ${p.cost_center_name ?? ""} ${p.total}`}
      filters={<Pick aria-label="Centro de custo" className="w-auto" value={fcc} onChange={setFcc} empty="Todos os centros" options={opts(cc.all)} />}
      card={(p) => ({ title: p.supplier_name, sub: `${p.number} · ${day(p.issue_date)}${p.cost_center_name ? ` · ${p.cost_center_name}` : ""}`, right: eur(p.signed_total), tag: tag(p) })}
      cols={[{ h: "Data", c: (p) => day(p.issue_date), v: (p) => p.issue_date }, { h: "Fornecedor", c: (p) => <span className="font-medium">{p.supplier_name}</span>, v: (p) => p.supplier_name }, { h: "Documento", c: (p) => p.number, v: (p) => p.number }, { h: "Centro de custo", c: (p) => p.cost_center_name ?? "—", v: (p) => p.cost_center_name ?? "" }, { h: "Vencimento", c: (p) => day(p.due_date), v: (p) => p.due_date }, { h: "Sem IVA", right: true, c: (p) => eur(p.signed_net), v: (p) => p.signed_net }, { h: "Total", right: true, c: (p) => eur(p.signed_total), v: (p) => p.signed_total }, { h: "Estado", c: tag, v: (p) => p.status }]} />}
    {tab === "email" && <><div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-[#5b5852]"><span className="flex items-center gap-2"><Mail className="size-4" />{cfg?.inbox_address || "E-mail de receção por configurar"}</span>{canWrite && !api.demo && <Btn busy={busy} onClick={poll}>Verificar agora</Btn>}</div>
      <Table rows={inbox.data ?? []} loading={inbox.isLoading} error={inbox.error} id={(i) => i.id} empty="Ainda não chegaram e-mails." search={(i) => `${i.sender} ${i.subject} ${i.file_name}`}
        card={(i) => ({ title: i.subject || i.file_name, sub: i.detail || i.sender, tag: inboxTag(i.status) })}
        cols={[{ h: "Recebido", c: (i) => day(i.received_at) }, { h: "De", c: (i) => i.sender }, { h: "Assunto", c: (i) => i.subject }, { h: "Resultado", c: (i) => i.detail }, { h: "", c: (i) => inboxTag(i.status) }]} /></>}
    {edit && <Editor key={edit === "new" ? "new" : edit.id} p={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
  </Page>;
}
const inboxTag = (s: string) => <Tag tone={s === "processado" ? "green" : s === "erro" || s === "bloqueado" ? "red" : s === "a_processar" ? "amber" : "grey"}>{({ processado: "Lançado", erro: "Erro", bloqueado: "Bloqueado", a_processar: "Em fila", duplicado: "Repetido", ignorado: "Ignorado" } as Record<string, string>)[s] ?? s}</Tag>;

function Pending({ p, centers, onOpen }: { p: Purchase; centers: [string, string][]; onOpen: () => void }) {
  const { api, canWrite } = useErp(), { run, busy } = useAction(), sug = centers.find(([i]) => i === p.suggested_cost_center);
  const set = (id: string) => id && run((a) => a.rpc("erp_classify_purchase", { p_id: p.id, p_cost_center: id }), `${p.number} lançada.`);
  return <li className="rounded-lg border border-[#e6e3dc] bg-white p-4 md:px-5">
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <button onClick={onOpen} className="min-w-0 text-left focus:outline-none focus-visible:underline"><span className="block truncate font-medium">{p.supplier_name}</span><span className="text-sm text-[#6f6c65]">{p.number} · {day(p.issue_date)} · vence {day(p.due_date)}</span></button>
      <div className="flex items-center gap-3"><strong className="text-lg font-semibold tabular-nums">{eur(p.signed_total)}</strong>{p.file_path && <Btn kind="ghost" aria-label="Ver documento" onClick={() => openFile(api, p.file_path!)}><FileText /></Btn>}</div>
    </div>
    {p.warnings.length > 0 && <ul className={`mt-3 space-y-1 text-sm ${p.status === "rever" ? "text-[#a02c20]" : "text-[#7a5200]"}`}>{p.warnings.map((w) => <li key={w} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{w}</li>)}</ul>}
    {canWrite && <div className="mt-3 flex flex-wrap items-center gap-2">{p.status === "rever" ? <Btn onClick={onOpen}>Rever dados</Btn> : <>{sug && <Btn kind="main" busy={busy} onClick={() => set(sug[0])}><Check />{sug[1]}</Btn>}<Pick aria-label="Centro de custo" className="w-full sm:w-64" disabled={busy} value="" onChange={set} empty={sug ? "Outro centro de custo" : "Escolher centro de custo"} options={centers} />{busy && !sug && <Loader2 className="size-4 animate-spin" />}</>}</div>}
  </li>;
}

function Editor({ p, onClose }: { p: Purchase | null; onClose: () => void }) {
  const { api, canWrite } = useErp(), { run, busy } = useAction(), parties = useParties(), cc = useCostCenters(), items = useItems(), wh = useWarehouses(), acc = useAccounts();
  const old = useList<Line>("erp_purchase_lines", "position", true, ["purchase_id", p?.id ?? "00000000-0000-0000-0000-000000000000"]);
  const [f, setF] = useState({ supplier_id: p?.supplier_id ?? "", new_name: "", new_nif: "", doc_type: p?.doc_type ?? "FT", number: p?.number ?? "", atcud: p?.atcud ?? "", issue_date: p?.issue_date ?? today(), due_date: p?.due_date ?? "", net: p?.net ?? 0, vat: p?.vat ?? 0, withholding: p?.withholding ?? 0, reverse_charge: p?.reverse_charge ?? false, cost_center_id: p?.cost_center_id ?? "", warehouse_id: "", account_id: "", notes: p?.notes ?? "" });
  const [draft, setLines] = useState<Line[] | null>(null), lines = draft ?? old.data ?? [];
  const set = (x: Partial<typeof f>) => setF((s) => ({ ...s, ...x })), total = r2(f.net + f.vat - f.withholding);
  const paid = !!p && p.status !== "rever" && p.open_amount !== p.signed_total, ro = !canWrite || p?.status === "anulada" || paid;
  const isNew = f.supplier_id === "" && !p;
  const changeLines = (l: Line[]) => { setLines(l); if (l.some((x) => x.net)) { const by = l.reduce((t, x) => t + x.net, 0); set({ net: r2(by), vat: f.reverse_charge ? 0 : r2(l.reduce((t, x) => t + (x.net * x.vat_rate) / 100, 0)) }); } };
  const save = async () => {
    if (!f.supplier_id && !f.new_name.trim()) return toast.error("Escolha o fornecedor.");
    if (!f.number.trim()) return toast.error("Indique o número da fatura.");
    const { new_name, new_nif, ...rest } = f, nn = (v: string) => v || null;
    const r = await run((a) => a.rpc("erp_save_purchase", { p: { ...rest, id: p?.id ?? null, supplier_id: nn(f.supplier_id), supplier_name: new_name, supplier_nif: new_nif, total, due_date: nn(f.due_date), cost_center_id: nn(f.cost_center_id), warehouse_id: nn(f.warehouse_id), account_id: nn(f.account_id), lines } }), "Fatura guardada.");
    if (r.ok) onClose();
  };
  return <Drawer open onClose={onClose} title={p ? `${p.supplier_name}` : "Nova fatura de compra"} sub={p ? p.number : undefined} footer={<>{p?.file_path && <Btn className="mr-auto" onClick={() => openFile(api, p.file_path!)}><FileText />Ver documento</Btn>}{p && !ro && <Btn kind="danger" busy={busy} onClick={async () => { if (confirm(`Anular ${p.number}?`)) { const r = await run((a) => a.rpc("erp_cancel_purchase", { p_id: p.id }), "Fatura anulada."); if (r.ok) onClose(); } }}>Anular</Btn>}{!ro && <Btn kind="main" busy={busy || (!!p && old.isLoading)} onClick={save}>{p?.status === "rever" ? "Confirmar e lançar" : "Guardar"}</Btn>}</>}>
    {p?.warnings.length ? <ul className="space-y-1 rounded-md bg-[#faf0d9] p-3 text-sm text-[#7a5200]">{p.warnings.map((w) => <li key={w} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{w}</li>)}</ul> : null}
    {paid && <p className="rounded-md bg-[#efede8] p-3 text-sm">Esta fatura já tem pagamentos. Para a alterar, anule-os primeiro em Tesouraria.</p>}
    <fieldset disabled={ro} className="space-y-4">
      <PartyPick label="Fornecedor" parties={parties.active} value={f.supplier_id} onChange={(v) => set({ supplier_id: v })} />
      {isNew && <div className="grid grid-cols-2 gap-3"><Text label="Ou novo fornecedor" value={f.new_name} onChange={(v) => set({ new_name: v })} /><Text label="NIF" value={f.new_nif} onChange={(v) => set({ new_nif: v })} inputMode="numeric" /></div>}
      <div className="grid grid-cols-2 gap-3"><Select label="Tipo" value={f.doc_type} onChange={(v) => set({ doc_type: v })} options={DOC_TYPES} /><Text label="Número" value={f.number} onChange={(v) => set({ number: v })} /><Text type="date" label="Data" value={f.issue_date} onChange={(v) => set({ issue_date: v })} /><Text type="date" label="Vencimento" value={f.due_date} onChange={(v) => set({ due_date: v })} hint={p ? undefined : "Vazio usa o prazo do fornecedor"} /></div>
      <Select label="Centro de custo" value={f.cost_center_id} onChange={(v) => set({ cost_center_id: v })} empty="Por classificar" options={opts(cc.active)} />
      <div className="grid grid-cols-3 gap-3"><Num label="Sem IVA" value={f.net} onChange={(v) => set({ net: v })} /><Num label="IVA" value={f.vat} onChange={(v) => set({ vat: v })} /><Num label="Retenção" value={f.withholding} onChange={(v) => set({ withholding: v })} /></div>
      <div className="flex items-center justify-between"><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#b08a2e]" checked={f.reverse_charge} onChange={(e) => set({ reverse_charge: e.target.checked, ...(e.target.checked ? { vat: 0 } : {}) })} />IVA autoliquidação</label><strong className="text-lg tabular-nums">{eur(total)}</strong></div>
      {["FR", "FS"].includes(f.doc_type) && f.cost_center_id && <Select label="Pago pela conta" value={f.account_id} onChange={(v) => set({ account_id: v })} empty="Indicar depois" options={opts(acc.active)} />}
      <div><h3 className="mb-2 text-sm font-semibold">Linhas</h3><Lines lines={lines} items={items.active} price="cost_price" onChange={changeLines} /></div>
      {lines.some((l) => items.all.find((i) => i.id === l.item_id)?.kind === "produto") && <Select label="Dar entrada em stock no armazém" value={f.warehouse_id} onChange={(v) => set({ warehouse_id: v })} empty="Não dar entrada" options={opts(wh.active)} hint="Se já recebeu estes artigos por uma encomenda, deixe em branco." />}
      <Area label="Notas" value={f.notes} onChange={(v) => set({ notes: v })} />
    </fieldset>
  </Drawer>;
}

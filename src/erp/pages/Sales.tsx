import { Copy, FileText, FileUp, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { openFile, useAction, useCostCenters, useErp, useItems, useList, useParties, useSettings, useWarehouses } from "../hooks";
import { day, eur, qty, today } from "../lib/calc";
import type { Line, Sale } from "../types";
import { Area, Btn, Drawer, Lines, Page, Panel, PartyPick, Select, Table, Tabs, Tag, Text, Totals, emptyLine, lineTotals, opts } from "../ui";
import { DOC_TYPES, UploadButton, payTag } from "./Purchases";

const EXEMPT: [string, string][] = [["M31", "M31 · Autoliquidação, construção civil"], ["M07", "M07 · Isento, artigo 9.º do CIVA"], ["M10", "M10 · Regime de isenção, artigo 53.º"], ["M16", "M16 · Isento, artigo 14.º do RITI"], ["M99", "M99 · Não sujeito ou não tributado"]];
const tag = (s: Sale) => s.status === "rascunho" ? <Tag tone="grey">Rascunho</Tag> : s.status === "por_emitir" ? <Tag tone="amber">Por emitir</Tag> : s.status === "anulada" ? <Tag tone="grey">Anulada</Tag> : payTag(s.open_amount, s.signed_total, s.due_date);

export default function Sales() {
  const { canWrite } = useErp(), q = useList<Sale>("erp_v_sales", "issue_date", false), [tab, setTab] = useState<"emitir" | "todas">("todas"), [edit, setEdit] = useState<Sale | "new" | null>(null);
  const rows = q.data ?? [], pend = rows.filter((s) => s.status === "por_emitir" || s.status === "rascunho");
  return <Page title="Faturação" actions={canWrite && <><SaftButton /><UploadButton label="Carregar PDF do EBIZ" /><Btn kind="main" onClick={() => setEdit("new")}><Plus />Nova fatura</Btn></>}>
    <Tabs value={tab} onChange={setTab} items={[["todas", "Todas"], ["emitir", "Por emitir", pend.length]]} />
    <Table rows={tab === "todas" ? rows : pend} loading={q.isLoading} error={q.error} id={(s) => s.id} onOpen={setEdit} empty={tab === "todas" ? "Importe o SAF-T do EBIZ ou crie a primeira fatura." : "Nada por emitir."} file="faturacao" search={(s) => `${s.customer_name} ${s.customer_nif} ${s.number ?? ""} ${s.total}`}
      card={(s) => ({ title: s.customer_name, sub: `${s.number ?? "Sem número"} · ${day(s.issue_date)}`, right: eur(s.signed_total), tag: tag(s) })}
      cols={[{ h: "Data", c: (s) => day(s.issue_date), v: (s) => s.issue_date }, { h: "Cliente", c: (s) => <span className="font-medium">{s.customer_name}</span>, v: (s) => s.customer_name }, { h: "Documento", c: (s) => s.number ?? "—", v: (s) => s.number ?? "" }, { h: "Centro de custo", c: (s) => s.cost_center_name ?? "—", v: (s) => s.cost_center_name ?? "" }, { h: "Vencimento", c: (s) => day(s.due_date), v: (s) => s.due_date }, { h: "Sem IVA", right: true, c: (s) => eur(s.signed_net), v: (s) => s.signed_net }, { h: "Total", right: true, c: (s) => eur(s.signed_total), v: (s) => s.signed_total }, { h: "Estado", c: tag, v: (s) => s.status }]} />
    {edit && (edit !== "new" && ["emitida", "anulada"].includes(edit.status) ? <Issued s={edit} onClose={() => setEdit(null)} /> : <Editor s={edit === "new" ? null : edit} onClose={() => setEdit(null)} />)}
  </Page>;
}
function SaftButton() {
  const ref = useRef<HTMLInputElement>(null), { run, busy } = useAction(), nif = useSettings()?.company_nif;
  const go = async (file: File) => {
    const r = await run(async (api) => {
      const { decodeXml, parseSaft } = await import("../lib/saft"), x = parseSaft(decodeXml(await file.arrayBuffer()));
      if (!nif) throw new Error("Indique primeiro o NIF da empresa nas Definições.");
      if (x.nif !== nif) throw new Error(`Este SAF-T é de outro contribuinte (${x.nif}).`);
      let added = 0, known = 0; const fail: string[] = [];
      for (const [fn, list] of [["erp_ingest_sale", x.sales], ["erp_ingest_receipt", x.receipts]] as const) for (const p of list) {
        try { const o = await api.rpc<{ result: string }>(fn, { p }); if (o.result === "duplicado") known++; else if (["ambiguo", "sem_fatura", "excede"].includes(o.result)) fail.push(String(p.number)); else added++; } catch { fail.push(String(p.number)); }
      }
      return { added, known, fail };
    });
    if (r.ok) { toast.success(`SAF-T importado: ${r.value.added} novos, ${r.value.known} já existiam.`); if (r.value.fail.length) toast.warning(`Por associar à mão: ${r.value.fail.slice(0, 8).join(", ")}${r.value.fail.length > 8 ? ` e mais ${r.value.fail.length - 8}` : ""}`, { duration: 15000 }); }
  };
  return <><Btn busy={busy} onClick={() => ref.current?.click()}><FileUp />Importar SAF-T</Btn><input ref={ref} hidden type="file" accept=".xml,text/xml,application/xml" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void go(f); }} /></>;
}
function Issued({ s, onClose }: { s: Sale; onClose: () => void }) {
  const { api } = useErp(), l = useList<Line>("erp_sale_lines", "position", true, ["sale_id", s.id]);
  return <Drawer open onClose={onClose} title={s.number ?? ""} sub={s.customer_name} footer={s.file_path ? <Btn onClick={() => openFile(api, s.file_path!)}><FileText />Ver PDF</Btn> : undefined}>
    <dl className="grid grid-cols-2 gap-3 text-sm">{[["Data", day(s.issue_date)], ["Vencimento", day(s.due_date)], ["ATCUD", s.atcud || "—"], ["Em aberto", eur(s.open_amount)]].map(([k, v]) => <div key={k}><dt className="text-[#6f6c65]">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
    <Panel><ul className="divide-y divide-[#f0eee8] text-sm">{(l.data ?? []).map((x) => <li key={x.id} className="flex justify-between gap-4 px-4 py-3"><span>{x.description}<span className="block text-[#6f6c65]">{qty(x.qty)} × {eur(x.unit_price)}, IVA {x.vat_rate}%</span></span><span className="tabular-nums">{eur(x.net)}</span></li>)}</ul></Panel><Totals net={s.net} vat={s.vat} total={s.total} />
    <p className="text-sm text-[#6f6c65]">Documento fiscal emitido no EBIZ. Para o corrigir, emita lá uma nota de crédito.</p></Drawer>;
}
function Editor({ s, onClose }: { s: Sale | null; onClose: () => void }) {
  const { canWrite } = useErp(), { run, busy } = useAction(), parties = useParties(), items = useItems(), cc = useCostCenters(), wh = useWarehouses();
  const old = useList<Line>("erp_sale_lines", "position", true, ["sale_id", s?.id ?? "00000000-0000-0000-0000-000000000000"]);
  const [f, setF] = useState({ customer_id: s?.customer_id ?? "", doc_type: s?.doc_type ?? "FT", issue_date: s?.issue_date ?? today(), due_date: s?.due_date ?? "", cost_center_id: s?.cost_center_id ?? "", warehouse_id: s?.warehouse_id ?? "", vat_exemption: s?.vat_exemption ?? "", notes: s?.notes ?? "" });
  const [draft, setDraft] = useState<Line[] | null>(null), lines = draft ?? (s ? old.data ?? [] : [emptyLine()]), t = lineTotals(lines), [num, setNum] = useState(""), [atcud, setAtcud] = useState("");
  const set = (x: Partial<typeof f>) => setF((v) => ({ ...v, ...x })), customer = parties.all.find((p) => p.id === f.customer_id);
  const save = async (status: "rascunho" | "por_emitir") => {
    if (!f.customer_id) return toast.error("Escolha o cliente.");
    if (lines.some((l) => !l.description.trim() || l.qty <= 0)) return toast.error("Cada linha precisa de descrição e quantidade.");
    const nn = (v: string) => v || null;
    const r = await run((a) => a.rpc("erp_save_sale", { p: { ...f, id: s?.id ?? null, due_date: nn(f.due_date), cost_center_id: nn(f.cost_center_id), warehouse_id: nn(f.warehouse_id), status, lines } }), status === "rascunho" ? "Rascunho guardado." : "Pronta a emitir no EBIZ.");
    if (r.ok) onClose();
  };
  const copy = () => navigator.clipboard.writeText([`Cliente: ${customer?.name} · NIF ${customer?.nif}`, ...lines.map((l) => `${l.description} | ${qty(l.qty)} x ${l.unit_price.toFixed(2).replace(".", ",")} | IVA ${l.vat_rate}%`), f.vat_exemption && `Isenção: ${f.vat_exemption}`, `Total: ${eur(t.total)}`].filter(Boolean).join("\n")).then(() => toast.success("Dados copiados."), () => toast.error("Não foi possível copiar."));
  return <Drawer open onClose={onClose} title={s ? s.customer_name : "Nova fatura"} sub={s?.status === "por_emitir" ? "À espera de emissão no EBIZ" : undefined} footer={canWrite && <>{s && <Btn kind="danger" className="mr-auto" busy={busy} onClick={async () => { if (confirm("Eliminar este pedido de fatura?")) { const r = await run((a) => a.rpc("erp_cancel_sale", { p_id: s.id }), "Anulada."); if (r.ok) onClose(); } }}>Anular</Btn>}<Btn busy={busy || (!!s && old.isLoading)} onClick={() => save("rascunho")}>Guardar rascunho</Btn><Btn kind="main" busy={busy || (!!s && old.isLoading)} onClick={() => save("por_emitir")}>Pronta a emitir</Btn></>}>
    {s?.status === "por_emitir" && canWrite && <section className="rounded-md border border-[#e7d9b0] bg-[#fdf8ea] p-4"><h3 className="font-semibold">Emitir no EBIZ</h3><p className="mt-1 text-sm text-[#5b5852]">Emita lá a fatura e reencaminhe o PDF para o e-mail de receção: o número entra sozinho. Também pode registá-lo aqui.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2"><Text label="Número do EBIZ" placeholder="FT F26/21" value={num} onChange={setNum} className="min-w-[140px] flex-1" /><Text label="ATCUD" value={atcud} onChange={setAtcud} className="min-w-[140px] flex-1" /><Btn kind="main" busy={busy} disabled={!num.trim()} onClick={async () => { const r = await run((a) => a.rpc("erp_mark_sale_issued", { p_id: s.id, p_number: num, p_atcud: atcud }), "Fatura emitida."); if (r.ok) onClose(); }}>Registar</Btn><Btn onClick={copy}><Copy />Copiar dados</Btn></div></section>}
    <fieldset disabled={!canWrite} className="space-y-4">
      <PartyPick label="Cliente" parties={parties.active} value={f.customer_id} onChange={(v) => set({ customer_id: v })} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3"><Select label="Tipo" value={f.doc_type} onChange={(v) => set({ doc_type: v })} options={DOC_TYPES} /><Text type="date" label="Data" value={f.issue_date} onChange={(v) => set({ issue_date: v })} /><Text type="date" label="Vencimento" value={f.due_date} onChange={(v) => set({ due_date: v })} /></div>
      <Select label="Centro de custo" value={f.cost_center_id} onChange={(v) => set({ cost_center_id: v })} empty="Nenhum" options={opts(cc.active)} />
      <Lines lines={lines} items={items.active} price="sale_price" onChange={setDraft} />
      {lines.some((l) => l.vat_rate === 0) && <Select label="Motivo de isenção de IVA" value={f.vat_exemption} onChange={(v) => set({ vat_exemption: v })} empty="Escolher" options={EXEMPT} hint="Confirme o código com a contabilidade." />}
      {lines.some((l) => items.all.find((i) => i.id === l.item_id)?.kind === "produto") && <Select label="Sai do armazém" value={f.warehouse_id} onChange={(v) => set({ warehouse_id: v })} empty="Não movimentar stock" options={opts(wh.active)} />}
      <Totals {...t} /><Area label="Notas" value={f.notes} onChange={(v) => set({ notes: v })} />
    </fieldset></Drawer>;
}

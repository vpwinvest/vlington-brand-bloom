import { Download, PackageCheck, Plus, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { orderPdf } from "../../../supabase/functions/_shared/erp/order-pdf.ts";
import { useAction, useCostCenters, useErp, useItems, useList, useParties, useSettings, useWarehouses } from "../hooks";
import { day, eur, qty, today } from "../lib/calc";
import type { Line, Order } from "../types";
import { Area, Btn, Drawer, Lines, NumInput, Page, Panel, PartyPick, Select, Table, Tag, Text, Totals, emptyLine, lineTotals, opts } from "../ui";

const tag = (o: Order) => ({ rascunho: <Tag tone="grey">Rascunho</Tag>, enviada: <Tag tone="blue">Enviada</Tag>, parcial: <Tag tone="amber">Receção parcial</Tag>, recebida: <Tag tone="green">Recebida</Tag>, cancelada: <Tag tone="grey">Cancelada</Tag> })[o.status];
export default function Orders() {
  const { canWrite } = useErp(), q = useList<Order>("erp_v_orders", "created_at", false), [open, setOpen] = useState<string | null>(null), cur = (q.data ?? []).find((o) => o.id === open);
  return <Page title="Encomendas" actions={canWrite && <Btn kind="main" onClick={() => setOpen("new")}><Plus />Nova encomenda</Btn>}>
    <Table rows={q.data ?? []} loading={q.isLoading} error={q.error} id={(o) => o.id} onOpen={(o) => setOpen(o.id)} empty="Crie a primeira nota de encomenda." file="encomendas" search={(o) => `${o.number} ${o.supplier_name} ${o.cost_center_name ?? ""}`} card={(o) => ({ title: o.supplier_name, sub: `${o.number} · ${day(o.date)}`, right: eur(o.total), tag: tag(o) })}
      cols={[{ h: "Número", c: (o) => o.number, v: (o) => o.number }, { h: "Data", c: (o) => day(o.date), v: (o) => o.date }, { h: "Fornecedor", c: (o) => <span className="font-medium">{o.supplier_name}</span>, v: (o) => o.supplier_name }, { h: "Centro de custo", c: (o) => o.cost_center_name ?? "—", v: (o) => o.cost_center_name ?? "" }, { h: "Entrega", c: (o) => day(o.expected_date), v: (o) => o.expected_date ?? "" }, { h: "Total", right: true, c: (o) => eur(o.total), v: (o) => o.total }, { h: "Estado", c: tag, v: (o) => o.status }]} />
    {open === "new" ? <Editor o={null} onSaved={setOpen} onClose={() => setOpen(null)} /> : cur && (cur.status === "rascunho" && canWrite ? <Editor key={cur.id} o={cur} onSaved={setOpen} onClose={() => setOpen(null)} /> : <Detail o={cur} onClose={() => setOpen(null)} />)}
  </Page>;
}
function usePdf() {
  const items = useItems(), parties = useParties(), cfg = useSettings();
  return async (o: Order, lines: Line[]) => {
    const s = parties.all.find((p) => p.id === o.supplier_id), lib = await import("pdf-lib");
    const bytes = await orderPdf(lib, { company: { name: cfg?.company_name ?? "", nif: cfg?.company_nif ?? "", address: cfg?.company_address ?? "", email: cfg?.company_email ?? "" }, supplier: { name: o.supplier_name, nif: s?.nif ?? "", address: s?.address ?? "" }, number: o.number, date: o.date, expected_date: o.expected_date, delivery_address: o.delivery_address, notes: o.notes, cost_center: o.cost_center_name ?? "", lines: lines.map((l) => ({ ...l, unit: items.all.find((i) => i.id === l.item_id)?.unit ?? "un" })), net: o.net, vat: o.vat, total: o.total });
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" })); a.download = `${o.number.replace(/\W+/g, "-")}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
}
function useSend() {
  const { run, busy } = useAction();
  return { busy, send: async (id: string, number: string, email: string) => { if (!email) { toast.error("O fornecedor não tem e-mail na ficha."); return false; } if (!confirm(`Enviar ${number} para ${email}?`)) return false; return (await run((a) => a.invoke("erp-send-order", { order_id: id, to: email }), `Encomenda enviada para ${email}.`)).ok; } };
}
function Editor({ o, onSaved, onClose }: { o: Order | null; onSaved: (id: string) => void; onClose: () => void }) {
  const { run, busy } = useAction(), parties = useParties(), items = useItems(), cc = useCostCenters(), sender = useSend(), old = useList<Line>("erp_order_lines", "position", true, ["order_id", o?.id ?? "00000000-0000-0000-0000-000000000000"]);
  const [f, setF] = useState({ supplier_id: o?.supplier_id ?? "", cost_center_id: o?.cost_center_id ?? "", date: o?.date ?? today(), expected_date: o?.expected_date ?? "", delivery_address: o?.delivery_address ?? "", notes: o?.notes ?? "" }), [draft, setDraft] = useState<Line[] | null>(null), lines = draft ?? (o ? old.data ?? [] : [emptyLine()]), set = (x: Partial<typeof f>) => setF((s) => ({ ...s, ...x })), wait = busy || sender.busy || (!!o && old.isLoading);
  const save = async (send: boolean) => {
    if (!f.supplier_id) return toast.error("Escolha o fornecedor."); if (lines.some((l) => !l.description.trim() || l.qty <= 0)) return toast.error("Cada linha precisa de descrição e quantidade.");
    const email = parties.all.find((p) => p.id === f.supplier_id)?.email ?? "";
    const r = await run((a) => a.rpc<string>("erp_save_order", { p: { ...f, id: o?.id ?? null, cost_center_id: f.cost_center_id || null, expected_date: f.expected_date || null, lines } }), send ? undefined : "Rascunho guardado.");
    if (!r.ok) return; setDraft(null); onSaved(r.value); if (send) await sender.send(r.value, o?.number ?? "a encomenda", email); else onClose();
  };
  return <Drawer open onClose={onClose} title={o?.number ?? "Nova encomenda"} footer={<>{o && <Btn kind="danger" className="mr-auto" busy={wait} onClick={async () => { if (confirm("Cancelar esta encomenda?")) { const r = await run((a) => a.rpc("erp_set_order_status", { p_id: o.id, p_status: "cancelada" }), "Encomenda cancelada."); if (r.ok) onClose(); } }}>Cancelar encomenda</Btn>}<Btn busy={wait} onClick={() => save(false)}>Guardar rascunho</Btn><Btn kind="main" busy={wait} onClick={() => save(true)}><Send />Enviar ao fornecedor</Btn></>}>
    <PartyPick label="Fornecedor" parties={parties.active.filter((p) => p.is_supplier)} value={f.supplier_id} onChange={(supplier_id) => set({ supplier_id })} />
    <div className="grid grid-cols-2 gap-3"><Select label="Centro de custo" value={f.cost_center_id} onChange={(cost_center_id) => set({ cost_center_id })} empty="Nenhum" options={opts(cc.active)} /><Text type="date" label="Entrega prevista" value={f.expected_date} onChange={(expected_date) => set({ expected_date })} /></div><Text label="Local de entrega" value={f.delivery_address} onChange={(delivery_address) => set({ delivery_address })} />
    <Lines lines={lines} items={items.active} price="cost_price" onChange={setDraft} /><Totals {...lineTotals(lines)} /><Area label="Observações para o fornecedor" value={f.notes} onChange={(notes) => set({ notes })} /></Drawer>;
}
function Detail({ o, onClose }: { o: Order; onClose: () => void }) {
  const { canWrite } = useErp(), { run, busy } = useAction(), sender = useSend(), pdf = usePdf(), wh = useWarehouses(), q = useList<Line>("erp_order_lines", "position", true, ["order_id", o.id]), lines = q.data ?? [], [rec, setRec] = useState<Record<string, number> | null>(null), [w, setW] = useState<string | null>(null), can = canWrite && ["enviada", "parcial"].includes(o.status);
  const receive = async () => { const r = await run((a) => a.rpc("erp_receive_order", { p_id: o.id, p_warehouse: (w ?? wh.active[0]?.id) || null, p_lines: Object.entries(rec!).map(([line_id, n]) => ({ line_id, qty: n })) }), "Receção registada."); if (r.ok) setRec(null); };
  return <Drawer open onClose={onClose} title={o.number} sub={o.supplier_name} footer={<><Btn className="mr-auto" disabled={q.isLoading} onClick={() => pdf(o, lines).catch(() => toast.error("Não foi possível criar o PDF."))}><Download />PDF</Btn>{can && !rec && <Btn busy={sender.busy} onClick={() => sender.send(o.id, o.number, o.supplier_email)}><Send />Reenviar</Btn>}{can && (rec ? <Btn kind="main" busy={busy} onClick={receive}>Confirmar receção</Btn> : <Btn kind="main" onClick={() => setRec(Object.fromEntries(lines.map((l) => [l.id!, l.qty - (l.received ?? 0)])))}><PackageCheck />Receber material</Btn>)}</>}>
    <div className="flex flex-wrap items-center gap-3 text-sm">{tag(o)}{o.sent_at && <span className="text-[#6f6c65]">Enviada a {day(o.sent_at)}{o.sent_to ? ` para ${o.sent_to}` : ""}</span>}</div>
    {rec && <Select label="Armazém de entrada" value={w ?? wh.active[0]?.id ?? ""} onChange={setW} options={opts(wh.active)} />}
    <Panel><ul className="divide-y divide-[#f0eee8] text-sm">{lines.map((l) => <li key={l.id} className="flex items-center justify-between gap-4 px-4 py-3"><span>{l.description}<span className="block text-[#6f6c65]">{qty(l.qty)} × {eur(l.unit_price)} · recebido {qty(l.received ?? 0)}</span></span>{rec ? <NumInput aria-label={`Recebido de ${l.description}`} className="w-28" value={rec[l.id!] ?? 0} onChange={(n) => setRec({ ...rec, [l.id!]: n })} /> : <span className="tabular-nums">{eur(l.net)}</span>}</li>)}</ul></Panel><Totals net={o.net} vat={o.vat} total={o.total} />{o.notes && <p className="text-sm">{o.notes}</p>}</Drawer>;
}

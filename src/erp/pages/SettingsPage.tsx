import { Copy, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAction, useCostCenters, useErp, useList, useSettings, useWarehouses } from "../hooks";
import { day, eur } from "../lib/calc";
import type { CostCenter, Invite, Member, Role, Settings, Warehouse } from "../types";
import { Btn, Drawer, Num, Page, Panel, Pick, Select, Text } from "../ui";

const ROLES: [Role, string][] = [["admin", "Administrador"], ["gestor", "Gestor, pode lançar"], ["leitura", "Só consulta"]];
export default function SettingsPage() {
  const { canWrite, isAdmin } = useErp(), cc = useCostCenters(), wh = useWarehouses();
  return <Page title="Definições"><div className="grid items-start gap-5 lg:grid-cols-2">
    <Masters title="Centros de custo" table="erp_cost_centers" rows={cc.all} canWrite={canWrite} budget /><Masters title="Armazéns" table="erp_warehouses" rows={wh.all} canWrite={canWrite} />
    {isAdmin && <><Company /><Users /></>}</div></Page>;
}
function Masters({ title, table, rows, canWrite, budget }: { title: string; table: string; rows: (CostCenter | Warehouse)[]; canWrite: boolean; budget?: boolean }) {
  type R = { id?: string; name: string; budget?: number | null; active: boolean };
  const [e, setE] = useState<R | null>(null), { run, busy } = useAction();
  return <Panel title={title} aside={canWrite && <Btn onClick={() => setE({ name: "", budget: null, active: true })}><Plus />Adicionar</Btn>}><ul className="p-2 pb-3">{rows.length ? rows.map((r) => <li key={r.id}><button disabled={!canWrite} onClick={() => setE(r)} className="flex min-h-11 w-full items-center justify-between rounded-md px-2 text-left text-sm enabled:hover:bg-[#faf8f3] md:px-3"><span className={r.active ? "" : "text-[#8b8880] line-through"}>{r.name}</span>{"budget" in r && r.budget ? <span className="tabular-nums text-[#6f6c65]">{eur(r.budget)}</span> : null}</button></li>) : <li className="px-3 py-4 text-sm text-[#6f6c65]">Nada criado.</li>}</ul>
    {e && <Drawer open onClose={() => setE(null)} title={e.id ? e.name : title} footer={<Btn kind="main" busy={busy} disabled={!e.name.trim()} onClick={async () => { const row = { name: e.name.trim(), active: e.active, ...(budget ? { budget: e.budget || null } : {}) }; const r = await run((a) => e.id ? a.update(table, ["id", e.id], row) : a.insert(table, row), "Guardado."); if (r.ok) setE(null); }}>Guardar</Btn>}><Text label="Nome" value={e.name} onChange={(name) => setE({ ...e, name })} />{budget && <Num label="Orçamento sem IVA" value={e.budget ?? 0} onChange={(v) => setE({ ...e, budget: v })} hint="Opcional. Zero significa sem orçamento." />}<Select label="Estado" value={e.active ? "1" : "0"} onChange={(v) => setE({ ...e, active: v === "1" })} options={[["1", "Ativo"], ["0", "Inativo"]]} /></Drawer>}</Panel>;
}
function Company() {
  const cur = useSettings(), [f, setF] = useState<Settings | null>(null), [senders, setSenders] = useState(""), { run, busy } = useAction();
  useEffect(() => { if (cur && !f) { setF(cur); setSenders(cur.allowed_senders.join(", ")); } }, [cur, f]);
  if (!f) return null; const set = (x: Partial<Settings>) => setF({ ...f, ...x });
  return <Panel title="Empresa e e-mail de receção"><div className="grid gap-3 p-4 md:p-5"><Text label="Nome" value={f.company_name} onChange={(v) => set({ company_name: v })} /><div className="grid grid-cols-2 gap-3"><Text label="NIF" value={f.company_nif} onChange={(v) => set({ company_nif: v.replace(/\D/g, "") })} hint="Distingue compras de vendas" /><Text label="E-mail" value={f.company_email} onChange={(v) => set({ company_email: v })} /></div><Text label="Morada" value={f.company_address} onChange={(v) => set({ company_address: v })} /><Text label="E-mail que recebe as faturas" value={f.inbox_address} onChange={(v) => set({ inbox_address: v })} /><Text label="Quem pode reencaminhar" value={senders} onChange={setSenders} hint="Endereços separados por vírgula. E-mails de outros remetentes ficam bloqueados." /><Btn kind="main" className="justify-self-end" busy={busy} onClick={() => { const { company_name, company_nif, company_address, company_email, inbox_address } = f; return run((a) => a.update("erp_settings", ["id", 1], { company_name, company_nif, company_address, company_email, inbox_address: inbox_address.trim().toLowerCase(), allowed_senders: senders.split(/[,;\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean) }), "Definições guardadas."); }}>Guardar</Btn></div></Panel>;
}
function Users() {
  const { session } = useErp(), m = useList<Member>("erp_members", "email"), inv = useList<Invite>("erp_invites", "created_at", false), [email, setEmail] = useState(""), [role, setRole] = useState<Role>("gestor"), { run, busy } = useAction();
  const open = (inv.data ?? []).filter((i) => !i.used_at && Date.parse(i.expires_at) > Date.now());
  return <Panel title="Utilizadores"><ul className="divide-y divide-[#f0eee8] px-4 md:px-5">{(m.data ?? []).map((u) => <li key={u.user_id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span className={u.active ? "" : "text-[#8b8880] line-through"}>{u.email}</span><span className="flex gap-2"><Pick aria-label={`Perfil de ${u.email}`} className="w-auto" disabled={u.user_id === session.userId || busy} value={u.role} options={ROLES} onChange={(r) => run((a) => a.update("erp_members", ["user_id", u.user_id], { role: r }), "Perfil alterado.")} />{u.user_id !== session.userId && <Btn busy={busy} onClick={() => run((a) => a.update("erp_members", ["user_id", u.user_id], { active: !u.active }))}>{u.active ? "Suspender" : "Reativar"}</Btn>}</span></li>)}
    {open.map((i) => <li key={i.id} className="flex items-center justify-between gap-2 py-3 text-sm"><span>{i.email}<span className="block text-[#6f6c65]">Convite válido até {day(i.expires_at)}</span></span><Btn onClick={() => navigator.clipboard.writeText(`Abra ${location.origin}/area, escolha "Tenho um convite", registe-se com ${i.email} e use o código ${i.code}`).then(() => toast.success("Convite copiado."), () => toast.error("Não foi possível copiar."))}><Copy />Copiar convite</Btn></li>)}</ul>
    <div className="flex flex-wrap items-end gap-2 border-t border-[#f0eee8] p-4 md:px-5"><Text className="min-w-[180px] flex-1" type="email" label="Convidar por e-mail" value={email} onChange={setEmail} /><Pick aria-label="Perfil do convite" className="w-auto" value={role} onChange={(v) => setRole(v as Role)} options={ROLES} /><Btn busy={busy} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} onClick={async () => { const r = await run((a) => a.insert("erp_invites", { email: email.trim().toLowerCase(), role }), "Convite criado. Copie-o e envie-o."); if (r.ok) setEmail(""); }}>Convidar</Btn></div></Panel>;
}

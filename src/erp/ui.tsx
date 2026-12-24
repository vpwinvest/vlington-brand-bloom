import { Loader2, Plus, Search, Trash2, X, Download } from "lucide-react";
import { type ReactNode, useId, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { eur, parseNum, r2 } from "./lib/calc";
import type { Item, Line, Party } from "./types";

const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236f6c65' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;
const field = "h-11 md:h-10 w-full rounded-md border border-[#d9d6cf] bg-white px-3 text-base md:text-sm text-foreground placeholder:text-[#8b8880] focus:outline-none focus:ring-2 focus:ring-gold/50 focus:border-gold disabled:bg-muted disabled:text-secondary";

export function Btn({ kind = "plain", busy, className, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "main" | "plain" | "ghost" | "danger"; busy?: boolean }) {
  return <button type="button" {...p} disabled={p.disabled || busy} className={cn("inline-flex h-11 md:h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 md:px-3.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1 disabled:opacity-50 [&_svg]:size-4",
    kind === "main" && "bg-dark-deep text-white hover:bg-dark", kind === "plain" && "border border-[#d9d6cf] bg-white hover:bg-[#f6f4ef]", kind === "ghost" && "px-2 hover:bg-black/5", kind === "danger" && "border border-red-200 bg-white text-red-700 hover:bg-red-50", className)}>
    {busy && <Loader2 className="animate-spin" />}{children}</button>;
}
export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return <div className="mx-auto max-w-[1240px] px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-8">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{title}</h1><div className="flex flex-wrap gap-2">{actions}</div></header>{children}</div>;
}
export const Panel = ({ title, aside, children, className }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) =>
  <section className={cn("rounded-lg border border-[#e6e3dc] bg-white", className)}>{title && <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-4 pt-3 md:px-5"><h2 className="text-[15px] font-semibold">{title}</h2>{aside}</div>}{children}</section>;

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className={className}><label htmlFor={id} className="mb-1 block text-[13px] font-medium text-[#5b5852]">{label}</label>{children(id)}{hint && <p className="mt-1 text-xs text-[#6f6c65]">{hint}</p>}</div>;
}
export const Text = ({ label, hint, value, onChange, className, ...p }: { label: string; hint?: string; value: string; onChange: (v: string) => void; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) =>
  <Field label={label} hint={hint} className={className}>{(id) => <input id={id} className={field} value={value} onChange={(e) => onChange(e.target.value)} {...p} />}</Field>;
export const Area = ({ label, value, onChange, className }: { label: string; value: string; onChange: (v: string) => void; className?: string }) =>
  <Field label={label} className={className}>{(id) => <textarea id={id} rows={2} className={cn(field, "h-auto md:h-auto py-2")} value={value} onChange={(e) => onChange(e.target.value)} />}</Field>;
/** Número com vírgula decimal; guarda o texto enquanto se escreve. */
export function NumInput({ value, onChange, className, ...p }: { value: number; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  const [raw, setRaw] = useState<string | null>(null);
  return <input inputMode="decimal" className={cn(field, "text-right tabular-nums", className)} value={raw ?? String(value ?? 0).replace(".", ",")} onFocus={(e) => { setRaw(String(value ?? 0).replace(".", ",")); requestAnimationFrame(() => e.target.select()); }}
    onChange={(e) => { setRaw(e.target.value); const n = parseNum(e.target.value); if (Number.isFinite(n)) onChange(n); }} onBlur={() => setRaw(null)} {...p} />;
}
export const Num = ({ label, className, hint, ...p }: { label: string; className?: string; hint?: string } & React.ComponentProps<typeof NumInput>) => <Field label={label} hint={hint} className={className}>{(id) => <NumInput id={id} {...p} />}</Field>;
export const Pick = ({ value, onChange, options, empty, className, ...p }: { value: string | null; onChange: (v: string) => void; options: [string, string][]; empty?: string; className?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value">) =>
  <select style={{ backgroundImage: CHEVRON }} className={cn(field, "appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9", className)} value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...p}>{empty !== undefined && <option value="">{empty}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
export const Select = ({ label, className, hint, ...p }: { label: string; hint?: string } & React.ComponentProps<typeof Pick>) => <Field label={label} hint={hint} className={className}>{(id) => <Pick id={id} {...p} />}</Field>;
export const opts = (x: { id: string; name: string }[]): [string, string][] => x.map((i) => [i.id, i.name]);

const tones = { green: "bg-[#e7f1ea] text-[#22643d]", amber: "bg-[#faf0d9] text-[#7a5200]", red: "bg-[#fbe9e7] text-[#a02c20]", grey: "bg-[#efede8] text-[#5b5852]", blue: "bg-[#e6edf5] text-[#2f5580]" };
export const Tag = ({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) => <span className={cn("inline-flex items-center whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: NoInfer<T>) => void; items: [NoInfer<T>, string, number?][] }) {
  return <div role="tablist" className="mb-4 flex gap-5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-[#e0ddd5]">{items.map(([k, l, n]) => <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={cn("flex h-11 items-center gap-2 whitespace-nowrap border-b-2 text-sm font-medium focus:outline-none focus-visible:text-gold", value === k ? "border-gold text-foreground" : "border-transparent text-[#6f6c65] hover:text-foreground")}>{l}{!!n && <span className="rounded bg-[#ece8de] px-1.5 text-xs tabular-nums">{n}</span>}</button>)}</div>;
}
export function Drawer({ open, onClose, title, sub, children, footer }: { open: boolean; onClose: () => void; title: string; sub?: string; children: ReactNode; footer?: ReactNode }) {
  return <Sheet open={open} onOpenChange={(o) => !o && onClose()}><SheetContent className="flex w-full flex-col gap-0 border-l-0 bg-[#fbfaf7] p-0 sm:max-w-2xl [&>button]:hidden" onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
    <div className="flex items-start justify-between gap-3 border-b border-[#e6e3dc] px-4 py-3 md:px-6 md:py-4"><div><SheetTitle className="text-lg font-semibold">{title}</SheetTitle><SheetDescription className={cn("text-sm text-[#6f6c65]", !sub && "sr-only")}>{sub ?? title}</SheetDescription></div><Btn kind="ghost" aria-label="Fechar" onClick={onClose}><X /></Btn></div>
    <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 md:px-6">{children}</div>
    {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-[#e6e3dc] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">{footer}</div>}
  </SheetContent></Sheet>;
}

export interface Col<T> { h: string; c: (r: T) => ReactNode; v?: (r: T) => string | number; right?: boolean }
export function Table<T>({ rows, cols, id, onOpen, card, empty, loading, error, search, filters, file }: {
  rows: T[]; cols: Col<T>[]; id: (r: T) => string; onOpen?: (r: NoInfer<T>) => void; card: (r: T) => { title: ReactNode; sub?: ReactNode; right?: ReactNode; tag?: ReactNode };
  empty: string; loading?: boolean; error?: unknown; search?: (r: T) => string; filters?: ReactNode; file?: string;
}) {
  const [q, setQ] = useState(""), [n, setN] = useState(100);
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const list = useMemo(() => { const t = norm(q).split(/\s+/).filter(Boolean); return t.length && search ? rows.filter((r) => { const h = norm(search(r)); return t.every((x) => h.includes(x)); }) : rows; }, [rows, q, search]);
  const csv = () => {
    const c = cols.filter((x) => x.v);
    const cell = (v: string | number) => typeof v === "number" ? String(v).replace(".", ",") : `"${(/^[=+\-@\t]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
    const body = [c.map((x) => cell(x.h)), ...list.map((r) => c.map((x) => cell(x.v!(r))))].map((x) => x.join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + body], { type: "text/csv" })); a.download = `${file}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  return <div>
    {(search || filters || file) && <div className="mb-3 flex flex-wrap gap-2">
      {search && <div className="relative min-w-[200px] flex-1 md:max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8b8880]" /><input aria-label="Procurar" placeholder="Procurar" value={q} onChange={(e) => setQ(e.target.value)} className={cn(field, "pl-9")} /></div>}
      {filters}{file && <Btn className="ml-auto hidden md:inline-flex" onClick={csv}><Download />Exportar</Btn>}</div>}
    <Panel className="overflow-hidden">
      {error ? <p className="p-8 text-center text-sm text-red-700">{error instanceof Error ? error.message : "Erro ao carregar."}</p> : loading ? <p className="flex items-center justify-center gap-2 p-10 text-sm text-[#6f6c65]"><Loader2 className="size-4 animate-spin" />A carregar</p> : !list.length ? <p className="p-10 text-center text-sm text-[#6f6c65]">{q ? "Nada encontrado." : empty}</p> : <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full text-sm"><thead><tr className="border-b border-[#e6e3dc] text-left text-[13px] text-[#6f6c65]">{cols.map((c, i) => <th key={i} className={cn("whitespace-nowrap px-4 py-2.5 font-medium", c.right && "text-right")}>{c.h}</th>)}</tr></thead>
          <tbody>{list.slice(0, n).map((r) => <tr key={id(r)} tabIndex={onOpen ? 0 : undefined} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onOpen?.(r); }} onClick={() => onOpen?.(r)} className={cn("border-b border-[#f0eee8] last:border-0", onOpen && "cursor-pointer hover:bg-[#faf8f3] focus:outline-none focus-visible:bg-[#f6f1e4]")}>{cols.map((c, i) => <td key={i} className={cn("px-4 py-3", c.right && "whitespace-nowrap text-right tabular-nums")}>{c.c(r)}</td>)}</tr>)}</tbody></table></div>
        <ul className="divide-y divide-[#f0eee8] md:hidden">{list.slice(0, n).map((r) => { const m = card(r); const body = <><span className="min-w-0"><span className="block truncate text-[15px] font-medium">{m.title}</span>{m.sub && <span className="mt-0.5 block truncate text-[13px] text-[#6f6c65]">{m.sub}</span>}</span><span className="flex shrink-0 flex-col items-end gap-1 text-[15px] font-medium tabular-nums">{m.right}{m.tag}</span></>; const k = "flex w-full items-center justify-between gap-3 px-4 py-3 text-left"; return <li key={id(r)}>{onOpen ? <button className={cn(k, "active:bg-[#faf8f3]")} onClick={() => onOpen(r)}>{body}</button> : <div className={k}>{body}</div>}</li>; })}</ul>
        {list.length > n && <div className="border-t border-[#f0eee8] p-3 text-center"><Btn onClick={() => setN(n + 200)}>Mostrar mais ({list.length - n})</Btn></div>}</>}
    </Panel></div>;
}

export function PartyPick({ label, parties, value, onChange }: { label: string; parties: Party[]; value: string; onChange: (v: string) => void }) {
  return <Select label={label} value={value} onChange={onChange} empty="Escolher" options={parties.map((p) => [p.id, p.nif ? `${p.name} (${p.nif})` : p.name])} />;
}
export const emptyLine = (): Line => ({ item_id: null, description: "", qty: 1, unit_price: 0, vat_rate: 23, net: 0 });
export const lineTotals = (l: Line[]) => { const by = new Map<number, number>(); for (const x of l) by.set(x.vat_rate, (by.get(x.vat_rate) ?? 0) + r2(x.qty * x.unit_price)); let net = 0, vat = 0; by.forEach((n, r) => { net += n; vat += r2((n * r) / 100); }); return { net: r2(net), vat: r2(vat), total: r2(net + vat) }; };
export function Lines({ lines, onChange, items, price }: { lines: Line[]; onChange: (l: Line[]) => void; items: Item[]; price: "sale_price" | "cost_price" }) {
  const set = (i: number, p: Partial<Line>) => onChange(lines.map((l, k) => (k === i ? { ...l, ...p, net: r2((p.qty ?? l.qty) * (p.unit_price ?? l.unit_price)) } : l)));
  return <div className="space-y-3">{lines.map((l, i) => <div key={i} className="rounded-md border border-[#e6e3dc] bg-white p-3">
    <div className="flex gap-2"><Pick aria-label="Artigo ou serviço" className="flex-1" value={l.item_id} empty="Texto livre" options={items.map((x) => [x.id, `${x.sku} · ${x.name}`])} onChange={(v) => { const it = items.find((x) => x.id === v); set(i, it ? { item_id: it.id, description: it.name, unit_price: it[price], vat_rate: it.vat_rate } : { item_id: null }); }} />
      <Btn kind="ghost" aria-label="Remover linha" onClick={() => onChange(lines.filter((_, k) => k !== i))}><Trash2 /></Btn></div>
    <input aria-label="Descrição" placeholder="Descrição" className={cn(field, "mt-2")} value={l.description} onChange={(e) => set(i, { description: e.target.value })} />
    <div className="mt-2 grid grid-cols-3 gap-2"><Num label="Quantidade" value={l.qty} onChange={(v) => set(i, { qty: v })} /><Num label="Preço s/IVA" value={l.unit_price} onChange={(v) => set(i, { unit_price: v })} /><Select label="IVA" value={String(l.vat_rate)} onChange={(v) => set(i, { vat_rate: Number(v) })} options={[...new Set([23, 13, 6, 0, l.vat_rate])].map((r) => [String(r), `${r}%`])} /></div>
  </div>)}<Btn onClick={() => onChange([...lines, emptyLine()])}><Plus />Adicionar linha</Btn></div>;
}
export const Totals = ({ net, vat, total }: { net: number; vat: number; total: number }) => <dl className="ml-auto w-full max-w-[260px] space-y-1 text-sm tabular-nums">{[["Sem IVA", net], ["IVA", vat]].map(([k, v]) => <div key={k} className="flex justify-between text-[#6f6c65]"><dt>{k}</dt><dd>{eur(v as number)}</dd></div>)}<div className="flex justify-between border-t border-[#e0ddd5] pt-1 text-base font-semibold"><dt>Total</dt><dd>{eur(total)}</dd></div></dl>;

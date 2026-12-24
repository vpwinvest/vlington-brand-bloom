import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronRight } from "lucide-react";
import { useAccounts, useCostCenters, useList } from "../hooks";
import { countsPurchase, countsSale, eur, eur0, forecast, monthly, r2, summary, today } from "../lib/calc";
import type { Payment, Purchase, Sale, StockRow } from "../types";
import { Page, Panel } from "../ui";
import { cn } from "@/lib/utils";

const C = { vendas: "#b08a2e", compras: "#3a6ea5" };
export default function Dashboard() {
  const sales = useList<Sale>("erp_v_sales", "issue_date", false), buys = useList<Purchase>("erp_v_purchases", "issue_date", false);
  const pays = useList<Payment>("erp_v_payments", "date", false), stock = useList<StockRow>("erp_v_stock", "name");
  const ccs = useCostCenters(), accounts = useAccounts(), now = today();
  const S = useMemo(() => sales.data ?? [], [sales.data]), P = useMemo(() => buys.data ?? [], [buys.data]);
  const k = useMemo(() => summary(S, P, now), [S, P, now]), months = useMemo(() => monthly(S, P, now), [S, P, now]);
  const cash = r2(accounts.all.reduce((t, a) => t + a.balance, 0)), fc = forecast(cash, S, P, now);
  const low = useMemo(() => { const m = new Map<string, [number, number]>(); for (const r of stock.data ?? []) m.set(r.item_id, [(m.get(r.item_id)?.[0] ?? 0) + r.qty, r.min_stock]); return [...m.values()].filter(([q, min]) => min > 0 && q < min).length; }, [stock.data]);
  const n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`;
  const todo = [
    { c: P.filter((p) => p.status === "rever").length, t: (x: number) => n(x, "fatura para rever antes de lançar", "faturas para rever antes de lançar"), to: "compras", red: true },
    { c: P.filter((p) => p.status === "por_classificar").length, t: (x: number) => n(x, "fatura sem centro de custo", "faturas sem centro de custo"), to: "compras" },
    { c: S.filter((s) => s.status === "por_emitir").length, t: (x: number) => n(x, "fatura por emitir no EBIZ", "faturas por emitir no EBIZ"), to: "faturacao" },
    { c: (pays.data ?? []).filter((p) => p.receipt_status === "por_emitir" && !p.cancelled).length, t: (x: number) => n(x, "recibo por emitir no EBIZ", "recibos por emitir no EBIZ"), to: "tesouraria?ver=recibos" },
    { c: P.filter((p) => countsPurchase(p) && p.open_amount > 0 && p.due_date < now).length, t: (x: number) => n(x, "fatura de fornecedor vencida", "faturas de fornecedores vencidas"), to: "tesouraria?ver=pagar", red: true },
    { c: low, t: (x: number) => n(x, "artigo abaixo do stock mínimo", "artigos abaixo do stock mínimo"), to: "stock" },
  ].filter((x) => x.c);
  const centers = ccs.all.map((c) => ({ ...c, cost: r2(P.filter((p) => countsPurchase(p) && p.cost_center_id === c.id).reduce((t, p) => t + p.signed_net, 0)), rev: r2(S.filter((s) => countsSale(s) && s.cost_center_id === c.id).reduce((t, s) => t + s.signed_net, 0)) })).filter((c) => c.cost || c.rev).sort((a, b) => b.cost - a.cost);
  const failed = sales.error || buys.error || pays.error || accounts.all === undefined;
  if (failed) return <Page title="Painel"><p className="text-sm text-red-700">Não foi possível carregar os dados financeiros.</p></Page>;
  if (sales.isLoading || buys.isLoading || pays.isLoading) return <Page title="Painel"><p className="text-sm text-[#6f6c65]">A carregar</p></Page>;

  return <Page title="Painel">
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#e6e3dc] bg-[#e6e3dc] lg:grid-cols-4">
      {([["Tesouraria", cash, `${accounts.all.length} contas`, "tesouraria?ver=contas"], ["A receber", k.receivable, k.receivableOverdue > 0 ? `${eur0(k.receivableOverdue)} vencidos` : "Nada vencido", "tesouraria?ver=receber"], ["A pagar", k.payable, k.payableOverdue > 0 ? `${eur0(k.payableOverdue)} vencidos` : "Nada vencido", "tesouraria?ver=pagar"], [`Resultado ${now.slice(0, 4)}`, k.result, `${eur0(k.sales)} − ${eur0(k.purchases)}, sem IVA`, "faturacao"]] as const).map(([l, v, s, to]) =>
        <Link key={l} to={`/area/${to}`} className="bg-white p-4 hover:bg-[#faf8f3] md:p-5"><span className="text-[13px] font-medium text-[#6f6c65]">{l}</span><strong className={cn("mt-1 block text-xl font-semibold tabular-nums tracking-tight md:text-[26px]", v < 0 && "text-[#a02c20]")}>{eur0(v)}</strong><span className={cn("text-[13px] tabular-nums", s.includes("vencidos") ? "text-[#a02c20]" : "text-[#6f6c65]")}>{s}</span></Link>)}
    </div>
    <div className="mt-5 grid gap-5 lg:grid-cols-3">
      <Panel title="Por tratar" className="lg:order-2"><ul className="p-2 pb-3">{todo.length ? todo.map((t) => <li key={t.to + t.t(2)}><Link to={`/area/${t.to}`} className="flex min-h-11 items-center gap-3 rounded-md px-2 text-sm hover:bg-[#faf8f3] md:px-3"><span className={cn("size-2 shrink-0 rounded-full", t.red ? "bg-[#c0392b]" : "bg-gold")} /><span className="flex-1">{t.t(t.c)}</span><ChevronRight className="size-4 text-[#a5a29a]" /></Link></li>) : <li className="px-3 py-6 text-sm text-[#6f6c65]">Tudo em dia.</li>}</ul></Panel>
      <Panel title="Vendas e compras, últimos 12 meses" className="lg:order-1 lg:col-span-2" aside={<div className="flex gap-4 text-[13px] text-[#5b5852]">{(["vendas", "compras"] as const).map((x) => <span key={x} className="flex items-center gap-1.5 capitalize"><i className="size-2.5 rounded-sm" style={{ background: C[x] }} />{x}</span>)}</div>}>
        <div className="h-64 px-2 pb-3 pt-4 md:px-4"><ResponsiveContainer><BarChart data={months} barGap={2} margin={{ left: 0, right: 4, top: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#efede8" /><XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d9d6cf" }} tick={{ fontSize: 12, fill: "#6f6c65" }} /><YAxis width={48} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#6f6c65" }} tickFormatter={(v) => `${Math.round(v / 1000)} mil`} />
          <Tooltip cursor={{ fill: "#f6f4ef" }} content={({ active, payload }) => active && payload?.length ? <div className="rounded-md border border-[#e0ddd5] bg-white px-3 py-2 text-[13px] shadow-sm"><b className="capitalize">{payload[0].payload.label} {payload[0].payload.key.slice(0, 4)}</b><div className="tabular-nums">Vendas {eur(payload[0].payload.vendas)}</div><div className="tabular-nums">Compras {eur(payload[0].payload.compras)}</div></div> : null} />
          <Bar dataKey="vendas" fill={C.vendas} radius={[4, 4, 0, 0]} maxBarSize={16} isAnimationActive={false} /><Bar dataKey="compras" fill={C.compras} radius={[4, 4, 0, 0]} maxBarSize={16} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
        <details className="border-t border-[#f0eee8] px-5 py-2 text-[13px]"><summary className="cursor-pointer text-[#6f6c65]">Ver em tabela</summary><table className="mt-2 w-full tabular-nums"><tbody>{months.map((m) => <tr key={m.key}><td className="py-0.5">{m.key}</td><td className="text-right">{eur(m.vendas)}</td><td className="text-right">{eur(m.compras)}</td></tr>)}</tbody></table></details>
      </Panel>
      <Panel title="Centros de custo" className="lg:order-3 lg:col-span-2" aside={<span className="text-[13px] text-[#6f6c65]">Desde o início, sem IVA</span>}>
        <ul className="px-4 pb-4 pt-2 md:px-5">{centers.length ? centers.map((c) => { const max = c.budget || Math.max(...centers.map((x) => x.cost), 1), pc = Math.max(0, c.cost / max); return <li key={c.id} className="border-b border-[#f0eee8] py-3 last:border-0"><div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{c.name}</span><span className="tabular-nums">{eur0(c.cost)}{c.budget ? <span className="text-[#6f6c65]"> de {eur0(c.budget)}</span> : null}</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#efede8]"><div className="h-full rounded-full" style={{ width: `${Math.min(100, pc * 100)}%`, background: c.budget && c.cost > c.budget ? "#c0392b" : C.compras }} /></div>
          <div className="mt-1.5 flex justify-between text-[13px] text-[#6f6c65]"><span>{c.budget ? `${Math.round(pc * 100)}% do orçamento` : "Sem orçamento"}</span>{c.rev !== 0 && <span className="tabular-nums">Faturado {eur0(c.rev)}, margem {eur0(c.rev - c.cost)}</span>}</div></li>; }) : <li className="py-6 text-sm text-[#6f6c65]">Classifique a primeira fatura para ver os custos por obra.</li>}</ul>
      </Panel>
      <div className="space-y-5 lg:order-4"><Panel title="Previsão de saldo"><table className="mb-2 mt-1 w-full text-sm tabular-nums"><tbody>{fc.map((f) => <tr key={f.days} className="border-b border-[#f0eee8] last:border-0"><td className="px-4 py-2.5 md:px-5">{f.days} dias<span className="block text-xs text-[#6f6c65]">+{eur0(f.in)} −{eur0(f.out)}</span></td><td className={cn("px-4 text-right font-medium md:px-5", f.balance < 0 && "text-[#a02c20]")}>{eur0(f.balance)}</td></tr>)}</tbody></table></Panel>
        <Panel title="IVA do trimestre"><div className="px-4 pb-4 pt-1 md:px-5"><strong className="text-xl font-semibold tabular-nums">{eur0(Math.abs(k.vatQuarter))}</strong><p className="text-[13px] text-[#6f6c65]">{k.vatQuarter >= 0 ? "a entregar" : "a recuperar"}, estimativa. Assume que todo o IVA das compras é dedutível.</p></div></Panel></div>
    </div>
  </Page>;
}

import type { Purchase, Sale } from "../types";
export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const today = () => new Date().toLocaleDateString("sv-SE");
export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const eur = (n: number | null | undefined) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", useGrouping: "always" } as unknown as Intl.NumberFormatOptions).format(n ?? 0);
export const eur0 = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: "always" } as unknown as Intl.NumberFormatOptions).format(n);
export const qty = (n: number) => new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 3 }).format(n);
export const day = (s?: string | null) => (s ? s.slice(0, 10).split("-").reverse().join("/") : "—");
export const parseNum = (s: string) => { const t = s.trim().replace(/[\s€]/g, ""); return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t); };

export const countsSale = (s: Sale) => s.status === "emitida";
export const countsPurchase = (p: Purchase) => p.status === "lancada" || p.status === "por_classificar";
const sum = <T,>(a: T[], f: (x: T) => number) => r2(a.reduce((t, x) => t + Number(f(x)), 0));
const quarter = (d: string) => `${d.slice(0, 4)}-${Math.floor((Number(d.slice(5, 7)) - 1) / 3)}`;

export function summary(allSales: Sale[], allPurchases: Purchase[], now: string) {
  const s = allSales.filter(countsSale), p = allPurchases.filter(countsPurchase), y = now.slice(0, 4);
  const sales = sum(s.filter((x) => x.issue_date.startsWith(y)), (x) => x.signed_net), purchases = sum(p.filter((x) => x.issue_date.startsWith(y)), (x) => x.signed_net);
  const q = quarter(now);
  return {
    sales, purchases, result: r2(sales - purchases),
    receivable: sum(s, (x) => x.open_amount), receivableOverdue: sum(s.filter((x) => x.due_date < now), (x) => x.open_amount),
    payable: sum(p, (x) => x.open_amount), payableOverdue: sum(p.filter((x) => x.due_date < now), (x) => x.open_amount),
    vatQuarter: r2(sum(s.filter((x) => quarter(x.issue_date) === q), (x) => x.signed_vat) - sum(p.filter((x) => quarter(x.issue_date) === q), (x) => x.signed_vat)),
  };
}
export function monthly(allSales: Sale[], allPurchases: Purchase[], now: string) {
  const [y, m] = now.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 12 + i, 1)), k = d.toISOString().slice(0, 7);
    return { key: k, label: d.toLocaleDateString("pt-PT", { month: "short", timeZone: "UTC" }).replace(".", ""), vendas: sum(allSales.filter((x) => countsSale(x) && x.issue_date.startsWith(k)), (x) => x.signed_net), compras: sum(allPurchases.filter((x) => countsPurchase(x) && x.issue_date.startsWith(k)), (x) => x.signed_net) };
  });
}
/** Saldo previsto se tudo for pago no vencimento (o vencido conta já). */
export function forecast(cash: number, s: Sale[], p: Purchase[], now: string, days = [30, 60, 90]) {
  return days.map((d) => {
    const until = addDays(now, d);
    const inn = sum(s.filter((x) => countsSale(x) && x.due_date <= until), (x) => x.open_amount), out = sum(p.filter((x) => countsPurchase(x) && x.due_date <= until), (x) => x.open_amount);
    return { days: d, in: inn, out, balance: r2(cash + inn - out) };
  });
}

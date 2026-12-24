import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useState } from "react";
import { toast } from "sonner";
import type { Backend, Session } from "./backend";
import type { Account, CostCenter, Item, Party, Role, Settings, Warehouse } from "./types";

export const ErpContext = createContext<{ api: Backend; role: Role; session: Session } | null>(null);
export function useErp() { const c = useContext(ErpContext); if (!c) throw new Error("ERP"); return { ...c, canWrite: c.role !== "leitura", isAdmin: c.role === "admin" }; }

export function useList<T>(table: string, order?: string, asc?: boolean, eq?: [string, string]) {
  const { api, session } = useErp();
  return useQuery({ queryKey: ["erp", session.userId, table, order, asc, eq], queryFn: () => api.list<T>(table, order, asc, eq), refetchInterval: api.demo ? false : 60_000, staleTime: 15_000 });
}
/** Executa uma gravação, mostra o resultado e atualiza todos os ecrãs. */
export function useAction() {
  const qc = useQueryClient(); const { api } = useErp(); const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: (api: Backend) => Promise<T>, done?: string): Promise<{ ok: true; value: T } | { ok: false }> => {
    setBusy(true);
    try { const value = await fn(api); await qc.invalidateQueries({ queryKey: ["erp"] }); if (done) toast.success(done); return { ok: true, value }; }
    catch (e) { toast.error(e instanceof Error ? e.message : "Ocorreu um erro."); return { ok: false }; }
    finally { setBusy(false); }
  }, [api, qc]);
  return { run, busy };
}
const active = <T extends { active: boolean }>(x?: T[]) => (x ?? []).filter((i) => i.active);
export const useCostCenters = () => { const q = useList<CostCenter>("erp_cost_centers", "name"); return { all: q.data ?? [], active: active(q.data) }; };
export const useWarehouses = () => { const q = useList<Warehouse>("erp_warehouses", "name"); return { all: q.data ?? [], active: active(q.data) }; };
export const useAccounts = () => { const q = useList<Account>("erp_v_accounts", "name"); return { all: q.data ?? [], active: active(q.data) }; };
export const useItems = () => { const q = useList<Item>("erp_items", "name"); return { all: q.data ?? [], active: active(q.data) }; };
export const useParties = () => { const q = useList<Party>("erp_parties", "name"); return { all: q.data ?? [], active: active(q.data), loading: q.isLoading }; };
export const useSettings = () => useList<Settings>("erp_settings", "id").data?.[0];
export async function openFile(api: Backend, path: string) {
  // Abre já a janela: depois de um await o Safari bloqueia-a.
  const w = window.open("", "_blank");
  try { const url = await api.fileUrl(path); if (w) { w.opener = null; w.location.href = url; } else location.href = url; }
  catch (e) { w?.close(); toast.error(e instanceof Error ? e.message : "Não foi possível abrir o ficheiro."); }
}

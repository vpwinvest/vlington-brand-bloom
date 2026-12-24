import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Boxes, FileOutput, LayoutDashboard, Loader2, LogOut, type LucideIcon, Menu, ReceiptText, Settings, Truck, UserRound, Wallet, Building2 } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import logo from "@/assets/logo-navbar.png";
import { cn } from "@/lib/utils";
import { type Backend, getBackend } from "./backend";
import { ErpContext, useErp, useList } from "./hooks";
import type { Purchase } from "./types";
import { Btn, Text } from "./ui";
import Dashboard from "./pages/Dashboard";
import Purchases from "./pages/Purchases";
import Sales from "./pages/Sales";
import Treasury from "./pages/Treasury";
import Stock from "./pages/Stock";
import Parties from "./pages/Parties";
import Orders from "./pages/Orders";
import SettingsPage from "./pages/SettingsPage";

const NAV: [string, string, LucideIcon][] = [["", "Painel", LayoutDashboard], ["compras", "Compras", ReceiptText], ["faturacao", "Faturação", FileOutput], ["tesouraria", "Tesouraria", Wallet], ["encomendas", "Encomendas", Truck], ["stock", "Stock e serviços", Boxes], ["fornecedores", "Fornecedores", Building2], ["clientes", "Clientes", UserRound], ["definicoes", "Definições", Settings]];
const Loading = () => <div className="grid min-h-screen place-items-center bg-[#fbfaf7]"><Loader2 aria-label="A carregar" className="size-6 animate-spin text-gold" /></div>;

export default function ErpApp() {
  const [api, setApi] = useState<Backend | null>(null), [fail, setFail] = useState(false), qc = useQueryClient(), loc = useLocation();
  useEffect(() => { getBackend().then(setApi, () => setFail(true)); }, []);
  useEffect(() => api?.onAuth(() => { void qc.invalidateQueries({ queryKey: ["erp-auth"] }); }), [api, qc]);
  const auth = useQuery({ queryKey: ["erp-auth"], enabled: !!api, retry: 1, queryFn: async () => { const session = await api!.session(); return { session, role: session ? await api!.role() : null }; } });
  return <><Helmet><title>Área de utilizador | VLINGTON</title><meta name="robots" content="noindex, nofollow" /><link rel="manifest" href="/area.webmanifest" /><meta name="theme-color" content="#1a1a1a" /><meta name="apple-mobile-web-app-capable" content="yes" /><meta name="apple-mobile-web-app-title" content="VLINGTON" /><link rel="apple-touch-icon" href="/area-icon-192.png" /></Helmet>
    {fail || auth.error ? <Gate><p className="text-sm">Não foi possível ligar ao sistema. Verifique a internet e tente de novo.</p><Btn kind="main" className="mt-4 w-full" onClick={() => location.reload()}>Tentar de novo</Btn></Gate> : !api || auth.isLoading ? <Loading />
      : loc.pathname === "/area/nova-password" && auth.data?.session ? <NewPassword api={api} /> : !auth.data?.session ? <Login api={api} /> : !auth.data.role ? <Claim api={api} email={auth.data.session.email} />
        : <ErpContext.Provider value={{ api, role: auth.data.role, session: auth.data.session }}><Shell /></ErpContext.Provider>}</>;
}
function Gate({ title, children }: { title?: string; children: ReactNode }) {
  return <main className="grid min-h-screen bg-dark-deep md:grid-cols-[1fr_minmax(420px,34%)]"><div className="flex items-end bg-cover bg-center p-6 md:p-10" style={{ backgroundImage: "linear-gradient(180deg,rgba(26,26,26,.25),rgba(26,26,26,.8)),url(/area-bg.jpg)" }}><a href="/"><img src={logo} alt="VLINGTON Properties, voltar ao site" className="h-8 w-auto md:h-10" /></a></div><div className="flex items-start justify-center rounded-t-xl bg-[#fbfaf7] px-6 py-10 md:items-center md:rounded-none"><div className="w-full max-w-sm">{title && <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>}{children}</div></div></main>;
}
function useSubmit() { const [busy, setBusy] = useState(false); return { busy, on: (fn: () => Promise<void>) => async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { await fn(); } catch (x) { toast.error(x instanceof Error ? x.message : "Ocorreu um erro."); } finally { setBusy(false); } } }; }
const link = "min-h-11 text-sm font-medium text-[#7a5e1a] hover:underline";
function Login({ api }: { api: Backend }) {
  const [mode, setMode] = useState<"in" | "up" | "reset">("in"), [email, setEmail] = useState(""), [pw, setPw] = useState(""), s = useSubmit();
  const go = s.on(async () => {
    if (mode === "in") await api.signIn(email.trim(), pw);
    else if (mode === "up") { if (pw.length < 10) throw new Error("Use pelo menos 10 caracteres."); if (!(await api.signUp(email.trim(), pw))) toast.success("Enviámos um e-mail de confirmação. Abra-o e volte aqui com o código do convite.", { duration: 12000 }); }
    else { await api.resetPassword(email.trim()); toast.success("Se o e-mail existir, vai receber uma ligação para mudar a palavra-passe."); setMode("in"); }
  });
  return <Gate title={{ in: "Área de utilizador", up: "Criar acesso", reset: "Recuperar palavra-passe" }[mode]}>{api.demo && <p className="mb-4 rounded-md bg-[#faf0d9] p-3 text-sm text-[#7a5200]">Demonstração com dados fictícios. Entre com qualquer e-mail e palavra-passe.</p>}
    <form onSubmit={go} className="space-y-4"><Text type="email" label="E-mail" autoComplete="email" required value={email} onChange={setEmail} />{mode !== "reset" && <Text type="password" label="Palavra-passe" autoComplete={mode === "in" ? "current-password" : "new-password"} required value={pw} onChange={setPw} />}<Btn kind="main" type="submit" busy={s.busy} className="w-full md:h-11">{{ in: "Entrar", up: "Criar acesso", reset: "Enviar ligação" }[mode]}</Btn></form>
    <div className="mt-4 flex justify-between">{mode === "in" ? <><button className={link} onClick={() => setMode("reset")}>Esqueci-me da palavra-passe</button><button className={link} onClick={() => setMode("up")}>Tenho um convite</button></> : <button className={link} onClick={() => setMode("in")}>Voltar</button>}</div></Gate>;
}
function Claim({ api, email }: { api: Backend; email: string }) {
  const [code, setCode] = useState(""), s = useSubmit(), qc = useQueryClient();
  return <Gate title="Ativar acesso"><p className="mb-4 text-sm text-[#5b5852]">A conta {email} ainda não tem acesso. Introduza o código do convite.</p><form className="space-y-4" onSubmit={s.on(async () => { await api.rpc("erp_claim_invite", { p_code: code.trim() }); await qc.invalidateQueries({ queryKey: ["erp-auth"] }); })}><Text label="Código do convite" required value={code} onChange={setCode} /><Btn type="submit" kind="main" busy={s.busy} className="w-full">Ativar</Btn></form><button className={cn(link, "mt-4")} onClick={() => api.signOut()}>Sair</button></Gate>;
}
function NewPassword({ api }: { api: Backend }) {
  const [pw, setPw] = useState(""), s = useSubmit(), nav = useNavigate();
  return <Gate title="Nova palavra-passe"><form className="space-y-4" onSubmit={s.on(async () => { if (pw.length < 10) throw new Error("Use pelo menos 10 caracteres."); await api.setPassword(pw); toast.success("Palavra-passe alterada."); nav("/area", { replace: true }); })}><Text type="password" autoComplete="new-password" label="Nova palavra-passe" value={pw} onChange={setPw} required /><Btn type="submit" kind="main" busy={s.busy} className="w-full">Guardar</Btn></form></Gate>;
}
function Shell() {
  const { api, session, role } = useErp(), qc = useQueryClient(), [more, setMore] = useState(false), loc = useLocation(), buys = useList<Purchase>("erp_v_purchases", "issue_date", false);
  const pend = (buys.data ?? []).filter((p) => p.status === "por_classificar" || p.status === "rever").length;
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const out = async () => { await api.signOut(); qc.removeQueries({ queryKey: ["erp"] }); };
  const primary = NAV.slice(0, 4), rest = NAV.slice(4), restOn = rest.some(([p]) => loc.pathname.startsWith(`/area/${p}`));
  return <div className="min-h-screen bg-[#f7f5f0] md:pl-60">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-dark-deep text-white md:flex"><a href="/" className="px-6 pb-7 pt-7"><img src={logo} alt="VLINGTON Properties" className="h-8 w-auto" /></a><nav aria-label="Módulos" className="flex-1 space-y-0.5 overflow-y-auto px-3">{NAV.map(([p, l, I]) => <NavLink key={p} end={!p} to={`/area${p && `/${p}`}`} className={({ isActive }) => cn("flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold", isActive ? "bg-white/10 font-medium text-white" : "text-white/70 hover:bg-white/5 hover:text-white")}><I className="size-[18px]" />{l}{p === "compras" && pend > 0 && <span className="ml-auto rounded bg-gold px-1.5 text-xs font-semibold tabular-nums text-dark-deep">{pend}</span>}</NavLink>)}</nav>
      <div className="flex items-center gap-2 border-t border-white/10 p-4 text-[13px]"><span className="min-w-0 flex-1 truncate text-white/70" title={session.email}>{session.email}{role === "leitura" && " (consulta)"}</span><button aria-label="Sair" onClick={out} className="rounded p-2 text-white/70 hover:text-white focus-visible:ring-2 focus-visible:ring-gold"><LogOut className="size-4" /></button></div></aside>
    {api.demo && <p className="bg-[#faf0d9] px-4 py-1.5 text-center text-[13px] text-[#7a5200]">Demonstração com dados fictícios</p>}
    <main><Routes><Route index element={<Dashboard />} /><Route path="compras" element={<Purchases />} /><Route path="faturacao" element={<Sales />} /><Route path="tesouraria" element={<Treasury />} /><Route path="encomendas" element={<Orders />} /><Route path="stock" element={<Stock />} /><Route path="fornecedores" element={<Parties key="f" side="fornecedor" />} /><Route path="clientes" element={<Parties key="c" side="cliente" />} /><Route path="definicoes" element={<SettingsPage />} /><Route path="*" element={<Navigate to="/area" replace />} /></Routes></main>
    {more && <button aria-label="Fechar menu" className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setMore(false)} />}
    <nav aria-label="Módulos" className="fixed inset-x-0 bottom-0 z-40 bg-dark-deep pb-[env(safe-area-inset-bottom)] text-white md:hidden">{more && <ul className="border-b border-white/10 p-2">{rest.map(([p, l, I]) => <li key={p}><NavLink to={`/area/${p}`} className="flex h-12 items-center gap-3 rounded-md px-4 text-[15px]"><I className="size-5 text-gold" />{l}</NavLink></li>)}<li><button onClick={out} className="flex h-12 w-full items-center gap-3 px-4 text-[15px]"><LogOut className="size-5 text-gold" />Sair</button></li></ul>}
      <div className="grid grid-cols-5">{primary.map(([p, l, I]) => <NavLink key={p} end={!p} to={`/area${p && `/${p}`}`} className={({ isActive }) => cn("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px]", isActive ? "text-gold" : "text-white/70")}><I className="size-5" />{l}{p === "compras" && pend > 0 && <span className="absolute right-[22%] top-2 rounded bg-gold px-1 text-[10px] font-bold text-dark-deep">{pend}</span>}</NavLink>)}<button aria-expanded={more} onClick={() => setMore(!more)} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px]", more || restOn ? "text-gold" : "text-white/70")}><Menu className="size-5" />Mais</button></div></nav>
  </div>;
}

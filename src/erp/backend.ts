import type { SupabaseClient } from "@supabase/supabase-js";
import type { Role } from "./types";

export interface Session { email: string; userId: string }
export interface Backend {
  demo: boolean;
  session(): Promise<Session | null>;
  onAuth(cb: () => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<boolean>;
  resetPassword(email: string): Promise<void>;
  setPassword(password: string): Promise<void>;
  signOut(): Promise<void>;
  role(): Promise<Role | null>;
  list<T>(table: string, order?: string, asc?: boolean, eq?: [string, string]): Promise<T[]>;
  insert(table: string, row: object): Promise<void>;
  update(table: string, key: [string, string | number], patch: object): Promise<void>;
  rpc<T>(fn: string, args: Record<string, unknown>): Promise<T>;
  upload(file: File): Promise<string>;
  fileUrl(path: string): Promise<string>;
  invoke<T>(fn: string, body: object): Promise<T>;
}

async function supabaseBackend(): Promise<Backend> {
  const db = (await import("@/integrations/supabase/client")).supabase as unknown as SupabaseClient;
  const ok = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(friendly(r.error.message)); return r.data; };
  return {
    demo: false,
    async session() { const u = (await db.auth.getSession()).data.session?.user; return u ? { email: u.email ?? "", userId: u.id } : null; },
    onAuth(cb) { const { data } = db.auth.onAuthStateChange(() => setTimeout(cb, 0)); return () => data.subscription.unsubscribe(); },
    async signIn(email, password) { ok(await db.auth.signInWithPassword({ email, password })); },
    async signUp(email, password) { return !!ok(await db.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/area` } })).session; },
    async resetPassword(email) { ok(await db.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/area/nova-password` })); },
    async setPassword(password) { ok(await db.auth.updateUser({ password })); },
    async signOut() { await db.auth.signOut(); },
    async role() { return ok(await db.rpc("erp_role")) as Role | null; },
    async list<T>(table: string, order = "id", asc = true, eq?: [string, string]) {
      const out: T[] = [];
      // O Supabase devolve no máximo 1000 linhas por pedido.
      for (let from = 0; ; from += 1000) {
        let q = db.from(table).select("*").order(order, { ascending: asc });
        if (order !== "id" && !["erp_v_stock", "erp_members"].includes(table)) q = q.order("id");
        if (eq) q = q.eq(eq[0], eq[1]);
        const page = ok(await q.range(from, from + 999)) as T[];
        out.push(...page);
        if (page.length < 1000) return out;
      }
    },
    async insert(table, row) { ok(await db.from(table).insert(row)); },
    async update(table, [k, v], patch) { ok(await db.from(table).update(patch).eq(k, v)); },
    async rpc<T>(fn: string, args: Record<string, unknown>) { return ok(await db.rpc(fn, args)) as T; },
    async upload(file) {
      const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${({ "application/pdf": "pdf", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[file.type] ?? "jpg"}`;
      ok(await db.storage.from("erp-docs").upload(path, file, { contentType: file.type }));
      return path;
    },
    async fileUrl(path) { return ok(await db.storage.from("erp-docs").createSignedUrl(path, 300)).signedUrl; },
    async invoke<T>(fn: string, body: object) {
      const { data, error } = await db.functions.invoke(fn, { body });
      if (error) {
        const detail = await (error as { context?: Response }).context?.json?.().catch(() => null);
        throw new Error(detail?.error ?? "O serviço automático não respondeu.");
      }
      return data as T;
    },
  };
}

export function friendly(m: string) {
  if (/Invalid login credentials/i.test(m)) return "E-mail ou palavra-passe incorretos.";
  if (/Email not confirmed/i.test(m)) return "Confirme primeiro o e-mail que lhe enviámos.";
  if (/duplicate key/i.test(m)) return "Já existe um registo com esses dados.";
  if (/row-level security|permission denied/i.test(m)) return "Sem permissão para esta operação.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Sem ligação à internet.";
  if (/check constraint/i.test(m)) return "Há valores que não são válidos ou não batem certo.";
  if (/Password should|weak/i.test(m)) return "Escolha uma palavra-passe mais forte (mínimo 10 caracteres).";
  return m;
}

let instance: Promise<Backend> | null = null;
/** `npm run dev:demo` usa uma base de dados em memória com dados fictícios. O site publicado usa sempre o Supabase. */
export const getBackend = () => (instance ??= import.meta.env.MODE === "demo" ? import("./demo/backend").then((m) => m.demoBackend()) : supabaseBackend());

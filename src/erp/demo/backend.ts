import { PGlite } from "@electric-sql/pglite";
import type { Backend } from "../backend";
import type { Role } from "../types";
import schema from "../../../supabase/migrations/20261224120000_erp.sql?raw";
import stubs from "./stubs.sql?raw";
import seed from "./seed.sql?raw";

const UID = "00000000-0000-0000-0000-000000000001";
export async function demoBackend(): Promise<Backend> {
  const db = new PGlite();
  await db.exec(stubs); await db.exec(schema);
  await db.exec(`insert into auth.users values ('${UID}','demo@exemplo.pt',now()); insert into erp_members(user_id,email,name,role) values ('${UID}','demo@exemplo.pt','Demo','admin');
    select set_config('app.uid','${UID}',false), set_config('app.role','authenticated',false);`);
  await db.exec(seed);
  await db.exec("set role authenticated"); // as mesmas permissões que em produção
  const files = new Map<string, string>(); const subs = new Set<() => void>();
  let logged = sessionStorage.getItem("erp-demo") === "1";
  const set = (v: boolean) => { logged = v; sessionStorage.setItem("erp-demo", v ? "1" : ""); subs.forEach((f) => f()); };
  const id = (s: string) => { if (!/^[a-z_]+$/.test(s)) throw new Error("identificador"); return s; };
  const val = (v: unknown) => (v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v);
  return {
    demo: true,
    session: async () => (logged ? { email: "demo@exemplo.pt", userId: UID } : null),
    onAuth(cb) { subs.add(cb); return () => subs.delete(cb); },
    signIn: async () => set(true), signUp: async () => { set(true); return true; }, resetPassword: async () => {}, setPassword: async () => {}, signOut: async () => set(false),
    role: async () => (await db.query<{ r: Role }>("select erp_role() r")).rows[0].r,
    async list<T>(t: string, order = "id", asc = true, eq?: [string, string]) {
      return (await db.query<{ j: T }>(`select to_jsonb(t) j from ${id(t)} t ${eq ? `where ${id(eq[0])}=$1` : ""} order by ${id(order)} ${asc ? "asc" : "desc"}`, eq ? [eq[1]] : [])).rows.map((r) => r.j);
    },
    async insert(t, row) { const k = Object.keys(row).map(id); await db.query(`insert into ${id(t)}(${k}) values (${k.map((_, i) => `$${i + 1}`)})`, Object.values(row)); },
    async update(t, [k, v], patch) { const c = Object.keys(patch).map(id); await db.query(`update ${id(t)} set ${c.map((x, i) => `${x}=$${i + 1}`)} where ${id(k)}=$${c.length + 1}`, [...Object.values(patch), v]); },
    async rpc<T>(fn: string, args: Record<string, unknown>) {
      const k = Object.keys(args).map(id);
      return (await db.query<{ v: T }>(`select ${id(fn)}(${k.map((x, i) => `${x} => $${i + 1}`)}) v`, Object.values(args).map((v) => (Array.isArray(v) ? JSON.stringify(v) : val(v))))).rows[0].v;
    },
    async upload(f) { const p = crypto.randomUUID(); files.set(p, URL.createObjectURL(f)); return p; },
    async fileUrl(p) { const u = files.get(p); if (!u) throw new Error("Os documentos de exemplo não têm ficheiro."); return u; },
    invoke: async () => { throw new Error("Indisponível na demonstração."); },
  };
}

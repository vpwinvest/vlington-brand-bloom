import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'

export const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
export const preflight = () => new Response('ok', { headers: corsHeaders })
export function env(name: string): string {
  const v = Deno.env.get(name)
  if (!v) throw new UserError(`Serviço por configurar (${name}).`, 503)
  return v
}
/** Erro cuja mensagem pode ser mostrada a quem usa. */
export class UserError extends Error { constructor(message: string, readonly status = 400) { super(message) } }
export const admin = () => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

/** Cliente com a sessão de quem chama; recusa quem não pode lançar documentos. */
export async function writer(req: Request): Promise<SupabaseClient> {
  const authorization = req.headers.get('Authorization') ?? ''
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { auth: { persistSession: false }, global: { headers: { Authorization: authorization } } })
  const { data, error } = await db.rpc('erp_role')
  if (error || (data !== 'admin' && data !== 'gestor')) throw new UserError('Sem permissão.', 403)
  return db
}
export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return preflight()
    if (req.method !== 'POST') return json({ error: 'Método não suportado.' }, 405)
    try { return await handler(req) } catch (e) {
      if (e instanceof UserError) return json({ error: e.message }, e.status)
      console.error(e instanceof Error ? e.message : 'erro')
      return json({ error: 'Ocorreu um erro no serviço. Tente de novo.' }, 500)
    }
  })
}

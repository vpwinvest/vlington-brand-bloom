import { Buffer } from 'node:buffer'
import { extract, sniff } from '../_shared/erp/extract.ts'
import { attachments, markRead, unread } from '../_shared/erp/graph.ts'
import { toIngest } from '../_shared/erp/invoice.ts'
import { admin, env, json, serve, UserError, writer } from '../_shared/erp/server.ts'

const MAX_ATTEMPTS = 4, BUDGET_MS = 80_000, EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const LABEL: Record<string, string> = { por_classificar: 'Lançada em compras. Falta o centro de custo.', rever: 'Lida, mas precisa de revisão.', emitida: 'Fatura emitida associada.', criada: 'Fatura de venda registada.', emitido: 'Recibo associado.', criado: 'Recebimento e recibo registados.', anulado: 'Fatura anulada.' }

serve(async (req) => {
  const secret = req.headers.get('x-cron-secret')
  if (secret === null) await writer(req)
  else if (secret !== env('ERP_CRON_SECRET')) throw new UserError('Sem permissão.', 403)

  const db = admin(), t0 = Date.now()
  const { data: cfg, error: e0 } = await db.from('erp_settings').select('company_nif,inbox_address,allowed_senders').single()
  if (e0) throw e0
  if (!cfg.inbox_address || !cfg.company_nif) throw new UserError('Indique o NIF e o e-mail de receção nas Definições.', 503)
  const allowed = new Set<string>(cfg.allowed_senders.map((s: string) => s.toLowerCase()))
  let processed = 0

  mails: for (const m of await unread(cfg.inbox_address)) {
    const sender = m.from?.emailAddress.address.toLowerCase() ?? '', base = { sender, subject: (m.subject ?? '').slice(0, 300), received_at: m.receivedDateTime }
    const note = (key: string, status: string, detail: string, file_name = '') => db.from('erp_inbox').upsert({ ...base, message_key: key, file_name, status, detail, updated_at: new Date().toISOString() }, { onConflict: 'message_key', ignoreDuplicates: true })
    if (!allowed.has(sender)) { await note(m.internetMessageId, 'bloqueado', 'Remetente não autorizado. Adicione-o nas Definições e reencaminhe de novo.'); await markRead(cfg.inbox_address, m.id); continue }

    const all = await attachments(cfg.inbox_address, m.id)
    const files = all.filter((a) => a.contentBytes && (/\.pdf$/i.test(a.name) || (!a.isInline && a.size > 40_000)))
    if (!files.length) await note(m.internetMessageId, 'ignorado', 'O e-mail não traz nenhum PDF ou imagem em anexo.')
    let pending = false
    for (const [i, a] of files.entries()) {
      if (Date.now() - t0 > BUDGET_MS) break mails // o resto fica por ler e segue na próxima execução
      const key = `${m.internetMessageId}#${i}`
      await note(key, 'a_processar', '', a.name)
      const { data: row, error } = await db.from('erp_inbox').select('*').eq('message_key', key).single()
      if (error) throw error
      if (row.status !== 'a_processar') continue
      if (row.attempts >= MAX_ATTEMPTS) { await db.from('erp_inbox').update({ status: 'erro', detail: 'Não foi possível ler o documento. Carregue-o em Compras.' }).eq('id', row.id); continue }
      // Reserva atómica: duas execuções em simultâneo não leem o mesmo anexo.
      const stale = new Date(Date.now() - 4 * 60_000).toISOString()
      let claim = db.from('erp_inbox').update({ attempts: row.attempts + 1, updated_at: new Date().toISOString() }).eq('id', row.id).eq('attempts', row.attempts)
      if (row.attempts > 0) claim = claim.lt('updated_at', stale)
      const { data: mine } = await claim.select('id')
      if (!mine?.length) { pending = true; continue }
      const done = (patch: Record<string, unknown>) => db.from('erp_inbox').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', row.id)
      try {
        const bytes = new Uint8Array(Buffer.from(a.contentBytes!, 'base64')), mime = sniff(bytes)
        if (!mime) { await done({ status: 'ignorado', detail: 'O anexo não é PDF nem imagem.' }); continue }
        const file_path = `${m.receivedDateTime.slice(0, 7)}/${row.id}.${EXT[mime]}`
        const up = await db.storage.from('erp-docs').upload(file_path, bytes, { contentType: mime, upsert: true })
        if (up.error) throw up.error
        const out = toIngest(await extract(bytes, mime), cfg.company_nif, { file_path, source: 'email' })
        if ('reason' in out) { await done({ status: 'ignorado', detail: out.reason, file_path }); continue }
        const { data: r, error: e } = await db.rpc(out.rpc, { p: out.payload })
        if (e) throw e
        const unmatched = ['ambiguo', 'sem_fatura', 'excede'].includes(r.result)
        await done({ file_path, purchase_id: r.purchase_id ?? null, sale_id: r.sale_id ?? null, payment_id: r.payment_id ?? null, status: unmatched ? 'erro' : r.result === 'duplicado' ? 'duplicado' : 'processado', detail: unmatched ? 'Recibo sem fatura correspondente. Registe-o em Tesouraria.' : r.result === 'duplicado' ? 'Este documento já estava lançado.' : LABEL[r.result] ?? r.result })
        processed++
      } catch (e) {
        console.error('anexo', row.id, e instanceof Error ? e.message : JSON.stringify(e))
        if (row.attempts + 1 >= MAX_ATTEMPTS) await done({ status: 'erro', detail: 'Não foi possível ler o documento. Carregue-o em Compras.' })
        else pending = true
      }
    }
    if (!pending) await markRead(cfg.inbox_address, m.id)
  }
  return json({ processed })
})

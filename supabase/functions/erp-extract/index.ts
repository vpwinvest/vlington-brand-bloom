import { extract, sniff } from '../_shared/erp/extract.ts'
import { admin, json, serve, UserError, writer } from '../_shared/erp/server.ts'

serve(async (req) => {
  await writer(req)
  const { path } = await req.json().catch(() => ({}))
  if (typeof path !== 'string' || !/^\d{4}-\d{2}\/[0-9a-f-]{36}\.(pdf|png|webp|jpg)$/.test(path)) throw new UserError('Ficheiro inválido.')
  const { data, error } = await admin().storage.from('erp-docs').download(path)
  if (error) throw new UserError('Ficheiro não encontrado.', 404)
  const bytes = new Uint8Array(await data.arrayBuffer()), mime = sniff(bytes)
  if (!mime) throw new UserError('Use PDF, JPG ou PNG.')
  return json({ doc: await extract(bytes, mime) })
})

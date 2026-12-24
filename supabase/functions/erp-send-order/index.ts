import * as PDFLib from 'npm:pdf-lib@1.17.1'
import { Buffer } from 'node:buffer'
import { sendMail } from '../_shared/erp/graph.ts'
import { orderPdf } from '../_shared/erp/order-pdf.ts'
import { json, serve, UserError, writer } from '../_shared/erp/server.ts'

serve(async (req) => {
  const db = await writer(req)
  const { order_id, to } = await req.json().catch(() => ({}))
  const [o, l, c] = await Promise.all([
    db.from('erp_v_orders').select('*').eq('id', order_id).single(),
    db.from('erp_order_lines').select('*, erp_items(unit)').eq('order_id', order_id).order('position'),
    db.from('erp_settings').select('*').single(),
  ])
  if (o.error || l.error || c.error) throw new UserError('Encomenda não encontrada.', 404)
  const order = o.data, cfg = c.data
  if (!['rascunho', 'enviada', 'parcial'].includes(order.status)) throw new UserError('Esta encomenda já não pode ser enviada.')
  // O destinatário tem de ser o da ficha do fornecedor, tal como foi mostrado a quem confirmou.
  if (!order.supplier_email || order.supplier_email !== to) throw new UserError('O e-mail do fornecedor mudou. Confirme a ficha e tente de novo.', 409)
  if (!cfg.company_email) throw new UserError('Indique o e-mail da empresa nas Definições.')
  const s = await db.from('erp_parties').select('nif,address').eq('id', order.supplier_id).single()
  if (s.error) throw s.error
  const pdf = await orderPdf(PDFLib, {
    company: { name: cfg.company_name, nif: cfg.company_nif, address: cfg.company_address, email: cfg.company_email },
    supplier: { name: order.supplier_name, nif: s.data.nif, address: s.data.address },
    number: order.number, date: order.date, expected_date: order.expected_date, delivery_address: order.delivery_address, notes: order.notes, cost_center: order.cost_center_name ?? '',
    lines: l.data.map((x) => ({ ...x, unit: x.erp_items?.unit ?? 'un' })), net: order.net, vat: order.vat, total: order.total,
  })
  await sendMail(cfg.company_email, to, `Nota de encomenda ${order.number} | ${cfg.company_name}`,
    `Bom dia,\n\nSegue em anexo a nossa nota de encomenda ${order.number}.\nAgradecemos confirmação de receção e do prazo de entrega. Indique, por favor, a referência ${order.number} na fatura.\n\nCom os melhores cumprimentos,\n${cfg.company_name}`,
    { name: `${order.number.replace(/\W+/g, '-')}.pdf`, base64: Buffer.from(pdf).toString('base64') })
  const { error } = await db.rpc('erp_set_order_status', { p_id: order_id, p_status: 'enviada', p_sent_to: to })
  if (error) throw new UserError('O e-mail seguiu, mas o estado não foi atualizado. Não reenvie.', 500)
  return json({ sent: true })
})

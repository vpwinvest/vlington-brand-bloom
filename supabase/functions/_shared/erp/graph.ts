import { env } from './server.ts'

// Microsoft 365 através do Microsoft Graph, com permissões limitadas às caixas indicadas em docs/ERP.md.
let cached: { token: string; until: number } | null = null
async function token(): Promise<string> {
  if (cached && cached.until > Date.now()) return cached.token
  const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(env('MS_TENANT_ID'))}/oauth2/v2.0/token`, {
    method: 'POST',
    body: new URLSearchParams({ client_id: env('MS_CLIENT_ID'), client_secret: env('MS_CLIENT_SECRET'), scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }),
  })
  if (!r.ok) throw new Error(`Microsoft: autenticação falhou (${r.status})`)
  const d = await r.json()
  cached = { token: d.access_token, until: Date.now() + (d.expires_in - 120) * 1000 }
  return cached.token
}
async function graph(path: string, init: RequestInit = {}): Promise<Response> {
  const r = await fetch(`https://graph.microsoft.com/v1.0${path}`, { ...init, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', Prefer: 'IdType="ImmutableId"' }, signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`Microsoft Graph ${r.status} em ${path.split('?')[0].split('/').pop()}`)
  return r
}
const box = (m: string) => `/users/${encodeURIComponent(m)}`

export interface Mail { id: string; subject: string | null; receivedDateTime: string; from?: { emailAddress: { address: string } }; internetMessageId: string }
export interface Attachment { '@odata.type': string; id: string; name: string; size: number; isInline: boolean; contentBytes?: string }
export async function unread(mailbox: string): Promise<Mail[]> {
  const q = new URLSearchParams({ $filter: 'receivedDateTime ge 2020-01-01T00:00:00Z and isRead eq false', $orderby: 'receivedDateTime asc', $top: '15', $select: 'id,subject,from,receivedDateTime,internetMessageId' })
  return (await (await graph(`${box(mailbox)}/mailFolders/inbox/messages?${q}`)).json()).value
}
export async function attachments(mailbox: string, id: string): Promise<Attachment[]> {
  return (await (await graph(`${box(mailbox)}/messages/${encodeURIComponent(id)}/attachments`)).json()).value
}
export const markRead = (mailbox: string, id: string) => graph(`${box(mailbox)}/messages/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ isRead: true }) })
export const sendMail = (from: string, to: string, subject: string, text: string, file: { name: string; base64: string }) => graph(`${box(from)}/sendMail`, {
  method: 'POST',
  body: JSON.stringify({ saveToSentItems: true, message: { subject, body: { contentType: 'Text', content: text }, toRecipients: [{ emailAddress: { address: to } }], attachments: [{ '@odata.type': '#microsoft.graph.fileAttachment', name: file.name, contentType: 'application/pdf', contentBytes: file.base64 }] } }),
})

# Área de utilizador (ERP)

Aplicação em `/area`, separada do site público. Código em `src/erp/`, base de dados em `supabase/migrations/20261224120000_erp.sql`, serviços em `supabase/functions/erp-*`.

> Este repositório é público. Não guardar aqui faturas, NIF, nomes de clientes, chaves ou palavras-passe.

## Experimentar sem ligar nada

`npx bun@1 install` e depois `npm run dev:demo`. Abre com dados fictícios guardados só em memória: recarregar a página repõe tudo. Não envia e-mails nem usa a IA.

## Ativar

### 1. Base de dados e funções

Aplicar a migração e publicar `erp-mail-poll`, `erp-extract` e `erp-send-order` (pelo Lovable ou pela CLI do Supabase). Tudo usa o prefixo `erp_`; as tabelas do site não são alteradas.

### 2. Primeiro administrador

No editor SQL, com o e-mail de quem vai administrar:

```sql
insert into public.erp_invites (email, role) values ('EMAIL', 'admin') returning code;
```

Em `/area`, escolher "Tenho um convite", criar a palavra-passe, confirmar o e-mail e introduzir o código. Os convites seguintes fazem-se em Definições. Um registo sem convite não vê dados nenhuns.

Em Authentication > URL Configuration, autorizar `https://DOMINIO/area` e `https://DOMINIO/area/nova-password`.

### 3. Definições

NIF e dados da empresa, centros de custo, contas bancárias, armazéns, e-mail de receção e remetentes autorizados. Sem o NIF, nenhum documento é lançado.

### 4. Leitura por IA

Segredo `ANTHROPIC_API_KEY`. O modelo usado, `claude-opus-5-6`, exige retenção de dados de 30 dias na conta Anthropic. Se o modelo recusar um documento, o pedido passa para um modelo alternativo.

Sem esta chave, o carregamento manual continua a ler o código QR das faturas portuguesas. A receção por e-mail precisa dela.

### 5. Caixa de correio (Microsoft 365)

1. Criar uma caixa partilhada só para faturas.
2. No Entra, registar uma aplicação e criar um segredo.
3. Com RBAC para aplicações do Exchange Online, dar-lhe `Application Mail.ReadWrite` **apenas na caixa de faturas** e `Application Mail.Send` **apenas na caixa do e-mail da empresa**, de onde saem as encomendas: <https://learn.microsoft.com/exchange/permissions-exo/application-rbac>. Não conceder também `Mail.*` no Entra: essas permissões abrangem todas as caixas da organização. (Passo escrito sem acesso à página da Microsoft: seguir a documentação se divergir.) No fim, confirmar com `Test-ServicePrincipalAuthorization` que as outras caixas ficam fora.
4. Segredos nas funções: `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`.
5. Indicar o endereço da caixa em Definições. O e-mail da empresa, também em Definições, é o remetente das encomendas e tem de ser uma caixa deste Microsoft 365.

### 6. Verificação automática do correio

Criar o segredo `ERP_CRON_SECRET` nas funções, com um valor longo e aleatório, e guardar o mesmo valor no Vault com o nome `erp_cron_secret`. Ativar `pg_cron` e `pg_net` e executar:

```sql
select cron.schedule('erp-mail-poll', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://PROJETO.supabase.co/functions/v1/erp-mail-poll',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'erp_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000)
$$);
```

## Percurso de uma fatura

1. Um remetente autorizado reencaminha o e-mail para a caixa.
2. O anexo é lido, validado e lançado em Compras.
3. Falta só escolher o centro de custo. A sugestão é o último usado para esse fornecedor.

Fica "para rever", sem lançar, quando o IBAN difere do habitual, os valores não batem certo, o NIF do comprador é outro ou o do fornecedor é inválido, a moeda não é o euro ou a data está no futuro. O mesmo documento não entra duas vezes.

## EBIZ / GesBiz

Não encontrámos documentação pública de uma API. Por isso o ERP **não emite** faturas nem recibos: a emissão certificada é feita no EBIZ.

1. A fatura ou o recebimento registado no ERP fica em "por emitir".
2. Emite-se no EBIZ.
3. O PDF do EBIZ, reencaminhado ou carregado, é associado ao registo pendente e o número fica gravado.
4. O ficheiro SAF-T importa em bloco as faturas já emitidas.

Se o EBIZ disponibilizar uma API, a ligação entra nos registos com estado `por_emitir`.

## Verificar alterações

`npx vitest run`, `npx tsc --noEmit -p tsconfig.app.json` e `npm run build`. Os testes correm a migração real numa base de dados local.

-- VLINGTON ERP. Tudo com prefixo erp_ para não tocar nas tabelas do site.
-- Regra: dados mestres editam-se diretamente (RLS); documentos só mudam através de funções,
-- para que totais, contas correntes e stock nunca fiquem incoerentes.

-- ───────────── Acessos ─────────────
create table public.erp_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  role text not null default 'leitura' check (role in ('admin','gestor','leitura')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.erp_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null default 'gestor' check (role in ('admin','gestor','leitura')),
  code text not null default replace(gen_random_uuid()::text,'-',''),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create function public.erp_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.erp_members where user_id = auth.uid() and active
$$;
create function public.erp_can_write() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.role(),'') = 'service_role' or coalesce(public.erp_role() in ('admin','gestor'), false)
$$;
create function public.erp_assert_write() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.erp_can_write() then raise exception 'Sem permissão para alterar dados.' using errcode = '42501'; end if;
end $$;

-- Um registo só dá acesso com convite: e-mail do convite + código, uma única vez.
create function public.erp_claim_invite(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_mail text; v_inv public.erp_invites;
begin
  select lower(email) into v_mail from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_mail is null then raise exception 'Confirme primeiro o seu e-mail.'; end if;
  select * into v_inv from public.erp_invites
    where lower(email) = v_mail and code = trim(p_code) and used_at is null and expires_at > now() for update;
  if not found then raise exception 'Código de convite inválido ou expirado.'; end if;
  insert into public.erp_members(user_id,email,role) values (auth.uid(), v_mail, v_inv.role)
    on conflict (user_id) do update set role = excluded.role, active = true;
  update public.erp_invites set used_at = now() where id = v_inv.id;
  return v_inv.role;
end $$;

-- ───────────── Dados mestres ─────────────
create table public.erp_settings (
  id int primary key default 1 check (id = 1),
  company_name text not null default '',
  company_nif text not null default '',
  company_address text not null default '',
  company_email text not null default '',
  inbox_address text not null default '',
  allowed_senders text[] not null default '{}',
  updated_at timestamptz not null default now()
);
insert into public.erp_settings(id) values (1);

create table public.erp_cost_centers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  budget numeric(14,2),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.erp_parties (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  nif text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  iban text not null default '',
  payment_days int not null default 0 check (payment_days between 0 and 365),
  is_supplier boolean not null default false,
  is_customer boolean not null default false,
  notes text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index erp_parties_nif on public.erp_parties(nif) where nif <> '';

create table public.erp_items (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  kind text not null default 'produto' check (kind in ('produto','servico')),
  unit text not null default 'un',
  sale_price numeric(14,4) not null default 0,
  cost_price numeric(14,4) not null default 0,
  vat_rate numeric(5,2) not null default 23,
  min_stock numeric(14,3) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.erp_warehouses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  address text not null default '',
  active boolean not null default true
);
create table public.erp_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  iban text not null default '',
  opening_balance numeric(14,2) not null default 0,
  active boolean not null default true
);

-- ───────────── Documentos ─────────────
-- "FT 2026/12", "ft2026/12" e "Fatura 2026/12" são o mesmo documento.
create function public.erp_doc_key(p text) returns text language sql immutable set search_path = '' as
$$ select upper(regexp_replace(regexp_replace(trim(p),'^(FT|FR|FS|NC|ND|FAC|FACT|FATURA|FACTURA)[^A-Za-z0-9]*(N[ºo°.]*\s*)?(?=.*[0-9])','','i'),'[^A-Za-z0-9]','','g')) $$;

create table public.erp_purchases (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.erp_parties(id),
  doc_type text not null default 'FT' check (doc_type in ('FT','FR','FS','NC','ND')),
  number text not null check (trim(number) <> ''),
  number_key text generated always as (public.erp_doc_key(number)) stored,
  atcud text not null default '',
  issue_date date not null,
  due_date date not null,
  net numeric(14,2) not null,
  vat numeric(14,2) not null default 0,
  withholding numeric(14,2) not null default 0,
  total numeric(14,2) not null check (total >= 0),
  reverse_charge boolean not null default false,
  cost_center_id uuid references public.erp_cost_centers(id),
  status text not null default 'por_classificar' check (status in ('rever','por_classificar','lancada','anulada')),
  source text not null default 'manual' check (source in ('manual','upload','email')),
  file_path text,
  warnings text[] not null default '{}',
  notes text not null default '',
  created_at timestamptz not null default now(),
  check (abs(net + vat - withholding - total) <= 0.05)
);
create unique index erp_purchases_doc on public.erp_purchases(supplier_id, doc_type, number_key) where status <> 'anulada';
create index erp_purchases_cc on public.erp_purchases(cost_center_id);
create table public.erp_purchase_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.erp_purchases(id) on delete cascade,
  position int not null,
  item_id uuid references public.erp_items(id),
  description text not null,
  qty numeric(14,3) not null default 1,
  unit_price numeric(14,4) not null default 0,
  vat_rate numeric(5,2) not null default 23,
  net numeric(14,2) not null default 0
);
create index on public.erp_purchase_lines(purchase_id);

create table public.erp_sales (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.erp_parties(id),
  doc_type text not null default 'FT' check (doc_type in ('FT','FR','FS','NC','ND')),
  number text,
  atcud text not null default '',
  issue_date date not null default current_date,
  due_date date not null default current_date,
  net numeric(14,2) not null default 0,
  vat numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0 check (total >= 0),
  vat_exemption text not null default '',
  cost_center_id uuid references public.erp_cost_centers(id),
  warehouse_id uuid references public.erp_warehouses(id),
  -- por_emitir = à espera de ser emitida no EBIZ (programa certificado). Só 'emitida' tem valor fiscal.
  status text not null default 'rascunho' check (status in ('rascunho','por_emitir','emitida','anulada')),
  source text not null default 'erp' check (source in ('erp','ebiz')),
  file_path text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  check (status <> 'emitida' or coalesce(trim(number),'') <> '')
);
create unique index erp_sales_number on public.erp_sales(upper(regexp_replace(number,'\s+','','g'))) where number is not null;
create table public.erp_sale_lines (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.erp_sales(id) on delete cascade,
  position int not null,
  item_id uuid references public.erp_items(id),
  description text not null,
  qty numeric(14,3) not null check (qty > 0),
  unit_price numeric(14,4) not null,
  vat_rate numeric(5,2) not null default 23,
  net numeric(14,2) not null
);
create index on public.erp_sale_lines(sale_id);

create table public.erp_payments (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('in','out')),
  party_id uuid not null references public.erp_parties(id),
  account_id uuid references public.erp_accounts(id),
  date date not null default current_date,
  amount numeric(14,2) not null check (amount >= 0),
  method text not null default 'Transferência',
  reference text not null default '',
  receipt_status text not null default 'nao_aplicavel' check (receipt_status in ('nao_aplicavel','por_emitir','emitido')),
  receipt_number text,
  receipt_file text,
  cancelled boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index erp_payments_receipt on public.erp_payments(direction, upper(regexp_replace(receipt_number,'\s+','','g')))
  where receipt_number is not null and direction = 'in' and not cancelled;
create table public.erp_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.erp_payments(id) on delete cascade,
  purchase_id uuid references public.erp_purchases(id),
  sale_id uuid references public.erp_sales(id),
  amount numeric(14,2) not null check (amount <> 0),  -- negativo = nota de crédito compensada
  check (num_nonnulls(purchase_id, sale_id) = 1)
);
create index on public.erp_payment_allocations(purchase_id);
create index on public.erp_payment_allocations(sale_id);
create index on public.erp_payment_allocations(payment_id);

create table public.erp_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  supplier_id uuid not null references public.erp_parties(id),
  cost_center_id uuid references public.erp_cost_centers(id),
  date date not null default current_date,
  expected_date date,
  delivery_address text not null default '',
  notes text not null default '',
  net numeric(14,2) not null default 0,
  vat numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  status text not null default 'rascunho' check (status in ('rascunho','enviada','parcial','recebida','cancelada')),
  sent_at timestamptz,
  sent_to text,
  created_at timestamptz not null default now()
);
create table public.erp_order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.erp_orders(id) on delete cascade,
  position int not null,
  item_id uuid references public.erp_items(id),
  description text not null,
  qty numeric(14,3) not null check (qty > 0),
  received numeric(14,3) not null default 0,
  unit_price numeric(14,4) not null default 0,
  vat_rate numeric(5,2) not null default 23,
  net numeric(14,2) not null default 0
);
create index on public.erp_order_lines(order_id);

create table public.erp_stock_moves (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.erp_items(id),
  warehouse_id uuid not null references public.erp_warehouses(id),
  qty numeric(14,3) not null check (qty <> 0),
  reason text not null check (reason in ('compra','venda','rececao','transferencia','acerto','consumo','estorno')),
  unit_cost numeric(14,4),
  purchase_id uuid references public.erp_purchases(id),
  sale_id uuid references public.erp_sales(id),
  order_id uuid references public.erp_orders(id),
  cost_center_id uuid references public.erp_cost_centers(id),
  notes text not null default '',
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.erp_stock_moves(item_id, warehouse_id);

create table public.erp_inbox (
  id uuid primary key default gen_random_uuid(),
  message_key text not null unique,      -- id da mensagem + anexo: a mesma fatura nunca entra duas vezes
  sender text not null default '',
  subject text not null default '',
  file_name text not null default '',
  file_path text,
  status text not null default 'a_processar' check (status in ('a_processar','processado','duplicado','ignorado','bloqueado','erro')),
  detail text not null default '',
  attempts int not null default 0,
  purchase_id uuid references public.erp_purchases(id),
  sale_id uuid references public.erp_sales(id),
  payment_id uuid references public.erp_payments(id),
  received_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.erp_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  entity text not null,
  entity_id text not null,
  action text not null,
  changes jsonb
);
create function public.erp_audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
        o jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end; d jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_array(o->k, n->k)) into d from jsonb_object_keys(n) k where o->k is distinct from n->k;
    if d is null then return new; end if;
  else d := coalesce(n,o); end if;
  insert into public.erp_audit(user_id,entity,entity_id,action,changes)
    values (auth.uid(), tg_table_name, coalesce(n->>'id',o->>'id',n->>'user_id',o->>'user_id'), lower(tg_op), d - 'code');
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['erp_members','erp_settings','erp_parties','erp_purchases','erp_sales','erp_payments','erp_orders'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.erp_audit_row()', t);
  end loop;
end $$;

-- ───────────── Funções internas ─────────────
create function public.erp_sign(p_type text) returns int language sql immutable set search_path = '' as
$$ select case when p_type = 'NC' then -1 else 1 end $$;

create function public.erp_purchase_open(p_id uuid) returns numeric language sql stable security definer set search_path = '' as $$
  select public.erp_sign(d.doc_type) * d.total - coalesce((select sum(a.amount) from public.erp_payment_allocations a
    join public.erp_payments p on p.id = a.payment_id and not p.cancelled where a.purchase_id = d.id),0)
  from public.erp_purchases d where d.id = p_id $$;
create function public.erp_sale_open(p_id uuid) returns numeric language sql stable security definer set search_path = '' as $$
  select public.erp_sign(d.doc_type) * d.total - coalesce((select sum(a.amount) from public.erp_payment_allocations a
    join public.erp_payments p on p.id = a.payment_id and not p.cancelled where a.sale_id = d.id),0)
  from public.erp_sales d where d.id = p_id $$;

create function public.erp_find_party(p_nif text, p_name text, p_role text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; v_nif text := regexp_replace(coalesce(p_nif,''),'[^0-9A-Za-z]','','g');
begin
  v_nif := regexp_replace(v_nif,'^PT(?=[0-9]{9}$)','','i');
  if v_nif in ('999999990','') then v_nif := ''; end if;
  if v_nif <> '' then select id into v from public.erp_parties where nif = v_nif; end if;
  if v is null then
    select id into v from public.erp_parties where lower(trim(name)) = lower(trim(p_name)) and (nif = '' or v_nif = '') limit 1;
  end if;
  if v is null then
    insert into public.erp_parties(name,nif) values (coalesce(nullif(trim(p_name),''),'NIF '||v_nif), v_nif) returning id into v;
  end if;
  update public.erp_parties set is_supplier = is_supplier or p_role = 'supplier', is_customer = is_customer or p_role = 'customer',
    nif = case when nif = '' then v_nif else nif end,
    -- nome provisório (lido só pelo QR) dá lugar ao verdadeiro
    name = case when name = 'NIF '||nif and coalesce(trim(p_name),'') <> '' then trim(p_name) else name end where id = v;
  return v;
end $$;

-- Movimentos de stock de um documento: apaga-se nada, estorna-se.
create function public.erp_reverse_stock(p_purchase uuid, p_sale uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.erp_stock_moves(item_id,warehouse_id,qty,reason,purchase_id,sale_id,notes)
  select item_id, warehouse_id, -sum(qty), 'estorno', p_purchase, p_sale, 'Estorno do documento'
  from public.erp_stock_moves
  where (p_purchase is not null and purchase_id = p_purchase) or (p_sale is not null and sale_id = p_sale)
  group by item_id, warehouse_id having sum(qty) <> 0
$$;

create function public.erp_pay(p_direction text, p_party uuid, p_account uuid, p_date date, p_method text, p_reference text,
  p_allocations jsonb, p_amount numeric, p_receipt text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; a jsonb; v_amt numeric; v_open numeric; v_sum numeric := 0; v_doc uuid; v_ok boolean;
begin
  insert into public.erp_payments(direction,party_id,account_id,date,amount,method,reference,receipt_status)
    values (p_direction,p_party,p_account,coalesce(p_date,current_date),0,coalesce(nullif(p_method,''),'Transferência'),coalesce(p_reference,''),p_receipt)
    returning id into v_id;
  for a in select * from jsonb_array_elements(coalesce(p_allocations,'[]'::jsonb)) loop
    v_doc := (a->>'id')::uuid; v_amt := round((a->>'amount')::numeric,2);
    if p_direction = 'out' then
      select supplier_id = p_party and status in ('por_classificar','lancada') into v_ok from public.erp_purchases where id = v_doc for update;
      v_open := public.erp_purchase_open(v_doc);
    else
      select customer_id = p_party and status = 'emitida' into v_ok from public.erp_sales where id = v_doc for update;
      v_open := public.erp_sale_open(v_doc);
    end if;
    if not coalesce(v_ok,false) then raise exception 'Documento inválido para este pagamento.'; end if;
    if v_amt = 0 or sign(v_amt) <> sign(v_open) or abs(v_amt) > abs(v_open) then
      raise exception 'O valor % excede o que está em aberto (%).', v_amt, v_open; end if;
    insert into public.erp_payment_allocations(payment_id,purchase_id,sale_id,amount)
      values (v_id, case when p_direction='out' then v_doc end, case when p_direction='in' then v_doc end, v_amt);
    v_sum := v_sum + v_amt;
  end loop;
  if v_sum < 0 then raise exception 'As notas de crédito excedem as faturas selecionadas.'; end if;
  if coalesce(p_amount, v_sum) < v_sum then raise exception 'O valor pago é inferior ao distribuído pelas faturas.'; end if;
  if coalesce(p_amount, v_sum) = 0 and v_doc is null then raise exception 'Indique o valor do pagamento.'; end if;
  update public.erp_payments set amount = coalesce(p_amount, v_sum) where id = v_id;
  return v_id;
end $$;

-- ───────────── Compras ─────────────
create function public.erp_save_purchase(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p->>'id')::uuid; v_sup uuid := (p->>'supplier_id')::uuid; v_cc uuid := (p->>'cost_center_id')::uuid;
        v_wh uuid := (p->>'warehouse_id')::uuid; l jsonb; i int := 0; v_issue date := (p->>'issue_date')::date; v_type text := coalesce(p->>'doc_type','FT');
        v_st text;
begin
  perform public.erp_assert_write();
  if v_sup is null then v_sup := public.erp_find_party(p->>'supplier_nif', p->>'supplier_name','supplier'); end if;
  if v_id is not null then
    select status into v_st from public.erp_purchases where id = v_id for update;
    if v_st is null or v_st = 'anulada' then raise exception 'Esta fatura já não pode ser alterada.'; end if;
    if exists (select 1 from public.erp_payment_allocations a join public.erp_payments y on y.id = a.payment_id and not y.cancelled where a.purchase_id = v_id)
      then raise exception 'A fatura já tem pagamentos. Anule-os antes de a alterar.'; end if;
    perform public.erp_reverse_stock(v_id, null);
    delete from public.erp_purchase_lines where purchase_id = v_id;
    update public.erp_purchases set supplier_id=v_sup, doc_type=v_type, number=trim(p->>'number'), atcud=coalesce(p->>'atcud',''),
      issue_date=v_issue, due_date=coalesce((p->>'due_date')::date,v_issue), net=(p->>'net')::numeric, vat=coalesce((p->>'vat')::numeric,0),
      withholding=coalesce((p->>'withholding')::numeric,0), total=(p->>'total')::numeric, reverse_charge=coalesce((p->>'reverse_charge')::boolean,false),
      cost_center_id=v_cc, status=case when v_cc is null then 'por_classificar' else 'lancada' end, warnings='{}', notes=coalesce(p->>'notes','')
      where id = v_id;
  else
    insert into public.erp_purchases(supplier_id,doc_type,number,atcud,issue_date,due_date,net,vat,withholding,total,reverse_charge,cost_center_id,status,source,file_path,notes)
    values (v_sup,v_type,trim(p->>'number'),coalesce(p->>'atcud',''),v_issue,
      coalesce((p->>'due_date')::date, v_issue + (select payment_days from public.erp_parties where id = v_sup)),
      (p->>'net')::numeric,coalesce((p->>'vat')::numeric,0),coalesce((p->>'withholding')::numeric,0),(p->>'total')::numeric,
      coalesce((p->>'reverse_charge')::boolean,false),v_cc,case when v_cc is null then 'por_classificar' else 'lancada' end,
      coalesce(p->>'source','manual'),p->>'file_path',coalesce(p->>'notes',''))
    returning id into v_id;
  end if;
  update public.erp_parties set is_supplier = true where id = v_sup;
  for l in select * from jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) loop
    i := i + 1;
    insert into public.erp_purchase_lines(purchase_id,position,item_id,description,qty,unit_price,vat_rate,net)
    values (v_id,i,(l->>'item_id')::uuid,coalesce(l->>'description',''),coalesce((l->>'qty')::numeric,1),coalesce((l->>'unit_price')::numeric,0),
      coalesce((l->>'vat_rate')::numeric,23),coalesce((l->>'net')::numeric,0));
  end loop;
  if v_wh is not null then
    insert into public.erp_stock_moves(item_id,warehouse_id,qty,reason,unit_cost,purchase_id,cost_center_id,date)
    select x.item_id,v_wh,public.erp_sign(v_type)*x.qty,'compra',x.unit_price,v_id,v_cc,v_issue from public.erp_purchase_lines x
      join public.erp_items it on it.id = x.item_id and it.kind = 'produto' where x.purchase_id = v_id and x.qty > 0;
  end if;
  if v_type in ('FR','FS') and v_cc is not null then perform public.erp_settle_purchase(v_id,(p->>'account_id')::uuid); end if;
  return v_id;
exception when unique_violation then raise exception 'Esta fatura já está lançada para este fornecedor.';
end $$;

-- Faturas-recibo e simplificadas já vêm pagas: o pagamento entra sozinho.
create function public.erp_settle_purchase(p_id uuid, p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.erp_purchases;
begin
  select * into d from public.erp_purchases where id = p_id;
  if public.erp_purchase_open(p_id) > 0 then
    perform public.erp_pay('out',d.supplier_id,p_account,d.issue_date,'Pago no ato',d.number,
      jsonb_build_array(jsonb_build_object('id',p_id,'amount',public.erp_purchase_open(p_id))),null,'nao_aplicavel');
  end if;
end $$;

create function public.erp_classify_purchase(p_id uuid, p_cost_center uuid, p_account uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.erp_purchases;
begin
  perform public.erp_assert_write();
  select * into d from public.erp_purchases where id = p_id for update;
  if d.id is null or d.status not in ('por_classificar','lancada') then raise exception 'Reveja primeiro os dados desta fatura.'; end if;
  if p_cost_center is null then raise exception 'Escolha o centro de custo.'; end if;
  update public.erp_purchases set cost_center_id = p_cost_center, status = 'lancada' where id = p_id;
  if d.doc_type in ('FR','FS') then perform public.erp_settle_purchase(p_id,p_account); end if;
end $$;

create function public.erp_cancel_purchase(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.erp_assert_write();
  if exists (select 1 from public.erp_payment_allocations a join public.erp_payments y on y.id=a.payment_id and not y.cancelled where a.purchase_id = p_id)
    then raise exception 'A fatura tem pagamentos. Anule-os primeiro.'; end if;
  perform public.erp_reverse_stock(p_id,null);
  update public.erp_purchases set status = 'anulada' where id = p_id;
end $$;

-- Entrada automática (e-mail/upload). p.blocking = avisos que obrigam a rever antes de contar para saldos.
create function public.erp_ingest_purchase(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sup uuid; v_id uuid; v_iban text := upper(regexp_replace(coalesce(p->>'iban',''),'\s','','g')); v_known text; v_new boolean;
        v_warn text[] := array(select jsonb_array_elements_text(coalesce(p->'warnings','[]'::jsonb)));
        v_block text[] := array(select jsonb_array_elements_text(coalesce(p->'blocking','[]'::jsonb))); l jsonb; i int := 0;
begin
  perform public.erp_assert_write();
  v_new := not exists (select 1 from public.erp_parties where nif = p->>'supplier_nif' and nif <> '');
  v_sup := public.erp_find_party(p->>'supplier_nif',p->>'supplier_name','supplier');
  select id into v_id from public.erp_purchases where supplier_id = v_sup and doc_type = p->>'doc_type'
    and (number_key = public.erp_doc_key(p->>'number') or (atcud <> '' and atcud = p->>'atcud')) and status <> 'anulada' limit 1;
  if v_id is not null then return jsonb_build_object('result','duplicado','purchase_id',v_id); end if;
  select iban into v_known from public.erp_parties where id = v_sup;
  if v_iban <> '' and v_known <> '' and upper(regexp_replace(v_known,'\s','','g')) <> v_iban then
    v_block := v_block || 'IBAN diferente do habitual deste fornecedor. Confirme por telefone antes de pagar.'::text;
  elsif v_iban <> '' and v_known = '' then
    v_warn := v_warn || ('IBAN na fatura ainda não confirmado na ficha: ' || v_iban);
  end if;
  if v_new then v_warn := v_warn || 'Fornecedor novo, criado automaticamente.'::text; end if;
  insert into public.erp_purchases(supplier_id,doc_type,number,atcud,issue_date,due_date,net,vat,withholding,total,reverse_charge,status,source,file_path,warnings)
  values (v_sup,p->>'doc_type',trim(p->>'number'),coalesce(p->>'atcud',''),(p->>'issue_date')::date,
    coalesce((p->>'due_date')::date,(p->>'issue_date')::date + (select payment_days from public.erp_parties where id = v_sup)),
    (p->>'net')::numeric,(p->>'vat')::numeric,coalesce((p->>'withholding')::numeric,0),(p->>'total')::numeric,coalesce((p->>'reverse_charge')::boolean,false),
    case when cardinality(v_block) > 0 then 'rever' else 'por_classificar' end,coalesce(p->>'source','email'),p->>'file_path',v_block || v_warn)
  returning id into v_id;
  for l in select * from jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) loop
    i := i + 1;
    insert into public.erp_purchase_lines(purchase_id,position,description,qty,unit_price,vat_rate,net)
    values (v_id,i,coalesce(l->>'description',''),coalesce((l->>'qty')::numeric,1),coalesce((l->>'unit_price')::numeric,0),coalesce((l->>'vat_rate')::numeric,0),coalesce((l->>'net')::numeric,0));
  end loop;
  return jsonb_build_object('result',case when cardinality(v_block) > 0 then 'rever' else 'por_classificar' end,'purchase_id',v_id);
end $$;

-- ───────────── Faturação (emitida no EBIZ) ─────────────
create function public.erp_save_sale(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p->>'id')::uuid; l jsonb; i int := 0; v_st text; v_net numeric; v_vat numeric; v_to text := coalesce(p->>'status','rascunho');
begin
  perform public.erp_assert_write();
  if v_to not in ('rascunho','por_emitir') then raise exception 'Estado inválido.'; end if;
  if coalesce(jsonb_array_length(p->'lines'),0) = 0 then raise exception 'Adicione pelo menos uma linha.'; end if;
  if v_id is null then
    insert into public.erp_sales(customer_id) values ((p->>'customer_id')::uuid) returning id into v_id;
  else
    select status into v_st from public.erp_sales where id = v_id for update;
    if v_st is null or v_st not in ('rascunho','por_emitir') then raise exception 'Uma fatura emitida não se altera. Emita uma nota de crédito.'; end if;
    delete from public.erp_sale_lines where sale_id = v_id;
  end if;
  for l in select * from jsonb_array_elements(p->'lines') loop
    i := i + 1;
    insert into public.erp_sale_lines(sale_id,position,item_id,description,qty,unit_price,vat_rate,net)
    values (v_id,i,(l->>'item_id')::uuid,l->>'description',(l->>'qty')::numeric,(l->>'unit_price')::numeric,(l->>'vat_rate')::numeric,
      round((l->>'qty')::numeric*(l->>'unit_price')::numeric,2));
  end loop;
  select sum(n), sum(round(n*r/100,2)) into v_net, v_vat from (select vat_rate r, sum(net) n from public.erp_sale_lines where sale_id = v_id group by vat_rate) x;
  if v_to = 'por_emitir' and coalesce(p->>'vat_exemption','') = '' and exists (select 1 from public.erp_sale_lines where sale_id = v_id and vat_rate = 0)
    then raise exception 'Há linhas sem IVA: indique o motivo de isenção.'; end if;
  update public.erp_sales set customer_id=(p->>'customer_id')::uuid, doc_type=coalesce(p->>'doc_type','FT'), issue_date=(p->>'issue_date')::date,
    due_date=coalesce((p->>'due_date')::date,(p->>'issue_date')::date), net=v_net, vat=v_vat, total=v_net+v_vat, vat_exemption=coalesce(p->>'vat_exemption',''),
    cost_center_id=(p->>'cost_center_id')::uuid, warehouse_id=(p->>'warehouse_id')::uuid, notes=coalesce(p->>'notes',''), status=v_to where id = v_id;
  update public.erp_parties set is_customer = true where id = (p->>'customer_id')::uuid;
  return v_id;
end $$;

create function public.erp_mark_sale_issued(p_id uuid, p_number text, p_atcud text default '', p_date date default null, p_file text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.erp_sales;
begin
  perform public.erp_assert_write();
  select * into d from public.erp_sales where id = p_id for update;
  if d.id is null or d.status <> 'por_emitir' then raise exception 'Esta fatura não está à espera de emissão.'; end if;
  if coalesce(trim(p_number),'') = '' then raise exception 'Indique o número atribuído pelo EBIZ.'; end if;
  update public.erp_sales set number=trim(p_number), atcud=coalesce(p_atcud,''), issue_date=coalesce(p_date,issue_date),
    due_date=greatest(due_date,coalesce(p_date,issue_date)), file_path=coalesce(p_file,file_path), status='emitida' where id = p_id;
  if d.warehouse_id is not null then
    insert into public.erp_stock_moves(item_id,warehouse_id,qty,reason,sale_id,cost_center_id,date)
    select x.item_id,d.warehouse_id,-public.erp_sign(d.doc_type)*x.qty,'venda',p_id,d.cost_center_id,coalesce(p_date,d.issue_date)
      from public.erp_sale_lines x join public.erp_items it on it.id=x.item_id and it.kind='produto' where x.sale_id = p_id;
  end if;
  if d.doc_type in ('FR','FS') and d.total > 0 then
    perform public.erp_pay('in',d.customer_id,null,coalesce(p_date,d.issue_date),'Pago no ato',trim(p_number),
      jsonb_build_array(jsonb_build_object('id',p_id,'amount',d.total)),null,'nao_aplicavel');
  end if;
exception when unique_violation then raise exception 'Já existe uma fatura com o número %.', p_number;
end $$;

create function public.erp_cancel_sale(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.erp_assert_write();
  if exists (select 1 from public.erp_payment_allocations a join public.erp_payments y on y.id=a.payment_id and not y.cancelled where a.sale_id = p_id)
    then raise exception 'A fatura tem recebimentos. Anule-os primeiro.'; end if;
  perform public.erp_reverse_stock(null,p_id);
  update public.erp_sales set status='anulada' where id = p_id;
end $$;

-- Fatura vinda do EBIZ (PDF ou SAF-T): fecha a que estava "por emitir" ou cria-a.
create function public.erp_ingest_sale(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_cus uuid; v_id uuid; v_n int; l jsonb; i int := 0; v_status text;
begin
  perform public.erp_assert_write();
  select id, status into v_id, v_status from public.erp_sales where upper(regexp_replace(number,'\s+','','g')) = upper(regexp_replace(p->>'number','\s+','','g'));
  if v_id is not null then
    if coalesce((p->>'cancelled')::boolean,false) and v_status = 'emitida' then
      if public.erp_sale_open(v_id) = (select public.erp_sign(doc_type)*total from public.erp_sales where id = v_id)
        then perform public.erp_cancel_sale(v_id); return jsonb_build_object('result','anulado','sale_id',v_id); end if;
    end if;
    if p->>'file_path' is not null then update public.erp_sales set file_path = coalesce(file_path,p->>'file_path') where id = v_id; end if;
    return jsonb_build_object('result','duplicado','sale_id',v_id);
  end if;
  v_cus := public.erp_find_party(p->>'customer_nif',p->>'customer_name','customer');
  if not coalesce((p->>'cancelled')::boolean,false) then
    select count(*), min(id::text)::uuid into v_n, v_id from public.erp_sales
      where customer_id = v_cus and status = 'por_emitir' and doc_type = p->>'doc_type' and total = (p->>'total')::numeric;
    if v_n = 1 then
      perform public.erp_mark_sale_issued(v_id,p->>'number',p->>'atcud',(p->>'issue_date')::date,p->>'file_path');
      return jsonb_build_object('result','emitida','sale_id',v_id);
    end if;
  end if;
  insert into public.erp_sales(customer_id,doc_type,number,atcud,issue_date,due_date,net,vat,total,status,source,file_path)
  values (v_cus,p->>'doc_type',trim(p->>'number'),coalesce(p->>'atcud',''),(p->>'issue_date')::date,coalesce((p->>'due_date')::date,(p->>'issue_date')::date),
    (p->>'net')::numeric,(p->>'vat')::numeric,(p->>'total')::numeric,case when coalesce((p->>'cancelled')::boolean,false) then 'anulada' else 'emitida' end,'ebiz',p->>'file_path')
  returning id into v_id;
  for l in select * from jsonb_array_elements(coalesce(p->'lines','[]'::jsonb)) loop
    if coalesce((l->>'qty')::numeric,0) > 0 then i := i + 1;
      insert into public.erp_sale_lines(sale_id,position,description,qty,unit_price,vat_rate,net)
      values (v_id,i,coalesce(l->>'description',''),(l->>'qty')::numeric,coalesce((l->>'unit_price')::numeric,0),coalesce((l->>'vat_rate')::numeric,0),coalesce((l->>'net')::numeric,0));
    end if;
  end loop;
  if p->>'doc_type' in ('FR','FS') and not coalesce((p->>'cancelled')::boolean,false) and (p->>'total')::numeric > 0 then
    perform public.erp_pay('in',v_cus,null,(p->>'issue_date')::date,'Pago no ato',p->>'number',jsonb_build_array(jsonb_build_object('id',v_id,'amount',(p->>'total')::numeric)),null,'nao_aplicavel');
  end if;
  return jsonb_build_object('result','criada','sale_id',v_id);
end $$;

-- ───────────── Tesouraria ─────────────
create function public.erp_register_payment(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform public.erp_assert_write();
  return public.erp_pay(p->>'direction',(p->>'party_id')::uuid,(p->>'account_id')::uuid,(p->>'date')::date,p->>'method',p->>'reference',p->'allocations',
    (p->>'amount')::numeric, case when p->>'direction' = 'in' then 'por_emitir' else 'nao_aplicavel' end);
end $$;

create function public.erp_mark_receipt_issued(p_id uuid, p_number text, p_file text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.erp_assert_write();
  if coalesce(trim(p_number),'') = '' then raise exception 'Indique o número do recibo.'; end if;
  update public.erp_payments set receipt_status='emitido', receipt_number=trim(p_number), receipt_file=coalesce(p_file,receipt_file)
    where id = p_id and receipt_status = 'por_emitir' and not cancelled;
  if not found then raise exception 'Este recebimento não está à espera de recibo.'; end if;
exception when unique_violation then raise exception 'O recibo % já está registado.', p_number;
end $$;

create function public.erp_set_payment_account(p_id uuid, p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.erp_assert_write();
  update public.erp_payments set account_id = p_account where id = p_id and not cancelled;
end $$;

create function public.erp_cancel_payment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.erp_assert_write();
  if exists (select 1 from public.erp_payments where id = p_id and receipt_status = 'emitido')
    and coalesce(auth.role(),'') <> 'service_role' and coalesce(public.erp_role(),'') <> 'admin'
    then raise exception 'Já tem recibo emitido. Anule-o no EBIZ e peça a um administrador.'; end if;
  update public.erp_payments set cancelled = true where id = p_id;
end $$;

-- Recibo vindo do EBIZ: fecha o recebimento pendente ou regista-o sobre as faturas indicadas no recibo.
create function public.erp_ingest_receipt(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_cus uuid; v_id uuid; v_n int; r jsonb; v_sale uuid; v_alloc jsonb := '[]'; v_amt numeric; v_open numeric; v_total numeric := (p->>'total')::numeric;
begin
  perform public.erp_assert_write();
  select id into v_id from public.erp_payments where direction='in' and not cancelled
    and upper(regexp_replace(receipt_number,'\s+','','g')) = upper(regexp_replace(p->>'number','\s+','','g'));
  if v_id is not null then return jsonb_build_object('result','duplicado','payment_id',v_id); end if;
  v_cus := public.erp_find_party(p->>'customer_nif',p->>'customer_name','customer');
  select count(*), min(id::text)::uuid into v_n, v_id from public.erp_payments
    where party_id = v_cus and direction='in' and receipt_status='por_emitir' and not cancelled and amount = v_total;
  if v_n = 1 then
    perform public.erp_mark_receipt_issued(v_id,p->>'number',p->>'file_path');
    return jsonb_build_object('result','emitido','payment_id',v_id);
  elsif v_n > 1 then
    return jsonb_build_object('result','ambiguo');
  end if;
  for r in select * from jsonb_array_elements(coalesce(p->'references','[]'::jsonb)) loop
    select id into v_sale from public.erp_sales where status='emitida' and customer_id = v_cus
      and upper(regexp_replace(number,'\s+','','g')) = upper(regexp_replace(r->>'number','\s+','','g'));
    if v_sale is null then return jsonb_build_object('result','sem_fatura','detail',r->>'number'); end if;
    v_open := public.erp_sale_open(v_sale); v_amt := (r->>'amount')::numeric;
    if v_open = 0 or v_amt = 0 then continue; end if;
    if sign(v_amt) <> sign(v_open) then v_amt := -v_amt; end if;
    if abs(v_amt) > abs(v_open) then return jsonb_build_object('result','excede','detail',r->>'number'); end if;
    v_alloc := v_alloc || jsonb_build_object('id',v_sale,'amount',v_amt);
  end loop;
  -- Sem fatura identificada não se inventa um adiantamento: fica para associar à mão.
  if v_alloc = '[]'::jsonb then return jsonb_build_object('result','sem_fatura'); end if;
  v_id := public.erp_pay('in',v_cus,null,(p->>'date')::date,p->>'method',p->>'number',v_alloc,v_total,'por_emitir');
  perform public.erp_mark_receipt_issued(v_id,p->>'number',p->>'file_path');
  return jsonb_build_object('result','criado','payment_id',v_id);
end $$;

-- ───────────── Encomendas e stock ─────────────
create function public.erp_save_order(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p->>'id')::uuid; l jsonb; i int := 0; v_year text := to_char(current_date,'YYYY'); v_seq int; v_net numeric; v_vat numeric;
begin
  perform public.erp_assert_write();
  if coalesce(jsonb_array_length(p->'lines'),0) = 0 then raise exception 'Adicione pelo menos uma linha.'; end if;
  if v_id is null then
    perform pg_advisory_xact_lock(hashtext('erp_orders'));
    select coalesce(max(split_part(number,'/',2)::int),0)+1 into v_seq from public.erp_orders where number like 'NE '||v_year||'/%';
    insert into public.erp_orders(number,supplier_id) values ('NE '||v_year||'/'||v_seq,(p->>'supplier_id')::uuid) returning id into v_id;
  else
    if not exists (select 1 from public.erp_orders where id = v_id and status = 'rascunho') then raise exception 'Só se alteram encomendas em rascunho.'; end if;
    delete from public.erp_order_lines where order_id = v_id;
  end if;
  for l in select * from jsonb_array_elements(p->'lines') loop
    i := i + 1;
    insert into public.erp_order_lines(order_id,position,item_id,description,qty,unit_price,vat_rate,net)
    values (v_id,i,(l->>'item_id')::uuid,l->>'description',(l->>'qty')::numeric,coalesce((l->>'unit_price')::numeric,0),coalesce((l->>'vat_rate')::numeric,23),
      round((l->>'qty')::numeric*coalesce((l->>'unit_price')::numeric,0),2));
  end loop;
  select sum(n), sum(round(n*r/100,2)) into v_net, v_vat from (select vat_rate r, sum(net) n from public.erp_order_lines where order_id = v_id group by vat_rate) x;
  update public.erp_orders set supplier_id=(p->>'supplier_id')::uuid, cost_center_id=(p->>'cost_center_id')::uuid, date=coalesce((p->>'date')::date,current_date),
    expected_date=(p->>'expected_date')::date, delivery_address=coalesce(p->>'delivery_address',''), notes=coalesce(p->>'notes',''), net=v_net, vat=v_vat, total=v_net+v_vat where id = v_id;
  update public.erp_parties set is_supplier = true where id = (p->>'supplier_id')::uuid;
  return v_id;
end $$;

create function public.erp_set_order_status(p_id uuid, p_status text, p_sent_to text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.erp_assert_write();
  if p_status = 'enviada' then
    update public.erp_orders set status = case when status='rascunho' then 'enviada' else status end, sent_at = now(), sent_to = p_sent_to
      where id = p_id and status in ('rascunho','enviada','parcial');
  elsif p_status = 'cancelada' then update public.erp_orders set status='cancelada' where id = p_id and status in ('rascunho','enviada');
  else raise exception 'Estado inválido.'; end if;
  if not found then raise exception 'A encomenda não permite esta operação.'; end if;
end $$;

create function public.erp_receive_order(p_id uuid, p_warehouse uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.erp_orders; l jsonb; x public.erp_order_lines; q numeric;
begin
  perform public.erp_assert_write();
  select * into o from public.erp_orders where id = p_id for update;
  if o.id is null or o.status not in ('enviada','parcial') then raise exception 'Só se recebem encomendas enviadas.'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    q := (l->>'qty')::numeric; continue when coalesce(q,0) = 0;
    select * into x from public.erp_order_lines where id = (l->>'line_id')::uuid and order_id = p_id;
    if x.id is null or q < 0 or x.received + q > x.qty then raise exception 'Quantidade recebida inválida em "%".', x.description; end if;
    update public.erp_order_lines set received = received + q where id = x.id;
    if exists (select 1 from public.erp_items where id = x.item_id and kind = 'produto') then
      if p_warehouse is null then raise exception 'Escolha o armazém.'; end if;
      insert into public.erp_stock_moves(item_id,warehouse_id,qty,reason,unit_cost,order_id,cost_center_id) values (x.item_id,p_warehouse,q,'rececao',x.unit_price,p_id,o.cost_center_id);
    end if;
  end loop;
  update public.erp_orders set status = case when exists (select 1 from public.erp_order_lines where order_id = p_id and received < qty)
    then case when exists (select 1 from public.erp_order_lines where order_id = p_id and received > 0) then 'parcial' else status end else 'recebida' end where id = p_id;
end $$;

create function public.erp_move_stock(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare q numeric := (p->>'qty')::numeric; r text := p->>'reason'; it uuid := (p->>'item_id')::uuid; w uuid := (p->>'warehouse_id')::uuid; t uuid := (p->>'to_warehouse_id')::uuid; h numeric;
begin
  perform public.erp_assert_write();
  if r not in ('acerto','consumo','transferencia') then raise exception 'Tipo de movimento inválido.'; end if;
  if not exists (select 1 from public.erp_items where id = it and kind = 'produto') then raise exception 'Serviços não têm stock.'; end if;
  perform 1 from public.erp_items where id = it for update;
  if r <> 'acerto' then
    if q <= 0 then raise exception 'Indique uma quantidade positiva.'; end if;
    select coalesce(sum(qty),0) into h from public.erp_stock_moves where item_id = it and warehouse_id = w;
    if h < q then raise exception 'Só existem % em armazém.', trim_scale(h); end if;
  end if;
  if r = 'transferencia' and (t is null or t = w) then raise exception 'Escolha um armazém de destino diferente.'; end if;
  insert into public.erp_stock_moves(item_id,warehouse_id,qty,reason,cost_center_id,notes)
    values (it,w,case when r='acerto' then q else -q end,r,(p->>'cost_center_id')::uuid,coalesce(p->>'notes',''));
  if r = 'transferencia' then insert into public.erp_stock_moves(item_id,warehouse_id,qty,reason,notes) values (it,t,q,r,coalesce(p->>'notes','')); end if;
end $$;

-- ───────────── Vistas ─────────────
create view public.erp_v_purchases with (security_invoker = true) as
select d.*, s.name supplier_name, s.nif supplier_nif, c.name cost_center_name,
  public.erp_sign(d.doc_type)*d.total signed_total, public.erp_sign(d.doc_type)*d.net signed_net, public.erp_sign(d.doc_type)*d.vat signed_vat,
  case when d.status in ('por_classificar','lancada') then public.erp_sign(d.doc_type)*d.total - coalesce(p.paid,0) else 0 end open_amount,
  (select x.cost_center_id from public.erp_purchases x where x.supplier_id = d.supplier_id and x.status='lancada' and x.id <> d.id
     order by x.issue_date desc, x.created_at desc limit 1) suggested_cost_center
from public.erp_purchases d join public.erp_parties s on s.id = d.supplier_id left join public.erp_cost_centers c on c.id = d.cost_center_id
left join (select a.purchase_id, sum(a.amount) paid from public.erp_payment_allocations a join public.erp_payments y on y.id=a.payment_id and not y.cancelled group by 1) p on p.purchase_id = d.id;

create view public.erp_v_sales with (security_invoker = true) as
select d.*, s.name customer_name, s.nif customer_nif, c.name cost_center_name,
  public.erp_sign(d.doc_type)*d.total signed_total, public.erp_sign(d.doc_type)*d.net signed_net, public.erp_sign(d.doc_type)*d.vat signed_vat,
  case when d.status = 'emitida' then public.erp_sign(d.doc_type)*d.total - coalesce(p.paid,0) else 0 end open_amount
from public.erp_sales d join public.erp_parties s on s.id = d.customer_id left join public.erp_cost_centers c on c.id = d.cost_center_id
left join (select a.sale_id, sum(a.amount) paid from public.erp_payment_allocations a join public.erp_payments y on y.id=a.payment_id and not y.cancelled group by 1) p on p.sale_id = d.id;

create view public.erp_v_payments with (security_invoker = true) as
select y.*, s.name party_name, k.name account_name,
  (select string_agg(coalesce(b.number,v.number), ', ') from public.erp_payment_allocations a left join public.erp_purchases b on b.id=a.purchase_id
     left join public.erp_sales v on v.id=a.sale_id where a.payment_id = y.id) documents
from public.erp_payments y join public.erp_parties s on s.id=y.party_id left join public.erp_accounts k on k.id=y.account_id;

-- Conta corrente. debit aumenta o que o cliente nos deve / reduz o que devemos ao fornecedor.
create view public.erp_v_ledger with (security_invoker = true) as
select id, customer_id party_id, 'cliente' side, issue_date date, doc_type kind, number doc, greatest(signed_total,0) debit, greatest(-signed_total,0) credit, created_at
  from public.erp_v_sales where status='emitida'
union all select id, supplier_id, 'fornecedor', issue_date, doc_type, number, greatest(-signed_total,0), greatest(signed_total,0), created_at
  from public.erp_v_purchases where status in ('por_classificar','lancada')
union all select id, party_id, case when direction='in' then 'cliente' else 'fornecedor' end, date, case when direction='in' then 'Recebimento' else 'Pagamento' end,
  coalesce(receipt_number,nullif(reference,''),method), case when direction='out' then amount else 0 end, case when direction='in' then amount else 0 end, created_at
  from public.erp_payments where not cancelled;

create view public.erp_v_stock with (security_invoker = true) as
select i.id item_id, i.sku, i.name, i.unit, i.min_stock, i.cost_price, m.warehouse_id, w.name warehouse_name, coalesce(sum(m.qty),0) qty
from public.erp_items i left join public.erp_stock_moves m on m.item_id=i.id left join public.erp_warehouses w on w.id=m.warehouse_id
where i.kind='produto' group by i.id, m.warehouse_id, w.name;

create view public.erp_v_stock_moves with (security_invoker = true) as
select m.*, i.name item_name, i.unit, w.name warehouse_name, coalesce(p.number,s.number,o.number,m.notes) doc
from public.erp_stock_moves m join public.erp_items i on i.id=m.item_id join public.erp_warehouses w on w.id=m.warehouse_id
left join public.erp_purchases p on p.id=m.purchase_id left join public.erp_sales s on s.id=m.sale_id left join public.erp_orders o on o.id=m.order_id;

create view public.erp_v_accounts with (security_invoker = true) as
select k.*, k.opening_balance + coalesce((select sum(case when direction='in' then amount else -amount end) from public.erp_payments y where y.account_id=k.id and not cancelled),0) balance
from public.erp_accounts k;

create view public.erp_v_orders with (security_invoker = true) as
select o.*, s.name supplier_name, s.email supplier_email, c.name cost_center_name
from public.erp_orders o join public.erp_parties s on s.id=o.supplier_id left join public.erp_cost_centers c on c.id=o.cost_center_id;

-- ───────────── Permissões ─────────────
do $$ declare r record; begin
  for r in select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'erp\_%' and c.relkind in ('r','v') loop
    execute format('revoke all on public.%I from public, anon, authenticated', r.relname);
    execute format('grant select on public.%I to authenticated', r.relname);
    execute format('grant all on public.%I to service_role', r.relname);
    if r.relkind = 'r' then
      execute format('alter table public.%I enable row level security', r.relname);
      if r.relname in ('erp_invites','erp_audit') then
        execute format('create policy "admin lê" on public.%I for select to authenticated using (public.erp_role() = ''admin'')', r.relname);
      else
        execute format('create policy "membros leem" on public.%I for select to authenticated using (public.erp_role() is not null)', r.relname);
      end if;
      if r.relname in ('erp_cost_centers','erp_parties','erp_items','erp_warehouses','erp_accounts') then
        execute format('grant insert, update on public.%I to authenticated', r.relname);
        execute format('create policy "gestores inserem" on public.%I for insert to authenticated with check (public.erp_can_write())', r.relname);
        execute format('create policy "gestores alteram" on public.%I for update to authenticated using (public.erp_can_write()) with check (public.erp_can_write())', r.relname);
      elsif r.relname in ('erp_settings','erp_members','erp_invites') then
        execute format('grant insert, update, delete on public.%I to authenticated', r.relname);
        execute format('create policy "admin gere" on public.%I for all to authenticated using (public.erp_role() = ''admin'') with check (public.erp_role() = ''admin'')', r.relname);
      end if;
    end if;
  end loop;
  for r in select p.oid::regprocedure::text sig, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'erp\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
    -- as internas (erp_pay, erp_find_party, ...) ficam fora do alcance do browser
    if r.proname not in ('erp_pay','erp_find_party','erp_reverse_stock','erp_settle_purchase','erp_audit_row','erp_purchase_open','erp_sale_open') then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;

-- ───────────── Ficheiros (privados) ─────────────
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('erp-docs','erp-docs',false,20971520,array['application/pdf','image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy "erp membros leem ficheiros" on storage.objects for select to authenticated using (bucket_id='erp-docs' and public.erp_role() is not null);
create policy "erp gestores carregam ficheiros" on storage.objects for insert to authenticated with check (bucket_id='erp-docs' and public.erp_can_write());

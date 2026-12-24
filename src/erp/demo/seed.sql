-- Dados fictícios.
update erp_settings set company_name='Empresa Exemplo, Lda', company_nif='500000000', company_address='Rua do Exemplo 1, 2560-000 Torres Vedras', company_email='geral@exemplo.pt', inbox_address='faturas@exemplo.pt', allowed_senders='{geral@exemplo.pt}';
insert into erp_cost_centers(name,budget) values ('Moradia Norte',180000),('Lote 12',90000),('Edifício Atlântico',420000),('Estrutura',null);
insert into erp_accounts(name,opening_balance) values ('Banco principal',48200),('Caixa',350);
insert into erp_warehouses(name) values ('Armazém central'),('Obra Moradia Norte');
insert into erp_parties(name,nif,email,payment_days,is_supplier) values ('Betões do Oeste, SA','501234560','encomendas@betoes.exemplo',30,true),('Ferragens Lima, Lda','502345679','geral@lima.exemplo',30,true),('Topografia Silva','203456780','',0,true),('Energia Costa','504567891','',15,true);
insert into erp_parties(name,nif,payment_days,is_customer) values ('Promotora Atlântico, Lda','505678902',30,true),('Família Marques','206789013',15,true);
insert into erp_items(sku,name,kind,unit,cost_price,sale_price,min_stock) values ('CIM-25','Cimento 25 kg','produto','saco',4.2,6,80),('TIJ-11','Tijolo 30x20x11','produto','un',0.28,0.45,1000),('ACO-12','Varão aço 12 mm','produto','m',1.1,1.8,300),('SRV-ACO','Acompanhamento de obra','servico','mês',0,2500,0);
do $$ declare i int; s uuid; c uuid; v uuid; n numeric; r jsonb; d date; begin
  for i in 0..34 loop
    d := current_date - (i*11);
    select id into s from erp_parties where is_supplier order by nif offset i%4 limit 1;
    select id into c from erp_cost_centers order by name offset (i*3)%4 limit 1;
    n := round((380 + (i*937)%6200)::numeric,2);
    r := erp_ingest_purchase(jsonb_build_object('supplier_nif',(select nif from erp_parties where id=s),'supplier_name','x','doc_type','FT','number','FT 2026/'||(900-i),'issue_date',d,'net',n,'vat',round(n*0.23,2),'total',n+round(n*0.23,2),
      'lines',jsonb_build_array(jsonb_build_object('description','Materiais diversos','qty',1,'unit_price',n,'vat_rate',23,'net',n)),
      'blocking',case when i=1 then '["IBAN diferente do habitual deste fornecedor. Confirme por telefone antes de pagar."]'::jsonb else '[]'::jsonb end));
    if i > 3 then perform erp_classify_purchase((r->>'purchase_id')::uuid,c); end if;
    if i > 6 then perform erp_register_payment(jsonb_build_object('direction','out','party_id',s,'account_id',(select id from erp_accounts order by name limit 1),'date',least(d+30,current_date),'allocations',jsonb_build_array(jsonb_build_object('id',r->>'purchase_id','amount',n+round(n*0.23,2))))); end if;
  end loop;
  for i in 0..13 loop
    d := current_date - (i*26);
    select id into s from erp_parties where is_customer order by nif offset i%2 limit 1;
    select id into c from erp_cost_centers order by name offset i%3 limit 1;
    n := 6500 + (i*2310)%9000;
    v := erp_save_sale(jsonb_build_object('customer_id',s,'issue_date',d,'due_date',d+30,'cost_center_id',c,'status','por_emitir','lines',jsonb_build_array(jsonb_build_object('description','Auto de medição nº '||(14-i),'qty',1,'unit_price',n,'vat_rate',23))));
    if i > 0 then perform erp_mark_sale_issued(v,'FT F26/'||(30-i),'EXEMPLO-'||(30-i));
      if i > 2 then perform erp_register_payment(jsonb_build_object('direction','in','party_id',s,'account_id',(select id from erp_accounts order by name limit 1),'date',d+28,'allocations',jsonb_build_array(jsonb_build_object('id',v,'amount',round(n*1.23,2))))); end if;
    end if;
  end loop;
  update erp_payments set receipt_status='emitido', receipt_number='RE R26/'||x.k from (select id, row_number() over (order by date) k from erp_payments where direction='in') x where x.id=erp_payments.id and x.k < 11;
  insert into erp_stock_moves(item_id,warehouse_id,qty,reason,notes) select it.id, w.id, case it.sku when 'CIM-25' then 60 when 'TIJ-11' then 4200 else 750 end,'acerto','Inventário inicial' from erp_items it, erp_warehouses w where it.kind='produto' and w.name='Armazém central';
  select id into s from erp_parties where nif='501234560'; select id into c from erp_cost_centers where name='Moradia Norte';
  v := erp_save_order(jsonb_build_object('supplier_id',s,'cost_center_id',c,'expected_date',current_date+5,'delivery_address','Obra Moradia Norte','lines',jsonb_build_array(jsonb_build_object('item_id',(select id from erp_items where sku='CIM-25'),'description','Cimento 25 kg','qty',120,'unit_price',4.2,'vat_rate',23))));
  perform erp_set_order_status(v,'enviada','encomendas@betoes.exemplo');
  insert into erp_inbox(message_key,sender,subject,file_name,status,detail,purchase_id) select 'd'||row_number() over (), 'geral@exemplo.pt','Fwd: Fatura '||number,'fatura.pdf','processado','Lançada em compras',id from erp_purchases order by issue_date desc limit 4;
  insert into erp_inbox(message_key,sender,subject,file_name,status,detail) values ('dx','desconhecido@fora.exemplo','Fatura urgente','fatura.pdf','bloqueado','Remetente não autorizado.');
end $$;

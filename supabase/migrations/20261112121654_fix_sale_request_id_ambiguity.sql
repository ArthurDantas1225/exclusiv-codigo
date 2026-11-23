create or replace function public.sale_with_promotions(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  result jsonb;
  prior_result jsonb;
  v_request_id uuid := (p->>'request_id')::uuid;
  v_sale_id uuid;
  v_organization_id uuid;
  promo bigint := coalesce((p->>'promotion_discount')::bigint, 0);
  manual bigint;
  gross bigint;
  sale_discount bigint;
  version_now bigint := 0;
  config jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
  if v_request_id is null then raise exception 'Chave de operação obrigatória'; end if;
  select k.result into prior_result from public.operation_keys k where k.organization_id = public.my_org() and k.request_id = v_request_id;
  if found then return prior_result; end if;
  manual := coalesce((p->>'manual_discount')::bigint, (p->>'discount')::bigint - promo);
  if promo < 0 or manual < 0 or promo + manual <> (p->>'discount')::bigint then raise exception 'Descontos inválidos'; end if;
  if coalesce(p->>'promotion_source', 'app') = 'app' then
    select coalesce(a.value::jsonb, '{}'::jsonb) into config from public.app_settings a where a.organization_id = public.my_org() and a.key = 'promotions';
    version_now := coalesce((config->>'version')::bigint, 0);
    if coalesce((p->>'promotion_version')::bigint, 0) <> version_now then raise exception 'Promoções atualizadas. Recarregue a venda.'; end if;
    if exists (
      select 1 from jsonb_array_elements_text(coalesce(p->'promotion_campaign_ids', '[]'::jsonb)) requested(id)
      where not exists (
        select 1 from jsonb_array_elements(coalesce(config->'campaigns', '[]'::jsonb)) campaign
        where campaign->>'id' = requested.id and coalesce((campaign->>'active')::boolean, false)
          and coalesce(campaign->'channels', '[]'::jsonb) ? 'app'
      )
    ) then raise exception 'Promoção não está ativa'; end if;
  end if;
  result := public.command('sale', p);
  v_sale_id := (result->>'id')::uuid;
  v_organization_id := public.my_org();
  select s.gross, s.discount into gross, sale_discount from public.sales s where s.id = v_sale_id and s.organization_id = v_organization_id;
  if v_sale_id is null or gross is null or promo + manual > gross or sale_discount <> promo + manual then raise exception 'Desconto excede o subtotal'; end if;
  insert into public.sale_promotion_details(organization_id, sale_id, promotion_discount, manual_discount, promotion_version, campaign_ids, source)
  values (v_organization_id, v_sale_id, promo, manual, coalesce((p->>'promotion_version')::bigint, 0),
    array(select jsonb_array_elements_text(coalesce(p->'promotion_campaign_ids', '[]'::jsonb))), coalesce(p->>'promotion_source', 'app'))
  on conflict (organization_id, sale_id) do nothing;
  return result;
end;
$$;

revoke all on function public.sale_with_promotions(jsonb) from public, anon;
grant execute on function public.sale_with_promotions(jsonb) to authenticated;

CREATE OR REPLACE FUNCTION public.export_order_to_consignment(
  _order_id uuid, _partner_id uuid, _notes text, _actor uuid, _prices jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  order_row public.orders;
  partner_row public.consignment_partners;
  price_entry record;
  supply numeric;
  suggested numeric;
  merged jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _actor AND role IN ('admin','seller')) THEN
    RAISE EXCEPTION 'Acesso restrito à equipe.';
  END IF;
  SELECT * INTO order_row FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF order_row.id IS NULL THEN RAISE EXCEPTION 'Pedido não encontrado.'; END IF;
  IF order_row.status = 'cancelado' THEN RAISE EXCEPTION 'Pedidos cancelados não podem ser exportados.'; END IF;
  IF order_row.consignment_shipment_id IS NOT NULL THEN RAISE EXCEPTION 'Este pedido já foi exportado para a consignação.'; END IF;
  SELECT * INTO partner_row FROM public.consignment_partners WHERE id = _partner_id FOR UPDATE;
  IF partner_row.id IS NULL OR NOT partner_row.enabled OR partner_row.blocked THEN
    RAISE EXCEPTION 'Cliente não habilitado ou bloqueado para consignação.';
  END IF;
  IF _prices IS NULL OR jsonb_typeof(_prices) <> 'object' THEN RAISE EXCEPTION 'Preços de fornecimento inválidos.'; END IF;
  merged := COALESCE(partner_row.prices, '{}'::jsonb);
  FOR price_entry IN SELECT key, value FROM jsonb_each(_prices) LOOP
    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = _order_id AND product_id::text = price_entry.key) THEN
      RAISE EXCEPTION 'Preço informado para produto fora do pedido.';
    END IF;
    IF jsonb_typeof(price_entry.value) <> 'number' THEN RAISE EXCEPTION 'Preço de fornecimento inválido.'; END IF;
    supply := price_entry.value::text::numeric;
    IF supply <= 0 OR supply > 100000000 OR supply <> round(supply, 2) THEN RAISE EXCEPTION 'Informe um preço de fornecimento positivo com até duas casas decimais.'; END IF;
    SELECT unit_price INTO suggested FROM public.order_items WHERE order_id = _order_id AND product_id::text = price_entry.key ORDER BY created_at, id LIMIT 1;
    merged := jsonb_set(merged, ARRAY[price_entry.key], jsonb_build_object('supply', supply, 'suggested', COALESCE(partner_row.prices -> price_entry.key -> 'suggested', to_jsonb(suggested))));
  END LOOP;
  UPDATE public.consignment_partners SET prices = merged, updated_at = now() WHERE id = _partner_id;
  RETURN public.export_order_to_consignment(_order_id, _partner_id, _notes, _actor);
END;
$$;
REVOKE ALL ON FUNCTION public.export_order_to_consignment(uuid,uuid,text,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.export_order_to_consignment(uuid,uuid,text,uuid,jsonb) TO service_role;
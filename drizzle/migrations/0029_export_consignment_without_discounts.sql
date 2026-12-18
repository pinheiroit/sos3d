CREATE OR REPLACE FUNCTION public.export_order_to_consignment(_order_id uuid, _partner_id uuid, _notes text, _actor uuid, _prices jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  order_row public.orders;
  partner_row public.consignment_partners;
  shipment_row public.consignment_shipments;
  consignment_item public.consignment_items;
  order_item public.order_items;
  sale_price numeric;
  total numeric := 0;
  item_count integer := 0;
  staff boolean;
BEGIN
  SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id = _actor AND role IN ('admin', 'seller')) INTO staff;
  IF NOT staff THEN RAISE EXCEPTION 'Acesso restrito à equipe.'; END IF;
  SELECT * INTO order_row FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF order_row.id IS NULL THEN RAISE EXCEPTION 'Pedido não encontrado.'; END IF;
  IF order_row.status = 'cancelado' THEN RAISE EXCEPTION 'Pedidos cancelados não podem ser exportados.'; END IF;
  IF order_row.consignment_shipment_id IS NOT NULL THEN RAISE EXCEPTION 'Este pedido já foi exportado para a consignação.'; END IF;
  SELECT * INTO partner_row FROM public.consignment_partners WHERE id = _partner_id FOR UPDATE;
  IF partner_row.id IS NULL OR NOT partner_row.enabled OR partner_row.blocked THEN RAISE EXCEPTION 'Cliente não habilitado ou bloqueado para consignação.'; END IF;
  -- Lock catalog rows in a stable order so preview-independent prices remain consistent in this transaction.
  PERFORM p.id FROM public.products p WHERE p.id IN (SELECT oi.product_id FROM public.order_items oi WHERE oi.order_id = _order_id) ORDER BY p.id FOR SHARE;
  FOR order_item IN SELECT * FROM public.order_items WHERE order_id = _order_id ORDER BY created_at, id LOOP
    item_count := item_count + 1;
    IF order_item.product_id IS NULL THEN RAISE EXCEPTION 'O item % não está vinculado a um produto do catálogo.', order_item.product_name; END IF;
    IF order_item.qty <= 0 THEN RAISE EXCEPTION 'O item % possui quantidade inválida.', order_item.product_name; END IF;
    SELECT p.price INTO sale_price FROM public.products p WHERE p.id = order_item.product_id;
    IF sale_price IS NULL OR sale_price <= 0 OR sale_price > 100000000 OR sale_price <> round(sale_price, 2) THEN RAISE EXCEPTION 'O item % não possui um preço normal válido no catálogo.', order_item.product_name; END IF;
    total := total + order_item.qty * sale_price;
  END LOOP;
  IF item_count = 0 THEN RAISE EXCEPTION 'O pedido não possui itens para exportar.'; END IF;
  INSERT INTO public.consignment_shipments(partner_id, status, notes, created_by, dispatched_at, received_at)
  VALUES(partner_row.id, 'recebida', concat_ws(E'\n', 'Pedido ' || order_row.reference || ' exportado sem descontos, pelo preço normal do catálogo; estoque já baixado no pedido original.', NULLIF(_notes, '')), _actor, order_row.created_at, now()) RETURNING * INTO shipment_row;
  FOR order_item IN SELECT * FROM public.order_items WHERE order_id = _order_id ORDER BY created_at, id LOOP
    SELECT p.price INTO sale_price FROM public.products p WHERE p.id = order_item.product_id;
    INSERT INTO public.consignment_items(shipment_id, product_id, product_name, qty, supply_price, suggested_price, sold_qty)
    VALUES(shipment_row.id, order_item.product_id, order_item.product_name, order_item.qty, sale_price, sale_price, order_item.qty) RETURNING * INTO consignment_item;
    INSERT INTO public.consignment_sales(item_id, qty, supply_price, sold_on, mode, notes, created_by)
    VALUES(consignment_item.id, order_item.qty, sale_price, (order_row.created_at AT TIME ZONE 'America/Rio_Branco')::date, 'individual', 'Pedido ' || order_row.reference || ' · exportado pelo preço normal, sem descontos', _actor);
  END LOOP;
  UPDATE public.orders SET consignment_shipment_id = shipment_row.id, notes = concat_ws(E'\n', NULLIF(order_row.notes, ''), 'Exportado para consignação sem descontos: remessa ' || shipment_row.number || '.') WHERE id = order_row.id;
  INSERT INTO public.consignment_events(partner_id, action, entity_id, details, actor_id)
  VALUES(partner_row.id, 'order_exported', shipment_row.id, jsonb_build_object('orderId', order_row.id, 'reference', order_row.reference, 'shipmentNumber', shipment_row.number, 'total', total, 'items', item_count, 'pricing', 'normal_catalog_without_discounts'), _actor);
  RETURN jsonb_build_object('id', shipment_row.id, 'shipmentId', shipment_row.id, 'number', shipment_row.number, 'total', total, 'saleCount', item_count);
END;
$$;
COMMENT ON FUNCTION public.export_order_to_consignment(uuid,uuid,text,uuid,jsonb) IS 'Exports at normal current catalog prices, ignoring all order discounts. _prices is deprecated and ignored.';
COMMENT ON COLUMN public.consignment_partners.prices IS 'DEPRECATED: shipments and order exports use normal catalog prices without discounts.';
REVOKE ALL ON FUNCTION public.export_order_to_consignment(uuid,uuid,text,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.export_order_to_consignment(uuid,uuid,text,uuid,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.export_order_to_consignment(_order_id uuid, _partner_id uuid, _notes text, _actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN public.export_order_to_consignment(_order_id, _partner_id, _notes, _actor, '{}'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.export_order_to_consignment(uuid,uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.export_order_to_consignment(uuid,uuid,text,uuid) TO service_role;
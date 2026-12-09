DO $migration$
DECLARE
  definition text;
  old_statement text := 'UPDATE public.products SET stock = stock + v_quantity, updated_at = now() WHERE id = v_product_id;';
BEGIN
  SELECT pg_get_functiondef('public.process_nfe_stock_entry(jsonb,jsonb)'::regprocedure) INTO definition;
  IF position(old_statement IN definition) = 0 THEN
    RAISE EXCEPTION 'Não foi possível localizar a atualização de estoque existente.';
  END IF;
  definition := replace(definition, old_statement, $replacement$
      IF v_item->>'salePrice' IS NOT NULL AND (
        (v_item->>'salePrice')::numeric < 0 OR
        (v_item->>'salePrice')::numeric > 10000000 OR
        (v_item->>'salePrice')::numeric::text IN ('NaN', 'Infinity', '-Infinity')
      ) THEN RAISE EXCEPTION 'Preço de venda inválido.'; END IF;
      UPDATE public.products
      SET stock = stock + v_quantity,
          price = COALESCE((v_item->>'salePrice')::numeric, price),
          updated_at = now()
      WHERE id = v_product_id;
  $replacement$);
  EXECUTE definition;
END;
$migration$;
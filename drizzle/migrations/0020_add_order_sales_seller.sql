ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS seller_id uuid,
  ADD COLUMN IF NOT EXISTS seller_name text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS orders_seller_created_idx
  ON public.orders (seller_id, created_at DESC);

COMMENT ON COLUMN public.orders.seller_id IS 'Usuário da equipe que registrou a venda; distinto do vendedor responsável pela separação.';
COMMENT ON COLUMN public.orders.seller_name IS 'Nome do vendedor no momento do registro da venda, preservado no histórico.';
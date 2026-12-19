CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','aprovado','recusado')),
  customer_id uuid,
  user_id uuid,
  customer_name text NOT NULL DEFAULT '',
  customer jsonb NOT NULL DEFAULT '{}'::jsonb,
  payment_method text NOT NULL,
  installment_months integer,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric NOT NULL DEFAULT 0,
  shipping numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  manual_discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  notes text NOT NULL DEFAULT '',
  validity_days integer NOT NULL CHECK (validity_days BETWEEN 1 AND 365),
  valid_until date NOT NULL,
  seller_id uuid,
  seller_name text NOT NULL DEFAULT '',
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  order_reference text,
  decided_at timestamptz,
  decided_by uuid,
  decision_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.quotes TO service_role;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
CREATE INDEX quotes_created_at_idx ON public.quotes (created_at DESC, id);
CREATE INDEX quotes_status_idx ON public.quotes (status);
CREATE INDEX quotes_order_id_idx ON public.quotes (order_id);
CREATE TRIGGER quotes_set_updated_at BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
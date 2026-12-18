ALTER TABLE public.customers
  ADD COLUMN active boolean NOT NULL DEFAULT true;

CREATE INDEX customers_active_idx ON public.customers (active);
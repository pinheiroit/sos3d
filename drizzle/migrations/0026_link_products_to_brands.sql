CREATE OR REPLACE FUNCTION public.brand_key(_name text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT lower(regexp_replace(coalesce(_name, ''), '[^a-zA-Z0-9]', '', 'g'))
$$;

INSERT INTO public.partner_brands (name, sort_order, active)
SELECT v.name, 100 + v.ord, false
FROM (VALUES ('3DLAB',1),('Polymaker',2),('SOS.3D',3),('X-Full',4),('Carbografite',5),('Cotrin',6),('Geco',7),('Paralelo',8)) AS v(name, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM public.partner_brands b WHERE public.brand_key(b.name) = public.brand_key(v.name)
);

ALTER TABLE public.products
  ADD COLUMN brand_id uuid REFERENCES public.partner_brands(id) ON DELETE RESTRICT;
CREATE INDEX products_brand_id_idx ON public.products (brand_id);

UPDATE public.products p
SET brand_id = b.id, brand = b.name
FROM public.partner_brands b
WHERE public.brand_key(b.name) = CASE public.brand_key(p.brand)
  WHEN 'voolt' THEN 'voolt3d'
  WHEN 'sos' THEN 'sos3d'
  ELSE public.brand_key(p.brand)
END;

CREATE UNIQUE INDEX partner_brands_name_key_idx ON public.partner_brands (public.brand_key(name));

CREATE OR REPLACE FUNCTION public.products_sync_brand()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  _match record;
BEGIN
  IF NEW.brand_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.brand_id IS DISTINCT FROM OLD.brand_id OR NEW.brand IS NOT DISTINCT FROM OLD.brand) THEN
    SELECT name INTO _match FROM public.partner_brands WHERE id = NEW.brand_id;
    IF FOUND THEN NEW.brand := _match.name; END IF;
    RETURN NEW;
  END IF;
  SELECT id, name INTO _match FROM public.partner_brands
  WHERE public.brand_key(name) = public.brand_key(NEW.brand) LIMIT 1;
  IF FOUND THEN
    NEW.brand_id := _match.id;
    NEW.brand := _match.name;
  ELSE
    NEW.brand_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER products_sync_brand
BEFORE INSERT OR UPDATE OF brand, brand_id ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_sync_brand();

CREATE OR REPLACE FUNCTION public.partner_brands_rename_products()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.name IS DISTINCT FROM OLD.name THEN
    UPDATE public.products SET brand = NEW.name WHERE brand_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER partner_brands_rename_products
AFTER UPDATE OF name ON public.partner_brands
FOR EACH ROW EXECUTE FUNCTION public.partner_brands_rename_products();

REVOKE EXECUTE ON FUNCTION public.products_sync_brand() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.partner_brands_rename_products() FROM PUBLIC, anon, authenticated;
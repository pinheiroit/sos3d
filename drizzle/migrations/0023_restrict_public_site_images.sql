DROP POLICY "anyone reads site images" ON public.site_images;

CREATE POLICY "public reads approved site images"
ON public.site_images
FOR SELECT
TO anon, authenticated
USING (key IN ('home-hero', 'home-aplicacoes', 'impressao-3d', 'makers', 'empresa', 'logo-principal', 'logo-clara'));
CREATE TABLE public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  code text NOT NULL CHECK (code = upper(code) AND code <> ''),
  name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, code)
);

GRANT SELECT, INSERT, DELETE ON public.units TO authenticated;
GRANT ALL ON public.units TO service_role;

ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
CREATE POLICY units_read ON public.units FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY units_create ON public.units FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY units_delete ON public.units FOR DELETE TO authenticated USING (owner_id = auth.uid());

INSERT INTO public.units (owner_id, code, name)
SELECT u.id, v.code, v.name
FROM auth.users u
CROSS JOIN (VALUES ('UN','Unidade'),('CX','Caixa'),('KG','Quilograma'),('PCT','Pacote'),('FD','Fardo')) AS v(code, name)
ON CONFLICT (owner_id, code) DO NOTHING;

CREATE FUNCTION public.seed_default_units() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.units (owner_id, code, name)
  SELECT NEW.id, v.code, v.name
  FROM (VALUES ('UN','Unidade'),('CX','Caixa'),('KG','Quilograma'),('PCT','Pacote'),('FD','Fardo')) AS v(code, name)
  ON CONFLICT (owner_id, code) DO NOTHING;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.seed_default_units() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_default_units() TO service_role;

CREATE TRIGGER units_seed_on_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.seed_default_units();
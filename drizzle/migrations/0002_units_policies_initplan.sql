DROP POLICY units_read ON public.units;
DROP POLICY units_create ON public.units;
DROP POLICY units_delete ON public.units;
CREATE POLICY units_read ON public.units FOR SELECT TO authenticated USING (owner_id = (select auth.uid()));
CREATE POLICY units_create ON public.units FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY units_delete ON public.units FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));
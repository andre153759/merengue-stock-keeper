CREATE TABLE public.products (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL DEFAULT auth.uid(), sku text NOT NULL, name text NOT NULL, unit text NOT NULL DEFAULT 'UN', stock numeric NOT NULL DEFAULT 0 CHECK(stock >= 0), minimum numeric NOT NULL DEFAULT 0 CHECK(minimum >= 0), category text NOT NULL DEFAULT 'Tradicional', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,sku));
GRANT SELECT,INSERT ON public.products TO authenticated; GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY products_read ON public.products FOR SELECT TO authenticated USING(owner_id=auth.uid());
CREATE POLICY products_create ON public.products FOR INSERT TO authenticated WITH CHECK(owner_id=auth.uid() AND stock=0);
CREATE TABLE public.invoices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL DEFAULT auth.uid(), access_key text NOT NULL CHECK(length(access_key)=44), number text NOT NULL, customer text NOT NULL, issued_at timestamptz NOT NULL, total numeric NOT NULL CHECK(total>=0), items jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,access_key));
GRANT SELECT ON public.invoices TO authenticated; GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoices_read ON public.invoices FOR SELECT TO authenticated USING(owner_id=auth.uid());
CREATE TABLE public.movements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL DEFAULT auth.uid(), product_id uuid NOT NULL REFERENCES public.products(id), invoice_id uuid REFERENCES public.invoices(id), quantity numeric NOT NULL CHECK(quantity<>0), reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.movements TO authenticated; GRANT ALL ON public.movements TO service_role;
ALTER TABLE public.movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY movements_read ON public.movements FOR SELECT TO authenticated USING(owner_id=auth.uid());
CREATE FUNCTION public.add_stock(p_product uuid,p_quantity numeric,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
IF p_quantity IS NULL OR p_quantity<=0 OR p_quantity>100000000 THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
UPDATE public.products SET stock=stock+p_quantity WHERE id=p_product AND owner_id=auth.uid();
IF NOT FOUND THEN RAISE EXCEPTION 'Produto não encontrado'; END IF;
INSERT INTO public.movements(owner_id,product_id,quantity,reason) VALUES(auth.uid(),p_product,p_quantity,coalesce(nullif(p_reason,''),'Entrada de produção')); END $$;
REVOKE ALL ON FUNCTION public.add_stock(uuid,numeric,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.add_stock(uuid,numeric,text) TO authenticated;
CREATE FUNCTION public.register_invoice(p_invoice jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE inv uuid; row record; prod public.products; qty numeric; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
IF jsonb_typeof(p_invoice->'items') IS DISTINCT FROM 'array' OR jsonb_array_length(p_invoice->'items')=0 THEN RAISE EXCEPTION 'Nota sem itens'; END IF;
IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_invoice->'items') i WHERE (i->>'quantity') IS NULL OR (i->>'quantity')::numeric<=0) THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
INSERT INTO public.invoices(owner_id,access_key,number,customer,issued_at,total,items) VALUES(auth.uid(),p_invoice->>'key',p_invoice->>'number',p_invoice->>'customer',(p_invoice->>'issuedAt')::timestamptz,(p_invoice->>'total')::numeric,p_invoice->'items') RETURNING id INTO inv;
FOR row IN SELECT i->>'sku' sku,i->>'unit' unit,sum((i->>'quantity')::numeric) quantity FROM jsonb_array_elements(p_invoice->'items') i GROUP BY i->>'sku',i->>'unit' ORDER BY i->>'sku',i->>'unit' LOOP
SELECT * INTO prod FROM public.products WHERE owner_id=auth.uid() AND sku=row.sku FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Produto não cadastrado: %',row.sku; END IF;
IF upper(prod.unit)<>upper(row.unit) THEN RAISE EXCEPTION 'Unidade divergente: %',row.sku; END IF;
qty:=row.quantity; IF prod.stock<qty THEN RAISE EXCEPTION 'Estoque insuficiente: %',prod.name; END IF;
UPDATE public.products SET stock=stock-qty WHERE id=prod.id;
INSERT INTO public.movements(owner_id,product_id,invoice_id,quantity,reason) VALUES(auth.uid(),prod.id,inv,-qty,'Venda NF-e '||(p_invoice->>'number'));
END LOOP; RETURN inv;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Esta NF-e já foi registrada'; END $$;
REVOKE ALL ON FUNCTION public.register_invoice(jsonb) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.register_invoice(jsonb) TO authenticated;
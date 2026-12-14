CREATE FUNCTION public.edit_product(p_product uuid, p_name text, p_sku text, p_unit text, p_category text, p_minimum numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE prod public.products; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para editar produtos.'; END IF;
SELECT * INTO prod FROM public.products WHERE id=p_product AND owner_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Produto não encontrado.'; END IF;
IF p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 1 AND 120 OR p_sku IS NULL OR length(trim(p_sku)) NOT BETWEEN 1 AND 60 OR p_minimum IS NULL OR p_minimum<0 OR p_minimum::text IN ('NaN','Infinity','-Infinity') OR p_category IS NULL OR p_category NOT IN ('Tradicional','Morango','Colorido','Limão','Outros') THEN RAISE EXCEPTION 'Confira os dados do produto.'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.units WHERE owner_id=auth.uid() AND code=p_unit) THEN RAISE EXCEPTION 'Selecione uma unidade cadastrada.'; END IF;
IF prod.unit<>p_unit AND (prod.stock<>0 OR EXISTS(SELECT 1 FROM public.movements WHERE product_id=prod.id)) THEN RAISE EXCEPTION 'A unidade não pode mudar em um produto com saldo ou movimentações.'; END IF;
UPDATE public.products SET name=trim(p_name),sku=trim(p_sku),unit=p_unit,category=p_category,minimum=p_minimum WHERE id=prod.id;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Já existe um produto com este código.'; END $$;
REVOKE ALL ON FUNCTION public.edit_product(uuid,text,text,text,text,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edit_product(uuid,text,text,text,text,numeric) TO authenticated;
CREATE FUNCTION public.delete_product(p_product uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE prod public.products; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para excluir produtos.'; END IF;
SELECT * INTO prod FROM public.products WHERE id=p_product AND owner_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Produto não encontrado.'; END IF;
IF prod.stock<>0 OR EXISTS(SELECT 1 FROM public.movements WHERE product_id=prod.id) THEN RAISE EXCEPTION 'Não é possível excluir um produto com saldo ou movimentações. O histórico deve ser preservado.'; END IF;
DELETE FROM public.products WHERE id=prod.id AND owner_id=auth.uid(); END $$;
REVOKE ALL ON FUNCTION public.delete_product(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_product(uuid) TO authenticated;
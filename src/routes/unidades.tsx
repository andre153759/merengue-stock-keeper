import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/inventory/workspace';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/unidades')({head:()=>pageHead('Unidades de medida','Cadastre as siglas de unidade usadas nos produtos e nas notas fiscais da Merengue Gênesis.'),component:()=> <Workspace view="units"/>});

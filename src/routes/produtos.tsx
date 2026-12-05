import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/inventory/workspace';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/produtos')({head:()=>pageHead('Produtos e estoque','Cadastre os produtos e acompanhe os saldos da Merengue Gênesis.'),component:()=> <Workspace view="products"/>});

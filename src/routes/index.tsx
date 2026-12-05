import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/inventory/workspace';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/')({head:()=>pageHead('Controle de estoque','Estoque, vendas e notas fiscais da indústria Merengue Gênesis.'),component:()=> <Workspace view="dashboard"/>});

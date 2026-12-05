import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/inventory/workspace';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/notas-fiscais')({head:()=>pageHead('Notas fiscais','Importe XML de NF-e de venda e consulte as baixas de estoque da Merengue Gênesis.'),component:()=> <Workspace view="invoices"/>});

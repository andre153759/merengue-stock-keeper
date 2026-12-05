import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/inventory/workspace';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/movimentacoes')({head:()=>pageHead('Movimentações','Histórico de entradas de produção e saídas por venda da Merengue Gênesis.'),component:()=> <Workspace view="movements"/>});

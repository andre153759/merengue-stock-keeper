import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/inventory/workspace';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/configuracoes')({head:()=>pageHead('Configurações','Dados da indústria e acesso à conta da Merengue Gênesis.'),component:()=> <Workspace view="settings"/>});

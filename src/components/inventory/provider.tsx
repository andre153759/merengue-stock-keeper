import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { demoProducts, demoInvoices, invoiceStock, type Product, type Invoice, type InvoiceInput, type Movement } from '@/lib/inventory';
import type { User } from '@supabase/supabase-js';
import type { Json } from '@/integrations/supabase/types';

type InventoryContext = { products: Product[]; invoices: Invoice[]; movements: Movement[]; user: User | null; loading: boolean; error: string | null; createProduct: (data: Omit<Product,'id'|'stock'>) => Promise<void>; addStock: (id: string, quantity: number, reason: string) => Promise<void>; registerInvoice: (invoice: InvoiceInput) => Promise<void>; refresh: () => void; signOut: () => Promise<void> };
const Context = createContext<InventoryContext | null>(null);
export function InventoryProvider({children}: {children: ReactNode}) {
 const [user,setUser] = useState<User|null>(null);
 const [ready,setReady] = useState(false);
 const [samples,setSamples] = useState({products:demoProducts,invoices:demoInvoices,movements:[{id:'m1',productId:'demo-1',quantity:-160,reason:'Venda NF-e 000.248',createdAt:'2026-12-05T11:20:00Z'},{id:'m2',productId:'demo-2',quantity:500,reason:'Entrada de produção',createdAt:'2026-12-05T09:00:00Z'},{id:'m3',productId:'demo-2',quantity:-240,reason:'Venda NF-e 000.247',createdAt:'2026-12-05T10:05:00Z'}] as Movement[]});
 const client=useQueryClient();
 useEffect(()=>{let active=true;supabase.auth.getUser().then(({data})=>{if(active){setUser(data.user);setReady(true);}});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event)){setUser(session?.user??null);setReady(true);if(event==='SIGNED_OUT')client.removeQueries({queryKey:['inventory']});else client.invalidateQueries({queryKey:['inventory']});}});return()=>{active=false;subscription.unsubscribe();};},[client]);
 const query=useQuery({queryKey:['inventory',user?.id],enabled:ready&&!!user,queryFn:async()=>{
  const [p,i,m]=await Promise.all([supabase.from('products').select('*').order('created_at',{ascending:true}).limit(1000),supabase.from('invoices').select('*').order('created_at',{ascending:false}).limit(1000),supabase.from('movements').select('*').order('created_at',{ascending:false}).limit(1000)]);
  if(p.error||i.error||m.error)throw new Error('Não foi possível carregar os registros. Tente atualizar.');
  return {products:(p.data??[]).map(v=>({id:v.id,sku:v.sku,name:v.name,unit:v.unit,stock:Number(v.stock),minimum:Number(v.minimum),category:v.category})),invoices:(i.data??[]).map(v=>({id:v.id,key:v.access_key,number:v.number,customer:v.customer,issuedAt:v.issued_at,total:Number(v.total),items:v.items as unknown as InvoiceInput['items'],createdAt:v.created_at})),movements:(m.data??[]).map(v=>({id:v.id,productId:v.product_id,quantity:Number(v.quantity),reason:v.reason,createdAt:v.created_at}))};
 }});
 const data=user ? query.data??{products:[],invoices:[],movements:[]} : samples;
 const refresh=()=>{void client.invalidateQueries({queryKey:['inventory']});};
 const createProduct=async (value: Omit<Product,'id'|'stock'>)=>{
  if(data.products.some(p=>p.sku===value.sku))throw new Error('Já existe um produto com este código.');
  if(user){const {error}=await supabase.from('products').insert({...value,owner_id:user.id,stock:0});if(error)throw new Error(error.code==='23505'?'Código de produto já cadastrado.':'Não foi possível cadastrar o produto.');refresh();}
  else setSamples(prev=>({...prev,products:[...prev.products,{...value,id:crypto.randomUUID(),stock:0}]}));
 };
 const addStock=async(id:string,quantity:number,reason:string)=>{
  if(!Number.isFinite(quantity)||quantity<=0)throw new Error('Informe uma quantidade maior que zero.');
  if(user){const {error}=await supabase.rpc('add_stock',{p_product:id,p_quantity:quantity,p_reason:reason});if(error)throw new Error(error.message);refresh();}
  else setSamples(prev=>({...prev,products:prev.products.map(p=>p.id===id?{...p,stock:p.stock+quantity}:p),movements:[{id:crypto.randomUUID(),productId:id,quantity,reason,createdAt:new Date().toISOString()},...prev.movements]}));
 };
 const registerInvoice=async(invoice:InvoiceInput)=>{
  invoiceStock(data.products,invoice,data.invoices);
  if(user){const {error}=await supabase.rpc('register_invoice',{p_invoice:invoice as unknown as Json});if(error)throw new Error(error.message);await client.invalidateQueries({queryKey:['inventory']});}
  else setSamples(prev=>{const id=crypto.randomUUID(),createdAt=new Date().toISOString();return {products:invoiceStock(prev.products,invoice,prev.invoices),invoices:[{...invoice,id,createdAt},...prev.invoices],movements:[...invoice.items.map(item=>({id:crypto.randomUUID(),productId:prev.products.find(p=>p.sku===item.sku)?.id??'',quantity:-item.quantity,reason:`Venda NF-e ${invoice.number}`,createdAt})),...prev.movements]};});
 };
 return <Context.Provider value={{...data,user,loading:!ready||(!!user&&query.isPending),error:query.error?.message??null,createProduct,addStock,registerInvoice,refresh,signOut:async()=>{await supabase.auth.signOut();}}}>{children}</Context.Provider>;
}
export function useInventory(){const context=useContext(Context);if(!context)throw new Error('Inventory provider missing');return context;}

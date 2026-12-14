import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { inventoryData, invoiceStock, normalizeUnitCode, type Product, type Invoice, type InvoiceInput, type Movement, type Unit } from '@/lib/inventory';
import type { User } from '@supabase/supabase-js';
import type { Json } from '@/integrations/supabase/types';
import { validateProductEdit, validateProductDelete, type ProductDetails } from '@/lib/product-management';

type InventoryContext = { products: Product[]; invoices: Invoice[]; movements: Movement[]; units: Unit[]; user: User | null; loading: boolean; error: string | null; createProduct: (data: Omit<Product,'id'|'stock'>) => Promise<void>; editProduct: (id: string, value: ProductDetails) => Promise<void>; deleteProduct: (id: string) => Promise<void>; addStock: (id: string, quantity: number, reason: string) => Promise<void>; registerInvoice: (invoice: InvoiceInput) => Promise<void>; createUnit: (code: string, name: string) => Promise<void>; deleteUnit: (id: string) => Promise<void>; refresh: () => void; signOut: () => Promise<void> };
const Context = createContext<InventoryContext | null>(null);
export function InventoryProvider({children}: {children: ReactNode}) {
 const [user,setUser] = useState<User|null>(null);
 const [ready,setReady] = useState(false);
 const client=useQueryClient();
 useEffect(()=>{let active=true;supabase.auth.getUser().then(({data})=>{if(active){setUser(data.user);setReady(true);}});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event)){setUser(session?.user??null);setReady(true);if(event==='SIGNED_OUT')client.removeQueries({queryKey:['inventory']});else client.invalidateQueries({queryKey:['inventory']});}});return()=>{active=false;subscription.unsubscribe();};},[client]);
 const query=useQuery({queryKey:['inventory',user?.id],enabled:ready&&!!user,queryFn:async()=>{
  const [p,i,m,u]=await Promise.all([supabase.from('products').select('*').order('created_at',{ascending:true}).limit(1000),supabase.from('invoices').select('*').order('created_at',{ascending:false}).limit(1000),supabase.from('movements').select('*').order('created_at',{ascending:false}).limit(1000),supabase.from('units').select('*').order('code',{ascending:true}).limit(1000)]);
  if(p.error||i.error||m.error||u.error)throw new Error('Não foi possível carregar os registros. Tente atualizar.');
  return {products:(p.data??[]).map(v=>({id:v.id,sku:v.sku,name:v.name,unit:v.unit,stock:Number(v.stock),minimum:Number(v.minimum),category:v.category})),invoices:(i.data??[]).map(v=>({id:v.id,key:v.access_key,number:v.number,customer:v.customer,issuedAt:v.issued_at,total:Number(v.total),items:v.items as unknown as InvoiceInput['items'],createdAt:v.created_at})),movements:(m.data??[]).map(v=>({id:v.id,productId:v.product_id,quantity:Number(v.quantity),reason:v.reason,createdAt:v.created_at})),units:(u.data??[]).map(v=>({id:v.id,code:v.code,name:v.name,createdAt:v.created_at}))};
 }});
 const data=inventoryData(user?.id, query.data);
 const refresh=()=>{void client.invalidateQueries({queryKey:['inventory']});};
 const createProduct=async (value: Omit<Product,'id'|'stock'>)=>{
  if(!user) throw new Error('Entre na sua conta para cadastrar produtos.');
  if(!value.unit) throw new Error('Cadastre uma unidade antes de cadastrar produtos.');
  if(data.products.some(p=>p.sku===value.sku))throw new Error('Já existe um produto com este código.');
  if(user){const {error}=await supabase.from('products').insert({...value,owner_id:user.id,stock:0});if(error)throw new Error(error.code==='23505'?'Código de produto já cadastrado.':'Não foi possível cadastrar o produto.');refresh();}

 };
 const editProduct=async(id:string,value:ProductDetails)=>{
  if(!user) throw new Error('Entre na sua conta para editar produtos.');
  const product=data.products.find(p=>p.id===id);
  if(!product) throw new Error('Produto não encontrado.');
  validateProductEdit(product,value,data.products,data.units,data.movements);
  const {error}=await supabase.rpc('edit_product',{p_product:id,p_name:value.name,p_sku:value.sku,p_unit:value.unit,p_category:value.category,p_minimum:value.minimum});
  if(error) throw new Error(error.message);
  await client.invalidateQueries({queryKey:['inventory']});
 };
 const deleteProduct=async(id:string)=>{
  if(!user) throw new Error('Entre na sua conta para excluir produtos.');
  const product=data.products.find(p=>p.id===id);
  if(!product) throw new Error('Produto não encontrado.');
  validateProductDelete(product,data.movements);
  const {error}=await supabase.rpc('delete_product',{p_product:id});
  if(error) throw new Error(error.message);
  await client.invalidateQueries({queryKey:['inventory']});
 };
 const addStock=async(id:string,quantity:number,reason:string)=>{
  if(!user) throw new Error('Entre na sua conta para registrar entradas.');
   if(!Number.isFinite(quantity)||quantity<=0)throw new Error('Informe uma quantidade maior que zero.');
  if(user){const {error}=await supabase.rpc('add_stock',{p_product:id,p_quantity:quantity,p_reason:reason});if(error)throw new Error(error.message);refresh();}
 };
 const registerInvoice=async(invoice:InvoiceInput)=>{
  if(!user) throw new Error('Entre na sua conta para importar notas fiscais.');
  invoiceStock(data.products,invoice,data.invoices);
  if(user){const {error}=await supabase.rpc('register_invoice',{p_invoice:invoice as unknown as Json});if(error)throw new Error(error.message);await client.invalidateQueries({queryKey:['inventory']});}
 };
 const createUnit=async(code:string,name:string)=>{
  if(!user) throw new Error('Entre na sua conta para cadastrar unidades.');
  const clean=normalizeUnitCode(code);
  if(!clean) throw new Error('Informe a sigla da unidade.');
  if(data.units.some(unit=>unit.code===clean)) throw new Error('Esta unidade já está cadastrada.');
  const {error}=await supabase.from('units').insert({owner_id:user.id,code:clean,name:name.trim()});
  if(error) throw new Error(error.code==='23505'?'Esta unidade já está cadastrada.':'Não foi possível cadastrar a unidade.');
  refresh();
 };
 const deleteUnit=async(id:string)=>{
  if(!user) throw new Error('Entre na sua conta para excluir unidades.');
  const {error}=await supabase.from('units').delete().eq('id',id).eq('owner_id',user.id);
  if(error) throw new Error('Não foi possível excluir a unidade.');
  refresh();
 };
 return <Context.Provider value={{...data,user,loading:!ready||(!!user&&query.isPending),error:query.error?.message??null,createProduct,editProduct,deleteProduct,addStock,registerInvoice,createUnit,deleteUnit,refresh,signOut:async()=>{await supabase.auth.signOut();}}}>{children}</Context.Provider>;
}
export function useInventory(){const context=useContext(Context);if(!context)throw new Error('Inventory provider missing');return context;}

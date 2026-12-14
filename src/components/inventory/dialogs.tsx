import { useRef, useState, type FormEvent } from 'react';
import { Upload, FileCheck2, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useInventory } from './provider';
import { parseNfe, money, number, type InvoiceInput, type Invoice } from '@/lib/inventory';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
export type Modal = 'product' | 'entry' | 'import' | 'auth' | 'unit' | null;
export function InventoryDialogs({modal,close,selectedId}: {modal:Modal;close:()=>void;selectedId:string}) {
 const inv=useInventory(); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [invoice,setInvoice]=useState<InvoiceInput|null>(null);const [filename,setFilename]=useState('');const fileRef=useRef<HTMLInputElement>(null);
 const [authMode,setAuthMode]=useState<'login'|'signup'|'reset'>('login');
 async function submit(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();const values=new FormData(event.currentTarget);setBusy(true);setError('');
  try {
   if(modal==='product'){await inv.createProduct({name:String(values.get('name')).trim(),sku:String(values.get('sku')).trim(),unit:String(values.get('unit')),minimum:Number(values.get('minimum')),category:String(values.get('category'))});toast.success('Produto cadastrado.');close();}
    if(modal==='entry'){await inv.addStock(String(values.get('product')),Number(values.get('quantity')),String(values.get('reason')).trim()||'Entrada de produção');toast.success('Entrada registrada no estoque.');close();}
    if(modal==='unit'){await inv.createUnit(String(values.get('code')),String(values.get('name')));toast.success('Unidade cadastrada.');close();}
   if(modal==='auth'){
    const email=String(values.get('email')),password=String(values.get('password'));
    if(authMode==='reset'){const {error:e}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/redefinir-senha'});if(e)throw e;toast.success('Confira seu e-mail para redefinir a senha.');}
    else if(authMode==='signup'){const {data,error:e}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin}});if(e)throw e;if(!data.session)toast.success('Confirme seu cadastro pelo link enviado ao e-mail.');else close();}
    else {const {error:e}=await supabase.auth.signInWithPassword({email,password});if(e)throw new Error('E-mail ou senha incorretos. Confira também a confirmação do seu e-mail.');toast.success('Bem-vindo à Merengue Gênesis.');close();}
   }
  } catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir. Tente novamente.');}finally{setBusy(false);}
 }
 async function readFile(file:File|undefined) {
  setError('');setInvoice(null);if(!file)return;
  try{if(file.size>5*1024*1024)throw new Error('O XML deve ter no máximo 5 MB.');setInvoice(parseNfe(await file.text()));setFilename(file.name);}catch(e){setError(e instanceof Error?e.message:'Não foi possível ler o XML.');}
 }
 async function confirmInvoice(){if(!invoice)return;setBusy(true);setError('');try{await inv.registerInvoice(invoice);toast.success(`NF-e ${invoice.number} registrada. Estoque atualizado.`);setInvoice(null);close();}catch(e){setError(e instanceof Error?e.message:'Falha ao registrar a nota.');}finally{setBusy(false);}}
 async function social(provider:'google'|'lovable'){setError('');setBusy(true);try{const result=await lovable.auth.signInWithOAuth(provider,{redirect_uri:window.location.origin});if(result.error)throw result.error;if(!result.redirected)close();}catch{setError('Não foi possível entrar. Tente novamente.');}finally{setBusy(false);}}
  const title=modal==='product'?'Cadastrar produto':modal==='entry'?'Registrar entrada':modal==='import'?'Importar NF-e':modal==='unit'?'Cadastrar unidade':authMode==='signup'?'Criar sua conta':authMode==='reset'?'Recuperar acesso':'Entrar na Merengue Gênesis';
 return <Dialog open={!!modal} onOpenChange={open=>{if(!open&&!busy){setError('');setInvoice(null);close();}}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogTitle>{title}</DialogTitle><DialogDescription>{modal==='product'?'Novo produto acabado':modal==='entry'?'Entrada de produtos no estoque':modal==='import'?'Nota fiscal eletrônica de venda':modal==='unit'?'Sigla usada nos produtos e nas notas fiscais':inv.user?'Sua conta':'Acesso ao estoque da sua indústria'}</DialogDescription>
 {modal==='import'?<>
 <input ref={fileRef} type="file" accept=".xml,application/xml,text/xml" className="sr-only" aria-label="Arquivo XML da NF-e" onChange={e=>{void readFile(e.target.files?.[0]);}} />
 <label className="upload-zone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void readFile(e.dataTransfer.files[0]);}} onClick={()=>fileRef.current?.click()}><Upload size={27}/><strong>{filename&&invoice?filename:'Selecionar arquivo XML'}</strong><small>XML de NF-e autorizada · Até 5 MB</small></label>
 {invoice&&<div className="invoice-preview"><div className="invoice-meta"><strong>NF-e {invoice.number}</strong><span>{money(invoice.total)}</span></div><p className="form-note mb-3">{invoice.customer}</p><div className="invoice-items"><table><thead><tr><th>Produto</th><th>Quantidade</th><th>Vínculo</th></tr></thead><tbody>{invoice.items.map((item,index)=><tr key={index}><td>{item.sku}<small className="block text-muted-foreground">{item.name}</small></td><td>{number(item.quantity)} {item.unit}</td><td>{inv.products.some(p=>p.sku===item.sku)?<span className="pill">Cadastrado</span>:<span className="pill low">Não cadastrado</span>}</td></tr>)}</tbody></table></div><p className="form-note mt-3">Registro definitivo de venda.</p></div>}
 {error&&<p role="alert" className="form-error">{error}</p>}<div className="form-actions"><Button variant="outline" onClick={close} disabled={busy}>Cancelar</Button><Button disabled={!invoice||busy} onClick={()=>void confirmInvoice()}>{busy?<LoaderCircle className="animate-spin"/>:<FileCheck2/>}Confirmar e dar baixa</Button></div>
 </>:<form onSubmit={submit}>
 {modal==='product'&&<div className="form-grid"><label className="field full">Nome do produto<input name="name" required maxLength={120} placeholder="Nome do produto"/></label><label className="field">Código na NF-e<input name="sku" required maxLength={60} placeholder="Código do produto"/></label><label className="field">Unidade<select name="unit" required>{inv.units.map(u=><option key={u.id} value={u.code}>{u.name?`${u.code} · ${u.name}`:u.code}</option>)}</select></label><label className="field">Categoria<select name="category"><option>Tradicional</option><option>Morango</option><option>Colorido</option><option>Limão</option><option>Outros</option></select></label><label className="field">Estoque mínimo<input name="minimum" type="number" min="0" step="0.001" defaultValue="0" required/></label></div>}
 {modal==='entry'&&<div className="form-grid"><label className="field full">Produto<select name="product" defaultValue={selectedId||inv.products[0]?.id} required><option value="" disabled>Selecione um produto</option>{inv.products.map(p=><option value={p.id} key={p.id}>{p.name} ({p.unit})</option>)}</select></label><label className="field full">Quantidade<input name="quantity" type="number" min="0.001" max="100000000" step="0.001" required placeholder="0"/></label><label className="field full">Descrição<input name="reason" defaultValue="Entrada de produção" required maxLength={200}/></label></div>}
  {modal==='unit'&&<div className="form-grid"><label className="field">Sigla<input name="code" required maxLength={8} placeholder="Ex.: FD" autoFocus/></label><label className="field">Descrição<input name="name" maxLength={60} placeholder="Ex.: Fardo"/></label></div>}
  {modal==='auth'&&<>
 {authMode!=='reset'&&<><div className="auth-social"><Button type="button" variant="google" disabled={busy} onClick={()=>void social('google')}><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continuar com Google</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>void social('lovable')}><LovableMark/>Continuar com Lovable</Button></div><div className="auth-divider">ou use seu e-mail</div></>}
 <div className="form-grid"><label className="field full">E-mail<input name="email" type="email" autoComplete="email" required placeholder="seu@email.com"/></label>{authMode!=='reset'&&<label className="field full">Senha<input name="password" type="password" autoComplete={authMode==='signup'?'new-password':'current-password'} minLength={8} required placeholder="Pelo menos 8 caracteres"/></label>}</div>
 </>}
 {error&&<p role="alert" className="form-error mt-4">{error}</p>}
 <div className="form-actions"><Button type="submit" disabled={busy||(modal==='entry'&&!inv.products.length)} className={modal==='auth'?'w-full':''}>{busy&&<LoaderCircle className="animate-spin"/>}{modal==='product'?'Cadastrar produto':modal==='entry'?'Confirmar entrada':modal==='unit'?'Cadastrar unidade':authMode==='signup'?'Criar conta':authMode==='reset'?'Enviar link de recuperação':'Entrar'}</Button></div>
 {modal==='auth'&&<div className="mt-3 flex flex-wrap justify-center gap-2"><Button type="button" variant="link" size="sm" onClick={()=>{setAuthMode(authMode==='signup'?'login':'signup');setError('');}}>{authMode==='signup'?'Já tenho uma conta':'Criar uma conta'}</Button><Button type="button" variant="link" size="sm" onClick={()=>{setAuthMode(authMode==='reset'?'login':'reset');setError('');}}>{authMode==='reset'?'Voltar para entrar':'Esqueci minha senha'}</Button></div>}
 </form>}
 </DialogContent></Dialog>;
}
export function InvoiceDetail({invoice,close}:{invoice:Invoice|null;close:()=>void}){return <Dialog open={!!invoice} onOpenChange={o=>{if(!o)close();}}><DialogContent><DialogTitle>NF-e {invoice?.number}</DialogTitle><DialogDescription>{invoice?.customer}</DialogDescription>{invoice&&<><span className="pill w-fit">Estoque atualizado</span><p className="form-note break-all">Chave de acesso: {invoice.key}</p><div className="table-wrap"><table><thead><tr><th>Produto</th><th>Saída</th></tr></thead><tbody>{invoice.items.map((item,i)=><tr key={i}><td>{item.name}</td><td>{number(item.quantity)} {item.unit}</td></tr>)}</tbody></table></div><strong className="text-right">{money(invoice.total)}</strong></>}</DialogContent></Dialog>;}

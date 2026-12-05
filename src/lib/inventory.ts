export type Product = { id: string; sku: string; name: string; unit: string; stock: number; minimum: number; category: string };
export type InvoiceItem = { sku: string; name: string; unit: string; quantity: number; total: number };
export type InvoiceInput = { key: string; number: string; customer: string; issuedAt: string; total: number; items: InvoiceItem[] };
export type Invoice = InvoiceInput & { id: string; createdAt: string };
export type Movement = { id: string; productId: string; quantity: number; reason: string; createdAt: string };
export const number = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dateLabel = (value: string) => new Date(value).toLocaleDateString('pt-BR');
export const demoProducts: Product[] = [
  {id:'demo-1',sku:'MER-001',name:'Merengue tradicional 100g',unit:'UN',stock:1240,minimum:200,category:'Tradicional'},
  {id:'demo-2',sku:'MER-002',name:'Merengue de morango 100g',unit:'UN',stock:860,minimum:200,category:'Morango'},
  {id:'demo-3',sku:'MER-003',name:'Merengue colorido 100g',unit:'UN',stock:145,minimum:200,category:'Colorido'},
  {id:'demo-4',sku:'MER-004',name:'Merengue tradicional 500g',unit:'UN',stock:320,minimum:100,category:'Tradicional'},
  {id:'demo-5',sku:'MER-005',name:'Merengue de limão 100g',unit:'UN',stock:90,minimum:150,category:'Limão'},
  {id:'demo-6',sku:'MER-006',name:'Mini merengue 200g',unit:'UN',stock:580,minimum:100,category:'Tradicional'},
];
export const demoInvoices: Invoice[] = [
  {id:'n1',key:'1'.repeat(44),number:'000.248',customer:'Supermercado Bom Preço',issuedAt:'2026-12-05T11:20:00Z',createdAt:'2026-12-05T11:20:00Z',total:1280,items:[{sku:'MER-001',name:'Merengue tradicional 100g',quantity:160,unit:'UN',total:1280}]},
  {id:'n2',key:'2'.repeat(44),number:'000.247',customer:'Distribuidora Doce Sabor',issuedAt:'2026-12-05T10:05:00Z',createdAt:'2026-12-05T10:05:00Z',total:2160,items:[{sku:'MER-002',name:'Merengue de morango 100g',quantity:240,unit:'UN',total:2160}]},
  {id:'n3',key:'3'.repeat(44),number:'000.246',customer:'Empório Santa Clara',issuedAt:'2026-12-04T17:10:00Z',createdAt:'2026-12-04T17:10:00Z',total:680,items:[{sku:'MER-004',name:'Merengue tradicional 500g',quantity:40,unit:'UN',total:680}]},
];
export function parseNfe(xml: string): InvoiceInput {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('XML com declaração externa não é permitido.');
  const doc = new DOMParser().parseFromString(xml,'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('O arquivo XML está inválido.');
  const find = (root: Document | Element, tag: string) => root.getElementsByTagNameNS('*',tag).item(0);
  const text = (root: Document | Element, tag: string) => find(root,tag)?.textContent?.trim() ?? '';
  const info = find(doc,'infNFe');
  const protocol = find(doc,'protNFe');
  if (!info || !protocol || text(protocol,'cStat') !== '100') throw new Error('Selecione o XML completo de uma NF-e autorizada (cStat 100).');
  if (text(info,'tpNF') !== '1') throw new Error('Importe uma NF-e de saída, referente a uma venda.');
  const key = (info.getAttribute('Id') ?? '').replace(/^NFe/,'');
  if (!/^\d{44}$/.test(key) || text(protocol,'chNFe') !== key) throw new Error('Chave de acesso da NF-e inválida ou divergente.');
  const items = Array.from(info.getElementsByTagNameNS('*','det')).map(det => ({sku:text(det,'cProd'),name:text(det,'xProd'),unit:text(det,'uCom').toUpperCase(),quantity:Number(text(det,'qCom')),total:Number(text(det,'vProd'))}));
  if (!items.length || items.some(i=>!i.sku || !i.unit || !Number.isFinite(i.quantity) || i.quantity<=0 || !Number.isFinite(i.total) || i.total<0)) throw new Error('A nota contém itens ou quantidades inválidos.');
  const dest = find(info,'dest');
  const total = find(info,'ICMSTot');
  const result = {key,number:text(info,'nNF'),customer:dest ? text(dest,'xNome') : 'Consumidor não identificado',issuedAt:text(info,'dhEmi') || text(info,'dEmi'),total:total ? Number(text(total,'vNF')) : NaN,items};
  if (!result.number || !Number.isFinite(Date.parse(result.issuedAt)) || !Number.isFinite(result.total) || result.total<0) throw new Error('Dados da NF-e incompletos.');
  return result;
}
export function invoiceStock(products: Product[], invoice: InvoiceInput, invoices: Invoice[]) {
  if (invoices.some(i=>i.key===invoice.key)) throw new Error('Esta NF-e já foi registrada.');
  const totals = new Map<string,number>();
  for (const item of invoice.items) {
    const product = products.find(p=>p.sku===item.sku);
    if (!product) throw new Error(`Produto não cadastrado: ${item.sku}.`);
    if (product.unit.toUpperCase()!==item.unit.toUpperCase()) throw new Error(`Unidade divergente: ${item.sku}.`);
    if (!Number.isFinite(item.quantity) || item.quantity<=0) throw new Error('Quantidade inválida.');
    totals.set(product.id,(totals.get(product.id)??0)+item.quantity);
  }
  return products.map(p=>{const sold=totals.get(p.id)??0;if(sold>p.stock) throw new Error(`Estoque insuficiente: ${p.name}.`);return {...p,stock:p.stock-sold};});
}

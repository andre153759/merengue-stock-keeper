export type Product = { id: string; sku: string; name: string; unit: string; stock: number; minimum: number; category: string };
export type InvoiceItem = { sku: string; name: string; unit: string; quantity: number; total: number };
export type InvoiceInput = { key: string; number: string; customer: string; issuedAt: string; total: number; items: InvoiceItem[] };
export type Invoice = InvoiceInput & { id: string; createdAt: string };
export type Movement = { id: string; productId: string; quantity: number; reason: string; createdAt: string };
export type Unit = { id: string; code: string; name: string; createdAt: string };
export const number = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dateLabel = (value: string) => new Date(value).toLocaleDateString('pt-BR');
export const normalizeUnitCode = (value: string) => value.trim().toUpperCase().replace(/\s+/g, '').slice(0, 8);
export type InventoryData = { products: Product[]; invoices: Invoice[]; movements: Movement[]; units: Unit[] };
export function inventoryData(userId: string | undefined, saved: InventoryData | undefined): InventoryData {
  return userId && saved ? saved : { products: [], invoices: [], movements: [], units: [] };
}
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

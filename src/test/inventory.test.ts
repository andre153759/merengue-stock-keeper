import { describe, expect, it } from 'vitest';
import { invoiceStock, parseNfe, type Product, type InvoiceInput } from '@/lib/inventory';
const product:Product={id:'p1',sku:'MER-001',name:'Merengue',unit:'UN',stock:100,minimum:10,category:'Tradicional'};
const invoice:InvoiceInput={key:'1'.repeat(44),number:'123',customer:'Cliente',issuedAt:'2026-12-05T09:00:00-03:00',total:200,items:[{sku:'MER-001',name:'Merengue',unit:'UN',quantity:25,total:200}]};
const xml=(quantity='25',status='100')=>`<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${invoice.key}"><ide><nNF>123</nNF><dhEmi>2026-12-05T09:00:00-03:00</dhEmi><tpNF>1</tpNF></ide><dest><xNome>Cliente</xNome></dest><det><prod><cProd>MER-001</cProd><xProd>Merengue</xProd><uCom>UN</uCom><qCom>${quantity}</qCom><vProd>200</vProd></prod></det><total><ICMSTot><vNF>200</vNF></ICMSTot></total></infNFe></NFe><protNFe><infProt><cStat>${status}</cStat><chNFe>${invoice.key}</chNFe></infProt></protNFe></nfeProc>`;
describe('Baixa de estoque por NF-e',()=>{
 it('deduz exatamente os 25 itens vendidos na nota de um saldo de 100',()=>{expect(invoiceStock([product],parseNfe(xml()),[])[0]?.stock).toBe(75);expect(product.stock).toBe(100);});
 it('soma linhas da nota para o mesmo produto',()=>{expect(invoiceStock([product],{...invoice,items:[...invoice.items,...invoice.items]},[])[0]?.stock).toBe(50);});
 it('impede uma segunda baixa para a mesma chave',()=>{expect(()=>invoiceStock([product],invoice,[{...invoice,id:'i1',createdAt:invoice.issuedAt}])).toThrow('já foi registrada');});
 it('não altera nenhum produto se um dos itens não tem saldo',()=>{expect(()=>invoiceStock([product],{...invoice,items:[{...invoice.items[0],sku:'MER-001',name:'Merengue',unit:'UN',quantity:101,total:808}]},[])).toThrow('Estoque insuficiente');expect(product.stock).toBe(100);});
 it('não dá baixa em um produto não cadastrado',()=>{expect(()=>invoiceStock([],invoice,[])).toThrow('Produto não cadastrado');});
 it('exige a mesma unidade comercial do produto',()=>{expect(()=>invoiceStock([{...product,unit:'CX'}],invoice,[])).toThrow('Unidade divergente');});
 it('rejeita XML de nota não autorizada',()=>{expect(()=>parseNfe(xml('25','101'))).toThrow('autorizada');});
 it('rejeita quantidades negativas',()=>{expect(()=>parseNfe(xml('-25'))).toThrow('quantidades inválidos');});
});

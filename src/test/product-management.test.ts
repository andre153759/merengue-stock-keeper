import { describe, expect, it } from 'vitest';
import { validateProductDelete, validateProductEdit } from '@/lib/product-management';
import type { Product, Movement } from '@/lib/inventory';

const product: Product = { id:'p1', sku:'A', name:'Produto', unit:'UN', stock:0, minimum:0, category:'Tradicional' };
const units = [{id:'u1',code:'UN',name:'Unidade',createdAt:''},{id:'u2',code:'FD',name:'Fardo',createdAt:''}];
const movement: Movement = {id:'m1',productId:'p1',quantity:1,reason:'Entrada',createdAt:''};
describe('Correção e exclusão de produtos',()=>{
 it('permite corrigir o cadastro sem confundir o próprio código com duplicidade',()=>{
  expect(()=>validateProductEdit(product,{...product,name:'Corrigido'},[product],units,[])).not.toThrow();
 });
 it('rejeita código usado por outro produto',()=>{
  expect(()=>validateProductEdit(product,{...product,sku:'B'},[product,{...product,id:'p2',sku:'B'}],units,[])).toThrow('Já existe');
 });
 it('permite corrigir a unidade de um produto sem histórico',()=>{
  expect(()=>validateProductEdit(product,{...product,unit:'FD'},[product],units,[])).not.toThrow();
 });
 it('protege a unidade quando existem movimentações',()=>{
  expect(()=>validateProductEdit(product,{...product,unit:'FD'},[product],units,[movement])).toThrow('A unidade não pode mudar');
 });
 it('permite excluir cadastro sem saldo e sem histórico',()=>{
  expect(()=>validateProductDelete(product,[])).not.toThrow();
 });
 it('protege produtos com saldo',()=>{
  expect(()=>validateProductDelete({...product,stock:1},[])).toThrow('Não é possível excluir');
 });
 it('preserva o histórico mesmo com saldo zerado',()=>{
  expect(()=>validateProductDelete(product,[movement])).toThrow('O histórico deve ser preservado');
 });
});
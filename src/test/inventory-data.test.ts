import { describe, expect, it } from 'vitest';
import { inventoryData, type InventoryData } from '@/lib/inventory';
describe('Estoque sem dados fictícios', () => {
 it('inicia sem produtos, notas, movimentações e unidades quando não há dados reais', () => {
  expect(inventoryData('user-real', undefined)).toEqual({ products: [], invoices: [], movements: [], units: [] });
 });
 it('não mostra registros de uma conta depois de sair', () => {
  const saved: InventoryData={products:[{id:'p1',name:'Produto real',sku:'P1',unit:'UN',stock:25,minimum:0,category:'Outros'}],invoices:[],movements:[],units:[{id:'u1',code:'UN',name:'Unidade',createdAt:'2026-12-14T12:00:00Z'}]};
  expect(inventoryData(undefined,saved)).toEqual({products:[],invoices:[],movements:[],units:[]});
  expect(inventoryData('user-real',saved).products[0]?.stock).toBe(25);
 });
});

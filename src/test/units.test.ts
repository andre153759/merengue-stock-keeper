import { describe, expect, it } from 'vitest';
import { normalizeUnitCode } from '@/lib/inventory';

describe('Cadastro de unidades de medida', () => {
 it('grava a sigla em maiúsculas e sem espaços', () => {
  expect(normalizeUnitCode(' fd ')).toBe('FD');
  expect(normalizeUnitCode('ca xa')).toBe('CAXA');
 });
 it('limita a sigla a 8 caracteres', () => {
  expect(normalizeUnitCode('UNIDADEDEMEDIDA')).toBe('UNIDADED');
 });
 it('devolve texto vazio quando não há sigla', () => {
  expect(normalizeUnitCode('   ')).toBe('');
 });
});

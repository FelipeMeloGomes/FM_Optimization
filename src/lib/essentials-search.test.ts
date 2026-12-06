import { describe, expect, it } from 'vitest';
import type { EssentialListItem } from '../../electron/shared/ipc-types';
import { filterEssentials, matchesEssential, normalizeEssentialSearch } from './essentials-search';

const CPU_Z: EssentialListItem = {
  id: 'cpu-z',
  name: 'CPU-Z',
  description: 'Identifica o processador e a memória',
  packageId: 'CPUID.CPU-Z',
  pageUrl: 'https://example.com/cpu-z',
};

const BRAVE: EssentialListItem = {
  id: 'brave',
  name: 'Brave',
  description: 'Navegador focado em privacidade',
  packageId: 'Brave.Brave',
  pageUrl: 'https://example.com/brave',
};

const CONFIG: EssentialListItem = {
  id: 'config',
  name: 'Configuração do sistema',
  description: 'Ajustes de configuração',
  packageId: 'Vendor.Configuracao',
  pageUrl: 'https://example.com/config',
};

describe('essentials-search', () => {
  it('normaliza maiúsculas e acentos', () => {
    expect(normalizeEssentialSearch('  Configuração  ')).toBe('configuracao');
  });

  it('encontra por nome, descrição e packageId sem diferenciar caixa/acento', () => {
    expect(matchesEssential(CPU_Z, 'cpu')).toBe(true);
    expect(matchesEssential(CPU_Z, 'memoria')).toBe(true);
    expect(matchesEssential(CPU_Z, 'cpuid')).toBe(true);
    expect(matchesEssential(CONFIG, 'configuracao')).toBe(true);
    expect(matchesEssential(BRAVE, 'cpu')).toBe(false);
  });

  it('devolve todos os itens com busca vazia e filtra a lista', () => {
    expect(filterEssentials([CPU_Z, BRAVE], '')).toEqual([CPU_Z, BRAVE]);
    expect(filterEssentials([CPU_Z, BRAVE], 'brave')).toEqual([BRAVE]);
  });
});

// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AsyncState,
  EssentialInstallProgress,
  EssentialInstallResult,
  EssentialListItem,
} from '../../electron/shared/ipc-types';

/**
 * Regressão da página App Essenciais PC: busca, seleção múltipla, confirmação
 * do lote, estado ocupado, falhas e ações individuais de cada linha.
 * `useEssentials` e as configurações são mockados na fronteira.
 */

const store = vi.hoisted<{
  confirmOnExecute: boolean;
  essentials: {
    state: AsyncState<EssentialListItem[]>;
    reload: ReturnType<typeof vi.fn>;
    installProgress: Record<string, EssentialInstallProgress>;
    installs: Record<string, EssentialInstallResult>;
    errors: Record<string, string>;
    running: Record<string, boolean>;
    install: ReturnType<typeof vi.fn>;
    cancelInstall: ReturnType<typeof vi.fn>;
    openPage: ReturnType<typeof vi.fn>;
    batch: { ids: string[]; index: number } | null;
    batchFailures: EssentialListItem[];
    installBatch: ReturnType<typeof vi.fn>;
    clearBatchFailures: ReturnType<typeof vi.fn>;
  };
}>(() => ({
  confirmOnExecute: true,
  essentials: {
    state: { status: 'loading' },
    reload: vi.fn(),
    installProgress: {},
    installs: {},
    errors: {},
    running: {},
    install: vi.fn(),
    cancelInstall: vi.fn(),
    openPage: vi.fn(),
    batch: null,
    batchFailures: [],
    installBatch: vi.fn(),
    clearBatchFailures: vi.fn(),
  },
}));

vi.mock('../hooks/use-essentials', () => ({
  useEssentials: () => store.essentials,
}));

vi.mock('../contexts/SettingsContext', () => ({
  useSettingsContext: () => ({ settings: { confirmOnExecute: store.confirmOnExecute } }),
}));

import EssentialsPage from './EssentialsPage';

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

const WINRAR: EssentialListItem = {
  id: 'winrar',
  name: 'WinRAR',
  description: 'Compacta e extrai arquivos',
  packageId: 'RARLab.WinRAR',
  pageUrl: 'https://example.com/winrar',
  warning: 'A versão de avaliação dura 40 dias.',
};

function essentials(overrides: Partial<typeof store.essentials> = {}) {
  store.essentials = {
    state: { status: 'success', data: [CPU_Z, BRAVE, WINRAR] },
    reload: vi.fn(),
    installProgress: {},
    installs: {},
    errors: {},
    running: {},
    install: vi.fn(),
    cancelInstall: vi.fn(),
    openPage: vi.fn(),
    batch: null,
    batchFailures: [],
    installBatch: vi.fn(),
    clearBatchFailures: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  store.confirmOnExecute = true;
  essentials();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('EssentialsPage — estados', () => {
  it('mostra o esqueleto enquanto carrega', () => {
    essentials({ state: { status: 'loading' } });

    render(<EssentialsPage />);

    expect(document.querySelectorAll('[data-skeleton="card"]')).toHaveLength(3);
    expect(document.querySelector('[data-skeleton="grid"]')).toBeNull();
    expect(screen.queryByText('App Essenciais PC')).toBeNull();
  });

  it('mostra o erro e o botão de tentar novamente', () => {
    essentials({ state: { status: 'error', error: 'winget não encontrado' } });

    render(<EssentialsPage />);

    expect(screen.getByText('Erro ao carregar os programas essenciais')).toBeDefined();
    expect(screen.getByText('winget não encontrado')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeDefined();
  });
});

describe('EssentialsPage — conteúdo e busca', () => {
  it('renderiza o herói, as linhas e a nota de rodapé', () => {
    render(<EssentialsPage />);

    expect(screen.getByText('App Essenciais PC')).not.toBeNull();
    expect(screen.getByText('CPU-Z')).not.toBeNull();
    expect(screen.getByText('CPUID.CPU-Z')).not.toBeNull();
    expect(screen.getByText(/Marque os programas/)).not.toBeNull();
  });

  it('busca por nome, descrição e pacote, com contador', () => {
    render(<EssentialsPage />);
    const search = screen.getByRole('searchbox', { name: 'Buscar programas' });

    fireEvent.change(search, { target: { value: 'brave' } });
    expect(screen.getAllByTestId(/essential-row-/)).toHaveLength(1);
    expect(screen.getByText('1 de 3 encontrados')).not.toBeNull();

    fireEvent.change(search, { target: { value: 'memoria' } });
    expect(screen.getAllByTestId(/essential-row-/)).toHaveLength(1);
    expect(screen.getByText('CPU-Z')).not.toBeNull();
  });

  it('mostra estado vazio e limpa a busca', () => {
    render(<EssentialsPage />);
    const search = screen.getByRole('searchbox', { name: 'Buscar programas' });

    fireEvent.change(search, { target: { value: 'zzzz' } });
    expect(screen.getByText('Nenhum programa encontrado')).not.toBeNull();
    expect(screen.queryAllByTestId(/essential-row-/)).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getAllByTestId(/essential-row-/)).toHaveLength(3);
  });

  it('usa ícone de fallback com token do tema para programa desconhecido', () => {
    essentials({
      state: {
        status: 'success',
        data: [{ ...CPU_Z, id: 'desconhecido', name: 'Programa X', packageId: 'xyz.pkg' }],
      },
    });
    render(<EssentialsPage />);

    const row = screen.getByTestId('essential-row-desconhecido');
    expect(row.querySelector('[data-testid="essential-icon"] svg')?.getAttribute('class')).toMatch(
      /text-primary/
    );
  });
});

describe('EssentialsPage — seleção e lote', () => {
  it('seleciona, seleciona todos e limpa', () => {
    render(<EssentialsPage />);

    expect(screen.getByText('0 de 3 selecionados')).not.toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Instalar selecionados' }) as HTMLButtonElement).disabled
    ).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar CPU-Z' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar Brave' }));
    expect(screen.getByText('2 de 3 selecionados')).not.toBeNull();
    expect(
      (screen.getByRole('checkbox', { name: /Selecionar todos/ }) as HTMLInputElement).indeterminate
    ).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: /Selecionar todos/ }));
    expect(screen.getByText('3 de 3 selecionados')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Limpar seleção' }));
    expect(screen.getByText('0 de 3 selecionados')).not.toBeNull();
  });

  it('poda a seleção quando a busca esconde um item', () => {
    render(<EssentialsPage />);
    const search = screen.getByRole('searchbox', { name: 'Buscar programas' });

    fireEvent.click(screen.getByRole('checkbox', { name: /Selecionar todos/ }));
    fireEvent.change(search, { target: { value: 'brave' } });

    expect(screen.getByText('1 de 1 selecionados')).not.toBeNull();
    expect(
      (screen.getByRole('checkbox', { name: 'Selecionar Brave' }) as HTMLInputElement).checked
    ).toBe(true);
    expect(screen.queryByRole('checkbox', { name: 'Selecionar CPU-Z' })).toBeNull();

    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getByText('1 de 3 selecionados')).not.toBeNull();
  });

  it('instala um programa individualmente', () => {
    render(<EssentialsPage />);
    const row = screen.getByTestId('essential-row-cpu-z');

    fireEvent.click(within(row).getByRole('button', { name: 'Instalar' }));

    expect(store.essentials.install).toHaveBeenCalledWith(CPU_Z);
  });

  it('pede confirmação antes do lote', () => {
    render(<EssentialsPage />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar CPU-Z' }));
    fireEvent.click(screen.getByRole('button', { name: 'Instalar selecionados' }));

    expect(store.essentials.installBatch).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Instalar 1 programa?')).not.toBeNull();
    expect(within(dialog).getByText('CPUID.CPU-Z')).not.toBeNull();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Instalar 1 programa' }));
    expect(store.essentials.installBatch).toHaveBeenCalledWith([CPU_Z]);
  });

  it('cancela a confirmação sem instalar', () => {
    render(<EssentialsPage />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar CPU-Z' }));
    fireEvent.click(screen.getByRole('button', { name: 'Instalar selecionados' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(store.essentials.installBatch).not.toHaveBeenCalled();
  });

  it('instala direto quando confirmOnExecute está desligado', () => {
    store.confirmOnExecute = false;
    render(<EssentialsPage />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar CPU-Z' }));
    fireEvent.click(screen.getByRole('button', { name: 'Instalar selecionados' }));

    expect(screen.queryByText('Instalar 1 programa?')).toBeNull();
    expect(store.essentials.installBatch).toHaveBeenCalledWith([CPU_Z]);
  });

  it('trava seleção e busca durante o lote', () => {
    essentials({ batch: { ids: ['cpu-z', 'brave'], index: 1 } });
    render(<EssentialsPage />);

    expect(screen.getByRole('status').textContent).toBe('Instalando 1 de 2…');
    expect(
      (screen.getByRole('checkbox', { name: 'Selecionar CPU-Z' }) as HTMLInputElement).disabled
    ).toBe(true);
    expect(
      (screen.getByRole('searchbox', { name: 'Buscar programas' }) as HTMLInputElement).disabled
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Instalando…' }) as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('não deixa iniciar outro winget durante uma instalação individual', () => {
    essentials({ running: { 'cpu-z': true } });
    render(<EssentialsPage />);

    const braveRow = screen.getByTestId('essential-row-brave');
    expect(
      (within(braveRow).getByRole('button', { name: 'Instalar' }) as HTMLButtonElement).disabled
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Instalando…' }) as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('mostra falhas do lote e permite fechar o alerta', () => {
    essentials({ batchFailures: [WINRAR] });
    render(<EssentialsPage />);

    expect(screen.getByRole('alert').textContent).toContain('Falhou a instalação');
    expect(screen.getByRole('alert').textContent).toContain('WinRAR');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(store.essentials.clearBatchFailures).toHaveBeenCalledTimes(1);
  });

  it('mostra progresso, cancelamento e resultado individual na linha', () => {
    essentials({
      running: { 'cpu-z': true },
      installProgress: { 'cpu-z': { id: 'cpu-z', status: 'installing', percent: 45 } },
    });
    const first = render(<EssentialsPage />);
    const runningRow = screen.getByTestId('essential-row-cpu-z');
    expect(within(runningRow).getByText('Instalando…')).not.toBeNull();
    expect(within(runningRow).getByText('45%')).not.toBeNull();
    fireEvent.click(within(runningRow).getByRole('button', { name: 'Cancelar' }));
    expect(store.essentials.cancelInstall).toHaveBeenCalledWith('cpu-z');
    first.unmount();

    essentials({ installs: { 'cpu-z': { id: 'cpu-z', alreadyInstalled: false } } });
    render(<EssentialsPage />);
    expect(within(screen.getByTestId('essential-row-cpu-z')).getByText('Instalado')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Instalar de novo' })).not.toBeNull();
  });
});

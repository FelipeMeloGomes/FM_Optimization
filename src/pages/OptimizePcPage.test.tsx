// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  OptimizationProgress,
  OptimizationReport,
  OptimizationSummary,
  OptimizationTweakStatus,
} from '../../electron/shared/ipc-types';

/**
 * A página traduz o relatório do main em uma leitura simples: o que falta,
 * o que já está pronto e a lista completa com linguagem de usuário.
 * Os testes verificam texto visível, chamadas IPC e o fluxo de confirmação —
 * não uma reimplementação da página.
 */

const state = vi.hoisted(() => ({
  report: null as OptimizationReport | null,
  analysisError: null as string | null,
  admin: true,
  packaged: true,
  setSimulation: vi.fn(async () => {}),
  summary: {
    applied: ['tweaks-2'],
    failed: [],
    skipped: ['tweaks-1'],
    cancelled: false,
    requiresRestart: ['Ajuste pendente'],
  } as OptimizationSummary,
  applyError: null as string | null,
  analyze: vi.fn<() => Promise<OptimizationReport>>(),
  apply: vi.fn<() => Promise<OptimizationSummary>>(),
  cancel: vi.fn(async () => {}),
  elevate: vi.fn(async () => ({ launched: true, cancelled: false })),
  progressCb: null as ((progress: OptimizationProgress) => void) | null,
  toasts: [] as { type: string; title: string; description?: string }[],
}));

vi.mock('../components/EnhancedToast', () => ({
  showEnhancedToast: (options: { type: string; title: string; description?: string }) => {
    state.toasts.push(options);
  },
}));

vi.mock('../contexts/SettingsContext', () => ({
  useSettingsContext: () => ({ settings: { soundEnabled: false } }),
}));

import OptimizePcPage from './OptimizePcPage';

function tweak(
  id: string,
  name: string,
  status: OptimizationTweakStatus['status']
): OptimizationTweakStatus {
  return {
    id,
    area: 'interface',
    name,
    description: `Descrição de ${name}`,
    riskLevel: 'moderate',
    requiresAdmin: true,
    requiresRestart: status === 'pending',
    status,
    checks: [],
  };
}

function deferredApply() {
  let resolve!: (summary: OptimizationSummary) => void;
  const promise = new Promise<OptimizationSummary>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function sampleReport(): OptimizationReport {
  return {
    score: 5,
    applied: 1,
    pending: 1,
    unknown: 1,
    total: 3,
    areas: [
      { area: 'interface', label: 'Interface', applied: 1, total: 2, score: 5 },
      { area: 'rede', label: 'Rede', applied: 0, total: 1, score: null },
    ],
    tweaks: [
      tweak('tweaks-1', 'Debloat Visual do Windows', 'applied'),
      tweak('tweaks-2', 'Modo Gamer', 'pending'),
      tweak('builtin-32', 'Otimizar Efeitos Visuais', 'unknown'),
    ],
    generatedAt: new Date().toISOString(),
  };
}

async function analyzeAndWaitForSummary() {
  render(<OptimizePcPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Analisar PC' }));
  return screen.findByText('Faltam 1 ajuste para o PC ficar do seu jeito.', {
    selector: '.sr-only',
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  state.report = sampleReport();
  state.analysisError = null;
  state.admin = true;
  state.packaged = true;
  state.applyError = null;
  state.progressCb = null;
  state.toasts = [];
  state.summary = {
    applied: ['tweaks-2'],
    failed: [],
    skipped: ['tweaks-1'],
    cancelled: false,
    requiresRestart: ['Ajuste pendente'],
  };

  state.analyze.mockImplementation(async () => {
    if (state.analysisError) throw new Error(state.analysisError);
    return state.report as OptimizationReport;
  });
  state.apply.mockImplementation(async () => {
    if (state.applyError) throw new Error(state.applyError);
    state.progressCb?.({
      current: 1,
      total: 1,
      id: 'tweaks-2',
      name: 'Ajuste pendente',
      status: 'done',
    });
    return state.summary;
  });

  (window as unknown as { electronAPI: unknown }).electronAPI = {
    isAdmin: vi.fn(async () => state.admin),
    isPackaged: vi.fn(async () => state.packaged),
    setOptimizationSimulation: state.setSimulation,
    analyzeOptimization: state.analyze,
    applyOptimization: state.apply,
    cancelOptimization: state.cancel,
    elevateApp: state.elevate,
    onOptimizationProgress: (cb: (progress: OptimizationProgress) => void) => {
      state.progressCb = cb;
      return () => {
        state.progressCb = null;
      };
    },
  };
});

describe('OptimizePcPage', () => {
  it('mostra o modo simulação só em dev e não grava nada ao ligá-lo', async () => {
    state.packaged = false;
    render(<OptimizePcPage />);

    expect(screen.queryByRole('switch', { name: 'Modo simulação' })).toBeNull();
    const toggle = await screen.findByRole('switch', { name: 'Modo simulação' });
    fireEvent.click(toggle);

    await waitFor(() => expect(state.setSimulation).toHaveBeenCalledWith(true));
    expect(await screen.findByText(/Simulação ativa/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Analisar PC' })).toBeTruthy();
  });

  it('mostra o esqueleto da análise enquanto o relatório é calculado', () => {
    state.analyze.mockImplementationOnce(() => new Promise<OptimizationReport>(() => {}));

    const { container } = render(<OptimizePcPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Analisar PC' }));

    expect(screen.getByRole('status', { name: 'Analisando o PC…' })).toBeTruthy();
    expect(container.querySelector('[data-skeleton="analysis-status"]')).not.toBeNull();
    expect(container.querySelector('[data-skeleton="analysis-progress"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-skeleton="analysis-group"]').length).toBeGreaterThan(
      0
    );
    expect(container.querySelector('[data-skeleton="score"]')).toBeNull();
    expect(container.querySelector('[data-skeleton="area"]')).toBeNull();
  });

  it('só analisa quando o usuário clica', async () => {
    render(<OptimizePcPage />);

    expect(state.analyze).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Analisar PC' })).toBeTruthy();
    expect(screen.getByText(/Nenhuma análise feita ainda/)).toBeTruthy();
  });

  it('mostra o estado em linguagem simples e esconde índice e cobertura', async () => {
    await analyzeAndWaitForSummary();

    expect(screen.getByText(/1 de 3 já estão ativos/)).toBeTruthy();
    expect(screen.getByText(/Pronto: 1 · Falta: 1/)).toBeTruthy();
    expect(
      screen.getByRole('progressbar', { name: 'Pronto: 1 de 3 ajustes aplicados' })
    ).toBeTruthy();
    expect(screen.getByText('Vale aplicar: Tela e notificações')).toBeTruthy();
    expect(screen.queryByText('Índice de otimização')).toBeNull();
    expect(screen.queryByText('Cobertura')).toBeNull();
    expect(screen.queryByText(/A nota mede aderência ao plano/)).toBeNull();
  });

  it('mostra a lista completa com nomes e descrições simplificados', async () => {
    await analyzeAndWaitForSummary();

    expect(screen.getByText('Iniciar mais limpo')).toBeTruthy();
    expect(screen.getByText('Tira busca, Copilot, Widgets e sugestões do Iniciar.')).toBeTruthy();
    expect(screen.getByText('Menos efeitos na tela')).toBeTruthy();
    expect(screen.getByText('Efeitos visuais escolhidos')).toBeTruthy();
    expect(screen.getByText('Falta')).toBeTruthy();
    expect(screen.getByText('Não verificado')).toBeTruthy();
    expect(screen.getAllByText('Pronto').length).toBeGreaterThan(0);
    expect(screen.getByText('Precisa reiniciar o PC')).toBeTruthy();
    expect(screen.queryByText('Debloat Visual do Windows')).toBeNull();
    expect(screen.queryByText('Modo Gamer')).toBeNull();
    expect(screen.queryByText('Otimizar Efeitos Visuais')).toBeNull();

    const grupos = document.querySelector('[data-optimization-groups]');
    expect(grupos).not.toBeNull();
    expect(grupos?.className).toContain('flex-col');
    expect(grupos?.className).not.toContain('lg:grid-cols-2');
  });

  it('mantém o texto original quando o ajuste ainda não tem versão simplificada', async () => {
    state.report = {
      score: 10,
      applied: 1,
      pending: 0,
      unknown: 0,
      total: 1,
      areas: [],
      tweaks: [tweak('novo-ajuste', 'Ajuste recém-criado', 'applied')],
      generatedAt: new Date().toISOString(),
    };

    render(<OptimizePcPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Analisar PC' }));

    expect(await screen.findByText('Ajuste recém-criado')).toBeTruthy();
    expect(screen.getByText('Descrição de Ajuste recém-criado')).toBeTruthy();
  });

  it('diz que não falta nada quando todos os ajustes estão aplicados', async () => {
    state.report = {
      ...sampleReport(),
      applied: 2,
      pending: 0,
      unknown: 0,
      tweaks: [
        tweak('tweaks-1', 'Debloat Visual do Windows', 'applied'),
        tweak('tweaks-2', 'Modo Gamer', 'applied'),
      ],
    };

    render(<OptimizePcPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Analisar PC' }));

    expect(
      await screen.findByText('Não falta nenhum ajuste. Seu PC está do seu jeito.', {
        selector: '.sr-only',
      })
    ).toBeTruthy();
    expect(screen.getByText('Nada a aplicar por enquanto.')).toBeTruthy();
  });

  it('anima a frase de estado e aplica os tokens do tema', async () => {
    const frase = await analyzeAndWaitForSummary();

    expect(frase.parentElement?.className).toContain('blur-text');
    expect(frase.parentElement?.className).toContain('text-foreground');

    const barra = screen.getByRole('progressbar', {
      name: 'Pronto: 1 de 3 ajustes aplicados',
    });
    expect(barra.className).toContain('bg-secondary');
    expect(barra.querySelector('.bg-primary')).not.toBeNull();
    expect(screen.getByText('Vale aplicar: Tela e notificações').className).toContain(
      'text-primary'
    );
    expect(screen.getByText('Falta').className).toContain('text-primary');
    expect(screen.getByText('Não verificado').className).toContain('text-muted-foreground');
  });

  it('mostra erro de análise com nova tentativa', async () => {
    state.analysisError = 'acesso negado';
    render(<OptimizePcPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Analisar PC' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Não foi possível analisar o PC: acesso negado');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(state.analyze).toHaveBeenCalledTimes(2));
  });

  it('avisa sobre admin e não deixa aplicar sem elevar', async () => {
    state.admin = false;
    await analyzeAndWaitForSummary();

    const elevate = screen.getByRole('button', { name: 'Reiniciar como admin' });
    expect(elevate).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Aplicar 1 ajuste' }) as HTMLButtonElement).disabled
    ).toBe(true);

    fireEvent.click(elevate);
    await waitFor(() =>
      expect(state.elevate).toHaveBeenCalledWith(undefined, undefined, undefined, true)
    );
  });

  it('confirma, mostra progresso, sumário e reanalisa ao aplicar', async () => {
    const deferred = deferredApply();
    state.apply.mockImplementation(() => {
      state.progressCb?.({
        current: 1,
        total: 1,
        id: 'tweaks-2',
        name: 'Ajuste pendente',
        status: 'running',
      });
      return deferred.promise;
    });

    await analyzeAndWaitForSummary();

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar 1 ajuste' }));
    expect(screen.getByRole('dialog').textContent).toContain('Aplicar otimizações?');
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar agora' }));

    expect(await screen.findByText(/Aplicando 1 de 1: Ajuste pendente/)).toBeTruthy();
    deferred.resolve(state.summary);

    expect(await screen.findByText(/1 aplicado\(s\)/)).toBeTruthy();
    expect(screen.getByText(/Reinicie o PC para concluir/)).toBeTruthy();
    await waitFor(() => expect(state.analyze).toHaveBeenCalledTimes(2));
    expect(state.progressCb).toBeNull();
  });

  it('permite cancelar a aplicação em andamento', async () => {
    const deferred = deferredApply();
    state.apply.mockImplementation(() => deferred.promise);

    await analyzeAndWaitForSummary();

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar 1 ajuste' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar agora' }));
    await waitFor(() => expect(state.apply).toHaveBeenCalledTimes(1));

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(state.cancel).toHaveBeenCalledTimes(1));
  });
});

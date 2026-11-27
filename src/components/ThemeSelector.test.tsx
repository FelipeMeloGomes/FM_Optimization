// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../electron/shared/ipc-types';

/**
 * Regressão da troca de tema.
 *
 * Cada card precisa persistir o id real do tema (não o rótulo exibido) e o card
 * ativo é o único que ganha a borda primária e o sufixo "(ativo)" no nome
 * acessível. Sem isso, o usuário clica em "Automático" e o app salva outro tema.
 */

const state = vi.hoisted(() => ({
  settings: {} as Partial<AppSettings>,
  update: vi.fn(),
  exportData: vi.fn(async () => {}),
  importData: vi.fn(async (_file: File) => {}),
}));

vi.mock('../contexts/SettingsContext', () => ({
  useSettingsContext: () => ({
    settings: state.settings as AppSettings,
    update: state.update,
    loading: false,
    exportData: state.exportData,
    importData: state.importData,
  }),
}));

import { ThemeSelector } from './ThemeSelector';

beforeEach(() => {
  state.settings = { theme: 'dark' };
  state.update.mockClear();
});

describe('ThemeSelector', () => {
  it('lista apenas Glass Liquid, Tema Dark e Automático', () => {
    render(<ThemeSelector />);

    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.getByLabelText('Glass Liquid')).not.toBeNull();
    expect(screen.getByLabelText('Tema Dark (ativo)')).not.toBeNull();
    expect(screen.getByLabelText('Automático')).not.toBeNull();
    expect(screen.queryByText('Paper')).toBeNull();
    expect(screen.queryByText('Matrix')).toBeNull();
  });

  it('mostra nome e descrição de cada tema', () => {
    render(<ThemeSelector />);

    expect(screen.getByText('Glass Liquid')).not.toBeNull();
    expect(screen.getByText('Vidro transparente')).not.toBeNull();
    expect(screen.getByText('Tema Dark')).not.toBeNull();
    expect(screen.getByText('Tema escuro')).not.toBeNull();
    expect(screen.getByText('Automático')).not.toBeNull();
    expect(screen.getByText('Segue o Windows')).not.toBeNull();
  });

  it('destaca apenas o tema salvo', () => {
    state.settings = { theme: 'light' };
    render(<ThemeSelector />);

    const active = screen.getByLabelText('Glass Liquid (ativo)');
    expect(active.classList.contains('border-primary')).toBe(true);
    expect(active.classList.contains('border-border')).toBe(false);

    const inactive = screen.getByLabelText('Tema Dark');
    expect(inactive.classList.contains('border-primary')).toBe(false);
    expect(inactive.classList.contains('border-border')).toBe(true);
  });

  it('salva o id do tema clicado', () => {
    render(<ThemeSelector />);

    fireEvent.click(screen.getByLabelText('Glass Liquid'));
    expect(state.update).toHaveBeenCalledWith({ theme: 'light' });

    fireEvent.click(screen.getByLabelText('Automático'));
    expect(state.update).toHaveBeenCalledWith({ theme: 'auto' });

    fireEvent.click(screen.getByLabelText(/Tema Dark/));
    expect(state.update).toHaveBeenCalledWith({ theme: 'dark' });
  });

  it('mostra a prévia do vidro claro do Galdino', () => {
    render(<ThemeSelector />);

    const card = screen.getByLabelText('Glass Liquid');
    const preview = card.firstElementChild as HTMLElement;
    expect(preview.style.background).toContain('rgba(110, 200, 245, 0.47)');

    const miniCard = Array.from(preview.querySelectorAll<HTMLElement>('div')).find(
      (element) => element.style.backgroundColor === 'rgba(255, 255, 255, 0.47)'
    );
    expect(miniCard).toBeDefined();
  });
});

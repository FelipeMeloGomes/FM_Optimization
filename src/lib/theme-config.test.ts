import { describe, expect, it } from 'vitest';
import { resolveTheme, THEMES } from './theme-config';

describe('catálogo de temas', () => {
  it('oferece apenas Glass Liquid, Tema Dark e Automático', () => {
    expect(THEMES.map((theme) => [theme.id, theme.name])).toEqual([
      ['light', 'Glass Liquid'],
      ['dark', 'Tema Dark'],
      ['auto', 'Automático'],
    ]);
  });

  it('marca apenas o Tema Dark como escuro', () => {
    expect(THEMES.map((theme) => [theme.id, theme.isDark])).toEqual([
      ['light', false],
      ['dark', true],
      ['auto', false],
    ]);
  });

  it('usa o vidro claro do Galdino na prévia do Glass Liquid', () => {
    const light = THEMES.find((theme) => theme.id === 'light');

    expect(light?.preview).toEqual({
      bg: 'linear-gradient(135deg, rgba(110, 200, 245, 0.47), rgba(70, 160, 225, 0.35))',
      card: 'rgba(255, 255, 255, 0.47)',
      accent: '#0a4a66',
      text: '#0d1b2e',
    });
  });
});

describe('resolução do tema Automático', () => {
  it('usa Tema Dark quando o Windows está escuro', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
  });

  it('usa Glass Liquid quando o Windows está claro', () => {
    expect(resolveTheme('auto', false)).toBe('light');
  });

  it('respeita temas escolhidos manualmente', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });
});

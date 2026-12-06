import type { AppSettings } from '../../electron/shared/ipc-types';

/** Tema efetivamente aplicado na interface (nunca é `auto`). */
export type ThemeId = 'light' | 'dark';

export type ThemePreference = AppSettings['theme'];

export interface ThemeConfig {
  id: ThemePreference;
  name: string;
  description: string;
  cssSelector: string;
  isDark: boolean;
  preview: {
    bg: string;
    card: string;
    accent: string;
    text: string;
  };
  icon?: React.ComponentType<{ className?: string }>;
  signature?: {
    glowColor: string;
  };
}

export const THEMES: ThemeConfig[] = [
  {
    id: 'light',
    name: 'Glass Liquid',
    description: 'Vidro transparente',
    cssSelector: ':root',
    isDark: false,
    preview: {
      bg: 'linear-gradient(135deg, rgba(110, 200, 245, 0.47), rgba(70, 160, 225, 0.35))',
      card: 'rgba(255, 255, 255, 0.47)',
      accent: '#0a4a66',
      text: '#0d1b2e',
    },
  },
  {
    id: 'dark',
    name: 'Tema Dark',
    description: 'Tema escuro',
    cssSelector: ':root.dark',
    isDark: true,
    preview: { bg: '#08080e', card: '#10101a', accent: '#d4a017', text: '#e0dcd4' },
    signature: {
      glowColor: 'rgba(201, 162, 39, 0.6)',
    },
  },
  {
    id: 'auto',
    name: 'Automático',
    description: 'Segue o Windows',
    cssSelector: ':root',
    isDark: false,
    preview: {
      bg: 'linear-gradient(135deg, rgba(110, 200, 245, 0.47) 0%, rgba(110, 200, 245, 0.47) 50%, #08080e 50%, #08080e 100%)',
      card: 'rgba(255, 255, 255, 0.47)',
      accent: '#0a4a66',
      text: '#0d1b2e',
    },
  },
];

/** Resolve a preferência salva com o tema atual do Windows. */
export function resolveTheme(preference: ThemePreference, systemDark: boolean): ThemeId {
  if (preference === 'auto') return systemDark ? 'dark' : 'light';
  return preference;
}

export function getThemeById(id: ThemeId): ThemeConfig {
  return THEMES.find((t) => t.id === id) ?? THEMES[1];
}

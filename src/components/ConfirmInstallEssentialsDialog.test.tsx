// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EssentialListItem } from '../../electron/shared/ipc-types';
import { ConfirmInstallEssentialsDialog } from './ConfirmInstallEssentialsDialog';

function program(id: string, name: string, warning?: string): EssentialListItem {
  return {
    id,
    name,
    description: `${name} description`,
    packageId: `Vendor.${id}`,
    pageUrl: `https://example.com/${id}`,
    warning,
  };
}

function setup(items: EssentialListItem[], onConfirm = vi.fn(), onOpenChange = vi.fn()) {
  render(
    <ConfirmInstallEssentialsDialog
      open
      onOpenChange={onOpenChange}
      items={items}
      onConfirm={onConfirm}
    />
  );
  return { onConfirm, onOpenChange };
}

describe('ConfirmInstallEssentialsDialog', () => {
  it('lista os programas e o pacote de cada um', () => {
    setup([program('cpu-z', 'CPU-Z'), program('brave', 'Brave')]);

    expect(screen.getByText('Instalar 2 programas?')).not.toBeNull();
    expect(screen.getByText('CPU-Z')).not.toBeNull();
    expect(screen.getByText('Vendor.cpu-z')).not.toBeNull();
    expect(screen.getByText('Brave')).not.toBeNull();
  });

  it('usa singular para um programa e confirma', () => {
    const { onConfirm } = setup([program('cpu-z', 'CPU-Z')]);

    expect(screen.getByText('Instalar 1 programa?')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Instalar 1 programa' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('avisa quando há programa com warning', () => {
    setup([program('winrar', 'WinRAR', 'Licença de avaliação por 40 dias.')]);

    expect(screen.getByText(/1 programa selecionado tem aviso/)).not.toBeNull();
  });

  it('cancelar fecha sem confirmar', () => {
    const { onConfirm, onOpenChange } = setup([program('cpu-z', 'CPU-Z')]);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('usa tokens do tema', () => {
    setup([program('cpu-z', 'CPU-Z')]);

    expect(document.body.innerHTML).not.toMatch(/#[0-9a-f]{3,8}/i);
    expect(document.body.innerHTML).not.toContain('bg-white');
  });
});

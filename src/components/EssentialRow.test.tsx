// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EssentialListItem } from '../../electron/shared/ipc-types';
import { EssentialRow, type EssentialRowProps } from './EssentialRow';

const ITEM: EssentialListItem = {
  id: 'cpu-z',
  name: 'CPU-Z',
  description: 'Identifica o processador',
  packageId: 'CPUID.CPU-Z',
  pageUrl: 'https://example.com/cpu-z',
};

const WARNING_ITEM: EssentialListItem = {
  ...ITEM,
  id: 'msi-afterburner',
  name: 'MSI Afterburner',
  packageId: 'Guru3D.Afterburner',
  warning: 'Overclock pode causar instabilidade.',
};

const baseProps: EssentialRowProps = {
  item: ITEM,
  checked: false,
  onToggle: vi.fn(),
  isRunning: false,
  disabled: false,
  onInstall: vi.fn(),
  onCancelInstall: vi.fn(),
  onOpenPage: vi.fn(),
};

function renderRow(overrides: Partial<EssentialRowProps> = {}) {
  let props: EssentialRowProps = { ...baseProps, ...overrides };
  const view = render(
    <ul>
      <EssentialRow {...props} />
    </ul>
  );

  return {
    ...props,
    ...view,
    rerenderRow(next: Partial<EssentialRowProps>) {
      props = { ...props, ...next };
      view.rerender(
        <ul>
          <EssentialRow {...props} />
        </ul>
      );
      return props;
    },
  };
}

describe('EssentialRow', () => {
  it('mostra nome, pacote, descrição e aviso', () => {
    renderRow({ item: WARNING_ITEM });

    expect(screen.getByText('MSI Afterburner')).not.toBeNull();
    expect(screen.getByText('Guru3D.Afterburner')).not.toBeNull();
    expect(screen.getByText('Overclock pode causar instabilidade.')).not.toBeNull();
  });

  it('marca e desmarca pelo checkbox', () => {
    const { onToggle } = renderRow();
    const checkbox = screen.getByRole('checkbox', { name: 'Selecionar CPU-Z' });

    fireEvent.click(checkbox);

    expect(onToggle).toHaveBeenCalledWith('cpu-z');
  });

  it('instala, cancela e abre a página oficial', () => {
    const { onInstall, onOpenPage, onCancelInstall, rerenderRow } = renderRow();

    fireEvent.click(screen.getByRole('button', { name: 'Instalar' }));
    expect(onInstall).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Página oficial' }));
    expect(onOpenPage).toHaveBeenCalledTimes(1);

    rerenderRow({ isRunning: true });
    expect(screen.queryByRole('button', { name: 'Instalar' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancelInstall).toHaveBeenCalledTimes(1);
  });

  it('mostra progresso, instalado e erro', () => {
    const { rerenderRow } = renderRow({
      isRunning: true,
      progress: { id: 'cpu-z', status: 'downloading', percent: 45 },
    });

    expect(screen.getByText('Baixando pelo winget…')).not.toBeNull();
    expect(screen.getByText('45%')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Cancelar' })).not.toBeNull();

    rerenderRow({
      isRunning: false,
      progress: undefined,
      installed: { id: 'cpu-z', alreadyInstalled: false },
    });
    expect(screen.getByText('Instalado')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Instalar de novo' })).not.toBeNull();

    rerenderRow({ installed: undefined, error: 'hash do manifesto não confere' });
    expect(screen.getByText('hash do manifesto não confere')).not.toBeNull();
  });

  it('desabilita checkbox e instalação quando a página está ocupada', () => {
    renderRow({ disabled: true });

    expect(
      (screen.getByRole('checkbox', { name: 'Selecionar CPU-Z' }) as HTMLInputElement).disabled
    ).toBe(true);
    expect((screen.getByRole('button', { name: 'Instalar' }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('usa tokens do tema no ícone e no aviso', () => {
    const { container } = renderRow({ item: WARNING_ITEM });
    const icon = container.querySelector('[data-testid="essential-icon"] svg');

    expect(icon?.getAttribute('class')).toMatch(/text-(?:primary|info|warning|success)/);
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,8}/i);
    expect(container.innerHTML).not.toContain('text-gray-');
  });
});

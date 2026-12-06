import { AlertTriangle, ExternalLink, PackageCheck, Square } from 'lucide-react';
import type {
  EssentialInstallProgress,
  EssentialInstallResult,
  EssentialListItem,
} from '../../electron/shared/ipc-types';
import { getProgramStyle } from '../lib/essentials-style';
import { cn } from '../lib/utils';
import { Badge, Button, ErrorPanel, Progress } from './ui';

export interface EssentialRowProps {
  item: EssentialListItem;
  checked: boolean;
  onToggle: (id: string) => void;
  installed?: EssentialInstallResult;
  error?: string;
  progress?: EssentialInstallProgress;
  isRunning: boolean;
  disabled: boolean;
  onInstall: () => void;
  onCancelInstall: () => void;
  onOpenPage: () => void;
}

function progressStatus(progress?: EssentialInstallProgress): string {
  if (progress?.status === 'installing') return 'Instalando…';
  if (progress?.status === 'downloading') return 'Baixando pelo winget…';
  return 'Iniciando o winget…';
}

/** Uma linha da lista de essenciais: seleção, estado e ações do programa. */
export function EssentialRow({
  item,
  checked,
  onToggle,
  installed,
  error,
  progress,
  isRunning,
  disabled,
  onInstall,
  onCancelInstall,
  onOpenPage,
}: EssentialRowProps) {
  const style = getProgramStyle(item.id);
  const Icon = style.icon;
  const checkboxId = `essential-${item.id}`;
  const showProgress = isRunning || Boolean(progress);
  const installPercent = progress?.percent ?? null;

  return (
    <li
      data-testid={`essential-row-${item.id}`}
      className={cn(
        'flex flex-wrap items-start gap-3 px-4 py-3 transition-colors',
        checked && 'bg-primary/5'
      )}
    >
      <input
        id={checkboxId}
        type="checkbox"
        className="mt-3 size-4 shrink-0 accent-primary"
        aria-label={`Selecionar ${item.name}`}
        checked={checked}
        disabled={disabled}
        onChange={() => onToggle(item.id)}
      />

      <label htmlFor={checkboxId} className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
        <span
          data-testid="essential-icon"
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg',
            style.bgColor
          )}
        >
          <Icon className={cn('size-4', style.color)} aria-hidden="true" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-medium text-foreground">{item.name}</span>
            <Badge variant="secondary" className="font-mono text-[10px]">
              {item.packageId}
            </Badge>
            {installed ? (
              <Badge
                variant="outline"
                className="gap-1 border-success/20 bg-success/10 text-success"
              >
                <PackageCheck className="size-3" aria-hidden="true" />
                Instalado
              </Badge>
            ) : null}
          </span>

          <span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">
            {item.description}
          </span>

          {item.warning ? (
            <span className="mt-2 flex items-start gap-2 rounded-lg border border-warning/10 bg-warning/5 p-2.5">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
              <span className="text-[11px] leading-relaxed text-warning">{item.warning}</span>
            </span>
          ) : null}

          {error ? (
            <ErrorPanel
              variant="card"
              title={error}
              className="mt-2 gap-0 border-destructive/10 p-3"
              titleClassName="text-[11px] text-destructive leading-relaxed"
              icon={<AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" />}
            />
          ) : null}

          {showProgress ? (
            <span className="mt-2 block rounded-lg border border-border bg-background p-2.5">
              <span className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{progressStatus(progress)}</span>
                <span>{installPercent === null ? 'Carregando…' : `${installPercent}%`}</span>
              </span>
              <Progress
                value={installPercent ?? 0}
                className={cn('mt-2 h-1.5', installPercent === null && 'animate-pulse')}
              />
            </span>
          ) : null}
        </span>
      </label>

      <div className="flex w-full flex-wrap items-center gap-2 pl-10 sm:w-auto sm:justify-end sm:pl-0">
        {isRunning ? (
          <Button variant="destructive" size="sm" onClick={onCancelInstall} className="gap-1.5">
            <Square className="size-3" aria-hidden="true" />
            Cancelar
          </Button>
        ) : (
          <Button size="sm" onClick={onInstall} disabled={disabled} className="gap-1.5">
            <PackageCheck className="size-3" aria-hidden="true" />
            {installed ? 'Instalar de novo' : 'Instalar'}
          </Button>
        )}

        <Button variant="ghost" size="sm" onClick={onOpenPage} className="gap-1.5">
          <ExternalLink className="size-3" aria-hidden="true" />
          Página oficial
        </Button>
      </div>
    </li>
  );
}

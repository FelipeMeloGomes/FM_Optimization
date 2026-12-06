import { AlertTriangle } from 'lucide-react';
import type { EssentialListItem } from '../../electron/shared/ipc-types';
import { getProgramStyle } from '../lib/essentials-style';
import { cn } from '../lib/utils';
import { plural } from '../utils/format';
import { Badge, Button, Dialog, DialogContent, DialogTitle } from './ui';

export interface ConfirmInstallEssentialsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: EssentialListItem[];
  onConfirm: () => void;
}

/**
 * Confirmação do lote de essenciais: lista os programas, avisa sobre os que
 * têm observação e só dispara a instalação no botão explícito.
 */
export function ConfirmInstallEssentialsDialog({
  open,
  onOpenChange,
  items,
  onConfirm,
}: ConfirmInstallEssentialsDialogProps) {
  const actionLabel = `Instalar ${plural(items.length, 'programa', 'programas')}`;
  const warningCount = items.filter((item) => item.warning).length;
  const warningLabel =
    warningCount === 1
      ? '1 programa selecionado tem aviso'
      : `${warningCount} programas selecionados têm aviso`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md overflow-hidden p-0">
        <div className="border-b border-border bg-gradient-to-br from-primary/10 to-transparent p-6">
          <DialogTitle className="text-base">
            {`Instalar ${plural(items.length, 'programa', 'programas')}?`}
          </DialogTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            As instalações rodam uma por vez, na ordem abaixo. O winget confere o hash do manifesto
            antes de rodar.
          </p>
        </div>

        <div className="space-y-3 p-6">
          <ul className="max-h-48 space-y-1.5 overflow-y-auto overscroll-contain rounded-lg bg-muted/50 p-3">
            {items.map((item) => {
              const style = getProgramStyle(item.id);
              const Icon = style.icon;
              return (
                <li key={item.id} className="flex items-center gap-2.5 text-xs">
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-md',
                      style.bgColor
                    )}
                  >
                    <Icon className={cn('size-3.5', style.color)} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{item.name}</span>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {item.packageId}
                  </Badge>
                </li>
              );
            })}
          </ul>

          {warningCount > 0 ? (
            <div className="flex items-start gap-2 rounded-lg border border-warning/10 bg-warning/5 p-3 text-warning">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <p className="text-[11px] leading-relaxed">
                {`${warningLabel}. Leia antes de instalar.`}
              </p>
            </div>
          ) : null}

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button size="sm" onClick={onConfirm} className="flex-1">
              {actionLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { toErrorMessage } from '../../electron/shared/errors';
import type {
  EssentialInstallProgress,
  EssentialInstallResult,
  EssentialListItem,
} from '../../electron/shared/ipc-types';
import { showEnhancedToast } from '../components/EnhancedToast';
import { useSettingsContext } from '../contexts/SettingsContext';
import { plural } from '../utils/format';
import { useAsyncData } from './use-async-data';

export type EssentialInstallOutcome =
  | { status: 'installed'; result: EssentialInstallResult }
  | { status: 'already-installed'; result: EssentialInstallResult }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string };

export interface EssentialsBatchState {
  ids: string[];
  /** 1-based, como no ScriptExecutionContext. */
  index: number;
}

function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

export function useEssentials() {
  const { settings } = useSettingsContext();
  const { state, reload } = useAsyncData(() => window.electronAPI.getEssentials());
  const [installProgress, setInstallProgress] = useState<Record<string, EssentialInstallProgress>>(
    {}
  );
  const [installs, setInstalls] = useState<Record<string, EssentialInstallResult>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const [batch, setBatch] = useState<EssentialsBatchState | null>(null);
  const [batchFailures, setBatchFailures] = useState<EssentialListItem[]>([]);
  const batchRef = useRef(false);
  const mountedRef = useRef(true);
  const currentBatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    return window.electronAPI.onEssentialInstallProgress((data) => {
      setInstallProgress((prev) => ({ ...prev, [data.id]: data }));
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const runningId = currentBatchIdRef.current;
      // Só interrompe o que foi iniciado pelo lote; a instalação individual
      // mantém o comportamento atual de continuar após a navegação.
      if (batchRef.current && runningId) {
        window.electronAPI.cancelEssentialInstall(runningId).catch(() => undefined);
      }
    };
  }, []);

  const install = useCallback(
    async (
      item: EssentialListItem,
      options: { silent?: boolean } = {}
    ): Promise<EssentialInstallOutcome> => {
      setErrors((prev) => withoutKey(prev, item.id));
      setRunning((prev) => ({ ...prev, [item.id]: true }));

      try {
        const result = await window.electronAPI.installEssential(item.id);
        setInstalls((prev) => ({ ...prev, [item.id]: result }));

        if (result.alreadyInstalled) {
          if (!options.silent) {
            showEnhancedToast({
              type: 'info',
              title: `${item.name} já está instalado`,
              description: 'Nenhuma alteração foi feita neste PC.',
              sound: settings.soundEnabled,
            });
          }
          return { status: 'already-installed', result };
        }

        if (!options.silent) {
          showEnhancedToast({
            type: 'success',
            title: `${item.name} instalado`,
            description: 'Instalado pelo winget, com o hash do manifesto verificado.',
            sound: settings.soundEnabled,
          });
        }
        return { status: 'installed', result };
      } catch (error: unknown) {
        const message = toErrorMessage(error);
        if (message === 'Instalação cancelada.') {
          return { status: 'cancelled' };
        }

        setErrors((prev) => ({ ...prev, [item.id]: message }));
        if (!options.silent) {
          showEnhancedToast({ type: 'error', title: 'Falha na instalação', description: message });
        }
        return { status: 'failed', message };
      } finally {
        setRunning((prev) => ({ ...prev, [item.id]: false }));
        setInstallProgress((prev) => withoutKey(prev, item.id));
      }
    },
    [settings.soundEnabled]
  );

  const installBatch = useCallback(
    async (items: EssentialListItem[]) => {
      if (items.length === 0 || batchRef.current) return { failedIds: [] };

      batchRef.current = true;
      setBatchFailures([]);
      const failed: EssentialListItem[] = [];
      let successCount = 0;
      let cancelledCount = 0;
      const ids = items.map((item) => item.id);

      try {
        for (let index = 0; index < items.length; index += 1) {
          if (!mountedRef.current) break;
          setBatch({ ids, index: index + 1 });
          currentBatchIdRef.current = items[index].id;
          const outcome = await install(items[index], { silent: true });
          currentBatchIdRef.current = null;
          if (!mountedRef.current) break;
          if (outcome.status === 'failed') failed.push(items[index]);
          if (outcome.status === 'installed' || outcome.status === 'already-installed') {
            successCount += 1;
          }
          if (outcome.status === 'cancelled') cancelledCount += 1;
        }
      } finally {
        batchRef.current = false;
        currentBatchIdRef.current = null;
        if (mountedRef.current) {
          setBatch(null);
          setBatchFailures(failed);
        }
      }

      if (!mountedRef.current) return { failedIds: failed.map((item) => item.id) };

      const total = items.length;
      if (failed.length === 0 && cancelledCount === 0) {
        showEnhancedToast({
          type: 'success',
          title: plural(total, 'programa instalado', 'programas instalados'),
          description: 'Instalação em lote concluída pelo winget.',
          sound: settings.soundEnabled,
        });
      } else {
        showEnhancedToast({
          type: failed.length > 0 ? 'warning' : 'info',
          title: `${successCount} de ${total} instalados`,
          description:
            failed.length > 0
              ? 'Veja os que falharam na barra de seleção.'
              : 'Instalações canceladas foram ignoradas.',
          sound: settings.soundEnabled,
        });
      }

      return { failedIds: failed.map((item) => item.id) };
    },
    [install, settings.soundEnabled]
  );

  const cancelInstall = useCallback((id: string) => {
    window.electronAPI.cancelEssentialInstall(id).catch(() => undefined);
  }, []);

  const clearBatchFailures = useCallback(() => setBatchFailures([]), []);

  const openPage = useCallback((item: EssentialListItem) => {
    window.electronAPI.openEssentialPage(item.id).catch(() => undefined);
  }, []);

  return {
    state,
    reload,
    installProgress,
    installs,
    errors,
    running,
    install,
    cancelInstall,
    openPage,
    batch,
    batchFailures,
    installBatch,
    clearBatchFailures,
  };
}

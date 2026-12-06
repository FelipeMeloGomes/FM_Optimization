import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { EssentialListItem } from '../../electron/shared/ipc-types';
import { BulkSelectionToolbar } from '../components/BulkSelectionToolbar';
import { ConfirmInstallEssentialsDialog } from '../components/ConfirmInstallEssentialsDialog';
import { EssentialRow } from '../components/EssentialRow';
import { HeroBanner } from '../components/hero/HeroBanner';
import { PageSkeleton } from '../components/PageSkeleton';
import { Button, EmptyState, ErrorPanel, SearchInput } from '../components/ui';
import { useSettingsContext } from '../contexts/SettingsContext';
import { useEssentials } from '../hooks/use-essentials';
import { useListSelection } from '../hooks/use-list-selection';
import { filterEssentials } from '../lib/essentials-search';
import { HERO_ART } from '../lib/hero-art';
import { plural } from '../utils/format';

const EMPTY_ITEMS: EssentialListItem[] = [];

export default function EssentialsPage() {
  const {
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
  } = useEssentials();
  const { settings } = useSettingsContext();
  const [query, setQuery] = useState('');
  const [pendingBatch, setPendingBatch] = useState<EssentialListItem[]>([]);

  const allItems = state.status === 'success' ? state.data : EMPTY_ITEMS;
  const visible = useMemo(() => filterEssentials(allItems, query), [allItems, query]);
  const { selectedIds, selectedItems, toggle, selectAll, clear, availableIds } =
    useListSelection(visible);
  const anyRunning = Object.values(running).some(Boolean);
  const busy = batch !== null || anyRunning;

  const requestBatch = (items: EssentialListItem[]) => {
    if (items.length === 0 || busy) return;
    if (settings.confirmOnExecute) {
      setPendingBatch(items);
      return;
    }
    void installBatch(items);
  };

  if (state.status === 'loading') {
    return <PageSkeleton layout="cards" columns={1} label="Carregando programas essenciais…" />;
  }

  if (state.status === 'error') {
    return (
      <ErrorPanel
        title="Erro ao carregar os programas essenciais"
        message={state.error}
        className="gap-3 text-muted-foreground"
        icon={false}
        retryVariant="secondary"
        onRetry={reload}
      />
    );
  }

  return (
    <div className="space-y-6">
      <HeroBanner
        {...HERO_ART['/essenciais']}
        badge="Essenciais PC"
        path="/essenciais"
        title="App Essenciais PC"
        description="Utilitários para diagnosticar, monitorar, ajustar, personalizar, compactar, navegar, baixar e desinstalar programas no PC, além do runtime do DirectX para jogos antigos. Todos são instalados pelo winget, que baixa do canal oficial do fornecedor e confere o hash do manifesto antes de rodar."
      />

      <section aria-label="Programas essenciais" className="space-y-3">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full items-center gap-2 sm:max-w-md">
            <SearchInput
              ariaLabel="Buscar programas"
              wrapperClassName="w-full"
              placeholder="Buscar por nome, descrição ou pacote…"
              value={query}
              disabled={batch !== null}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <Button variant="ghost" size="sm" onClick={() => setQuery('')} className="gap-1.5">
                <X className="size-3.5" aria-hidden="true" />
                Limpar busca
              </Button>
            ) : null}
          </div>
          <p aria-live="polite" className="text-xs text-muted-foreground tabular-nums">
            {query.trim()
              ? `${visible.length} de ${allItems.length} encontrados`
              : plural(allItems.length, 'programa', 'programas')}
          </p>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card">
            <EmptyState
              icon={<Search className="size-6" aria-hidden="true" />}
              title="Nenhum programa encontrado"
              description="Ajuste a busca para ver outros programas."
            />
          </div>
        ) : (
          <>
            <BulkSelectionToolbar<EssentialListItem>
              checkboxId="select-all-essentials"
              availableIds={availableIds}
              selectedIds={selectedIds}
              selectedItems={selectedItems}
              onSelectAll={selectAll}
              onClear={clear}
              onApply={requestBatch}
              applying={busy}
              progress={batch ? { index: batch.index, total: batch.ids.length } : null}
              progressLabel={({ index, total }) => `Instalando ${index} de ${total}…`}
              failedItems={batchFailures}
              onDismissFailures={clearBatchFailures}
              getItemId={(item) => item.id}
              getItemName={(item) => item.name}
              applyLabel="Instalar selecionados"
              applyingLabel="Instalando…"
              failureLabel={(count) =>
                count === 1 ? 'Falhou a instalação' : 'Falharam as instalações'
              }
            />

            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <ul className="divide-y divide-border">
                {visible.map((item) => (
                  <EssentialRow
                    key={item.id}
                    item={item}
                    checked={selectedIds.has(item.id)}
                    onToggle={toggle}
                    installed={installs[item.id]}
                    error={errors[item.id]}
                    progress={installProgress[item.id]}
                    isRunning={running[item.id] === true}
                    disabled={busy}
                    onInstall={() => void install(item)}
                    onCancelInstall={() => cancelInstall(item.id)}
                    onOpenPage={() => openPage(item)}
                  />
                ))}
              </ul>
            </div>
          </>
        )}
      </section>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Marque os programas e use <strong>Instalar selecionados</strong>; eles são instalados em
        sequência. O winget confere o hash do manifesto antes de rodar e uma falha não interrompe os
        demais.
      </p>

      <ConfirmInstallEssentialsDialog
        open={pendingBatch.length > 0}
        onOpenChange={(open) => {
          if (!open) setPendingBatch([]);
        }}
        items={pendingBatch}
        onConfirm={() => {
          const items = pendingBatch;
          setPendingBatch([]);
          void installBatch(items);
        }}
      />
    </div>
  );
}

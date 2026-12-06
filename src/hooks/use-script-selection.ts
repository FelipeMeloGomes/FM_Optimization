import type { ScriptEntry } from '../../electron/shared/ipc-types';
import { useListSelection } from './use-list-selection';

/**
 * Seleção múltipla de tweaks dentro de uma página: guarda os ids marcados e
 * descarta os que deixam de estar visíveis quando os filtros mudam.
 */
export function useScriptSelection(availableScripts: ScriptEntry[]) {
  const selection = useListSelection(availableScripts);
  return {
    ...selection,
    selectedScripts: selection.selectedItems,
  };
}

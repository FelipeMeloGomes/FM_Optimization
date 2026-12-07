import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toErrorMessage } from '../../electron/shared/errors';
import type {
  OptimizationProgress,
  OptimizationReport,
  OptimizationSummary,
  OptimizationTweakStatus,
} from '../../electron/shared/ipc-types';
import { showEnhancedToast } from '../components/EnhancedToast';
import { HeroBanner } from '../components/hero/HeroBanner';
import { PageSkeleton } from '../components/PageSkeleton';
import BlurText from '../components/react-bits/BlurText';
import {
  AdminNotice,
  AsyncButton,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorPanel,
  Progress,
  Switch,
} from '../components/ui';
import { useSettingsContext } from '../contexts/SettingsContext';
import { useAdminStatus } from '../hooks/use-admin-status';
import { HERO_ART } from '../lib/hero-art';

const STATUS_LABELS: Record<OptimizationTweakStatus['status'], string> = {
  applied: 'Pronto',
  pending: 'Falta',
  unknown: 'Não verificado',
};

const STATUS_CLASSES: Record<OptimizationTweakStatus['status'], string> = {
  applied: 'text-muted-foreground',
  pending: 'text-primary',
  unknown: 'text-muted-foreground',
};

const AREA_ORDER = ['interface', 'privacidade', 'energia', 'jogos', 'input-lag', 'rede'] as const;

const AREA_LABELS: Record<string, string> = {
  interface: 'Tela e notificações',
  privacidade: 'Privacidade',
  energia: 'Energia',
  jogos: 'Jogos',
  'input-lag': 'Resposta mais rápida',
  rede: 'Internet',
};

/**
 * Os nomes técnicos continuam no catálogo; aqui o usuário vê o efeito prático.
 * ID sem tradução cai no nome original, para não esconder ajuste novo.
 */
const PLAIN_COPY: Record<string, { title: string; description: string }> = {
  'tweaks-1': {
    title: 'Iniciar mais limpo',
    description: 'Tira busca, Copilot, Widgets e sugestões do Iniciar.',
  },
  'tweaks-2': {
    title: 'Menos efeitos na tela',
    description: 'Desliga animações e transparência para responder mais rápido.',
  },
  'builtin-32': {
    title: 'Efeitos visuais escolhidos',
    description: 'Mantém só os efeitos que você quer ver.',
  },
  'cpu-20': {
    title: 'Sem avisos chatos',
    description: 'Evita notificações durante jogos ou trabalho.',
  },
  'apps-1': {
    title: 'Menos dados coletados',
    description: 'Reduz o que o Windows e os apps guardam sobre você.',
  },
  'tweaks-3': {
    title: 'PC não dorme sozinho',
    description: 'Evita que o PC desligue peças ou entre em suspensão.',
  },
  'tweaks-4': {
    title: 'Modo jogo ligado',
    description: 'O Windows dá prioridade ao jogo.',
  },
  'cpu-16': {
    title: 'Mais prioridade para jogos',
    description: 'Ajusta o Windows para focar no que está aberto.',
  },
  'inputlag-1': {
    title: 'Teclado mais ágil',
    description: 'Faz as teclas responderem mais rápido.',
  },
  'inputlag-2': {
    title: 'Mouse sem atraso',
    description: 'Tira a aceleração e deixa o ponteiro preciso.',
  },
  'inputlag-3': {
    title: 'Monitor mais rápido',
    description: 'Reduz o tempo entre o PC e a imagem na tela.',
  },
  'inputlag-5': {
    title: 'USBs sempre prontos',
    description: 'Impede que teclado e mouse “durmam” e atrasem.',
  },
  'inputlag-6': {
    title: 'Dados enviados na hora',
    description: 'Evita espera antes de enviar pela rede.',
  },
  'inputlag-8': {
    title: 'Mais memória livre',
    description: 'Libera memória para jogos e programas.',
  },
  'internet-7': {
    title: 'Velocidade toda livre',
    description: 'Usa toda a banda que sua internet oferece.',
  },
  'builtin-18': {
    title: 'Rede ajustada',
    description: 'Reduz atraso em jogos online e vídeos.',
  },
};

function plainCopy(tweak: OptimizationTweakStatus) {
  return PLAIN_COPY[tweak.id] ?? { title: tweak.name, description: tweak.description };
}

function areaLabel(area: string) {
  return AREA_LABELS[area] ?? 'Outros ajustes';
}

function uniqueAreas(tweaks: OptimizationTweakStatus[]) {
  return [...new Set(tweaks.map((tweak) => areaLabel(String(tweak.area))))];
}

/**
 * Página "Otimizar PC": análise sob demanda do estado atual contra o plano
 * curado de ajustes persistentes. O resultado é lido como estado simples —
 * o que falta, o que já está pronto e a lista completa em linguagem de usuário.
 *
 * A análise nunca roda no startup — o usuário decide quando consultar o
 * registro, o netsh e o powercfg.
 */
export default function OptimizePcPage() {
  const { settings } = useSettingsContext();
  const [report, setReport] = useState<OptimizationReport | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const { isAdmin, elevating, relaunchAsAdmin } = useAdminStatus({
    soundEnabled: settings.soundEnabled,
  });
  const [devMode, setDevMode] = useState(false);
  const [simulation, setSimulation] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [progress, setProgress] = useState<OptimizationProgress | null>(null);
  const [summary, setSummary] = useState<OptimizationSummary | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    window.electronAPI
      .isPackaged()
      .then((value) => {
        if (!cancelled) setDevMode(!value);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const analyze = useCallback(async () => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      setReport(await window.electronAPI.analyzeOptimization());
    } catch (error) {
      const message = toErrorMessage(error);
      setAnalysisError(message);
      showEnhancedToast({
        type: 'error',
        title: 'Não foi possível analisar o PC',
        description: message,
        duration: 'long',
        sound: settings.soundEnabled,
      });
    } finally {
      setAnalyzing(false);
    }
  }, [settings.soundEnabled]);

  const apply = useCallback(async () => {
    setConfirmOpen(false);
    setApplying(true);
    setApplyError(null);
    setSummary(null);
    setProgress(null);

    const unsubscribe = window.electronAPI.onOptimizationProgress(setProgress);
    try {
      const result = await window.electronAPI.applyOptimization();
      setSummary(result);
      showEnhancedToast({
        type: result.failed.length > 0 ? 'warning' : 'success',
        title: simulation ? 'Simulação concluída' : 'Otimização concluída',
        description: `${result.applied.length} ajuste(s) aplicado(s).`,
        duration: 'long',
        sound: settings.soundEnabled,
      });
      await analyze();
    } catch (error) {
      const message = toErrorMessage(error);
      setApplyError(message);
      showEnhancedToast({
        type: 'error',
        title: 'Não foi possível aplicar as otimizações',
        description: message,
        duration: 'long',
        sound: settings.soundEnabled,
      });
    } finally {
      unsubscribe();
      setApplying(false);
      setProgress(null);
    }
  }, [analyze, settings.soundEnabled, simulation]);

  const pending = report?.tweaks.filter((tweak) => tweak.status === 'pending') ?? [];
  const appliedTweaks = report?.tweaks.filter((tweak) => tweak.status === 'applied') ?? [];
  const canAnalyze = !analyzing && !applying;

  const headline = !report
    ? ''
    : pending.length === 0
      ? 'Não falta nenhum ajuste. Seu PC está do seu jeito.'
      : `Faltam ${pending.length} ajuste${pending.length === 1 ? '' : 's'} para o PC ficar do seu jeito.`;

  const pendingAreas = uniqueAreas(pending);
  const readyAreas = uniqueAreas(appliedTweaks);

  const groupedTweaks = report
    ? [
        ...AREA_ORDER.map((area) => ({
          key: area,
          label: areaLabel(area),
          tweaks: report.tweaks.filter((tweak) => String(tweak.area) === area),
        })).filter((group) => group.tweaks.length > 0),
        ...(() => {
          const others = report.tweaks.filter(
            (tweak) => !(AREA_ORDER as readonly string[]).includes(String(tweak.area))
          );
          return others.length > 0
            ? [{ key: 'outros', label: 'Outros ajustes', tweaks: others }]
            : [];
        })(),
      ]
    : [];

  const applyLabel =
    pending.length === 0
      ? 'Nada a aplicar'
      : pending.length === 1
        ? 'Aplicar 1 ajuste'
        : `Aplicar ${pending.length} ajustes`;

  return (
    <div className="space-y-6">
      <HeroBanner
        {...HERO_ART['/otimizar-pc']}
        badge="Otimizar PC"
        path="/otimizar-pc"
        title="Otimize seu PC em um clique"
        description="Comparamos o estado atual do Windows com 16 ajustes persistentes conhecidos. Você vê o que já está aplicado, o que falta e aplica tudo de uma vez com um ponto de restauração."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs text-muted-foreground">
          A análise consulta registro, rede e energia. Ela só começa quando você clicar no botão.
        </p>
        <AsyncButton
          onClick={() => void analyze()}
          disabled={!canAnalyze}
          loading={analyzing}
          loadingLabel="Analisando…"
          busyIcon={<Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          className="gap-1.5"
        >
          <Play className="size-4" aria-hidden="true" />
          {report ? 'Analisar novamente' : 'Analisar PC'}
        </AsyncButton>
      </div>

      {devMode && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-primary/30 bg-primary/5 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-foreground">Modo simulação (dev)</p>
            <p className="text-[11px] text-muted-foreground">
              A análise continua real; aplicar não grava registro, não cria ponto de restauração e
              não executa scripts.
            </p>
          </div>
          <Switch
            checked={simulation}
            onCheckedChange={(checked) => {
              setSimulation(checked);
              void window.electronAPI.setOptimizationSimulation(checked);
            }}
            aria-label="Modo simulação"
          />
        </div>
      )}

      {simulation && (
        <div
          role="status"
          className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-primary"
        >
          Simulação ativa — nenhuma alteração será gravada no Windows.
        </div>
      )}

      {analysisError && (
        <ErrorPanel
          variant="inline"
          title="Não foi possível analisar o PC"
          message={analysisError}
          messageSeparator=": "
          className="flex-wrap px-3 py-2"
          titleClassName="text-xs"
          messageClassName="text-xs"
          icon={false}
          retryLabel="Tentar de novo"
          onRetry={() => void analyze()}
        />
      )}

      {analyzing && !report && <PageSkeleton layout="analysis" label="Analisando o PC…" />}

      {!analyzing && !report && !analysisError && (
        <div className="rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center">
          <CircleHelp className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-foreground">Nenhuma análise feita ainda</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Clique em “Analisar PC” para ver o que falta e o que já está pronto.
          </p>
        </div>
      )}

      {report && (
        <>
          <Card className="border-border">
            <CardContent className="space-y-2 p-5">
              <BlurText
                text={headline}
                trigger="load"
                animateBy="words"
                className="text-xl font-semibold text-foreground"
              />
              <p className="text-xs text-muted-foreground">
                {report.applied} de {report.total} já estão ativos
                {report.unknown > 0
                  ? ` · ${report.unknown} ${report.unknown === 1 ? 'não verificado' : 'não verificados'}`
                  : ''}
              </p>
              <Progress
                value={report.total > 0 ? (report.applied / report.total) * 100 : 0}
                ariaLabel={`Pronto: ${report.applied} de ${report.total} ajustes aplicados`}
                className="h-2 max-w-xl"
              />
              <p className="text-[11px] text-muted-foreground">
                Pronto: {report.applied} · Falta: {pending.length}
              </p>
              {pending.length > 0 ? (
                <p className="text-xs font-medium text-primary">
                  Vale aplicar: {pendingAreas.join(', ')}
                </p>
              ) : (
                <p className="text-xs font-medium text-primary">Nada a aplicar por enquanto.</p>
              )}
              {readyAreas.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Já está pronto: {readyAreas.join(', ')}
                </p>
              )}
            </CardContent>
          </Card>

          {isAdmin === false && pending.length > 0 && (
            <AdminNotice
              compact
              icon={<Lock className="size-4 shrink-0 text-warning" aria-hidden="true" />}
              message={
                <p className="flex-1 text-xs text-warning">
                  Aplicar ajustes precisa de administrador. O resultado continua visível para
                  consulta.
                </p>
              }
              relaunching={elevating || applying}
              onRelaunch={() => void relaunchAsAdmin()}
            />
          )}

          <section aria-label="Ajustes pendentes" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
              <p className="text-sm font-medium text-foreground">
                {pending.length === 0
                  ? 'Nenhum ajuste pendente'
                  : `${pending.length} ${pending.length === 1 ? 'ajuste pendente' : 'ajustes pendentes'}`}
              </p>
              <Button
                size="sm"
                onClick={() => setConfirmOpen(true)}
                disabled={pending.length === 0 || applying || isAdmin !== true}
                className="gap-1.5"
              >
                {simulation ? 'Simular aplicação' : applyLabel}
              </Button>
            </div>

            {applying && (
              <div role="status" className="rounded-xl border border-border bg-card px-4 py-3">
                <p className="text-xs text-foreground">
                  {progress
                    ? `Aplicando ${progress.current} de ${progress.total}: ${progress.name}`
                    : 'Preparando a aplicação…'}
                </p>
                <Progress
                  value={progress ? (progress.current / progress.total) * 100 : 0}
                  ariaLabel="Progresso da otimização"
                  className="mt-2 h-1.5"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 gap-1.5"
                  onClick={() => void window.electronAPI.cancelOptimization()}
                >
                  <Square className="size-3" aria-hidden="true" />
                  Cancelar
                </Button>
              </div>
            )}

            {applyError && (
              <ErrorPanel
                variant="inline"
                title="Não foi possível aplicar as otimizações"
                message={applyError}
                messageSeparator=": "
                className="px-3 py-2"
                titleClassName="text-xs text-destructive"
                messageClassName="text-xs text-destructive"
                icon={false}
              />
            )}

            {summary && (
              <div
                role="status"
                className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-xs text-success"
              >
                <p className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  {summary.cancelled ? 'Aplicação cancelada' : 'Aplicação concluída'}
                </p>
                <p className="mt-1">
                  {summary.applied.length} aplicado(s) · {summary.failed.length} falha(s) ·{' '}
                  {summary.skipped.length} ignorado(s)
                </p>
                {summary.failed.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {summary.failed.map((failure) => (
                      <li key={failure.id}>
                        {failure.name}: {failure.error}
                      </li>
                    ))}
                  </ul>
                )}
                {summary.requiresRestart.length > 0 && (
                  <p className="mt-2 flex items-center gap-1.5">
                    <AlertTriangle className="size-3.5" aria-hidden="true" />
                    Reinicie o PC para concluir: {summary.requiresRestart.join(', ')}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  A lista completa dos {report.total} ajustes
                </p>
                <p className="text-xs text-muted-foreground">
                  Cada linha diz o que muda no seu dia a dia.
                </p>
              </div>

              <div data-optimization-groups className="flex flex-col gap-3">
                {groupedTweaks.map((group) => (
                  <Card key={group.key} className="border-border">
                    <CardContent className="space-y-3 p-4">
                      <p className="text-sm font-semibold text-primary">{group.label}</p>
                      <ul className="space-y-3">
                        {group.tweaks.map((tweak) => {
                          const copy = plainCopy(tweak);
                          return (
                            <li key={tweak.id} className="space-y-0.5">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <p className="text-xs font-medium text-foreground">{copy.title}</p>
                                <span
                                  className={`shrink-0 text-xs ${STATUS_CLASSES[tweak.status]}`}
                                >
                                  {STATUS_LABELS[tweak.status]}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground">
                                {copy.description}
                              </p>
                              {tweak.requiresRestart && (
                                <p className="text-[11px] text-warning">Precisa reiniciar o PC</p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aplicar otimizações?</DialogTitle>
            <DialogDescription>
              Um ponto de restauração será criado antes de aplicar {pending.length} ajuste(s) em
              sequência. Se um falhar, os demais continuam. Você poderá cancelar a qualquer momento.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void apply()} disabled={isAdmin !== true}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Aplicar agora
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

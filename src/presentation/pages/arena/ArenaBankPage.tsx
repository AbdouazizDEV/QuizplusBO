import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { generateArenaDrafts, useArenaAction, useArenaCoverage, useArenaQuestions } from '@application/arena/use-arena';
import { useLevelsQuery } from '@application/levels/use-levels';
import { ARENA_UNIVERSES, questionStatusLabel, universeLabel, type ArenaQuestionView } from '@domain/entities/arena';
import type { Profile } from '@domain/entities/profile';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { Pagination } from '@presentation/components/data/Pagination';
import { ProfilePickerField } from '@presentation/components/pickers/ProfilePickerField';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Input } from '@presentation/components/ui/Input';
import { Select } from '@presentation/components/ui/Select';
import { toastApiError } from '@shared/lib/api-error-toast';
import { formatNumber } from '@shared/lib/format';
import { formatProfileLabel } from '@shared/lib/profile-label';
import { useDebouncedValue } from '@shared/lib/use-debounced-value';
import { ArenaTabs } from './ArenaTabs';
import { useArenaEditionKey } from './arena-selection';

type LivePool = 'campus' | 'finale';
type ListPool = '' | 'drafts' | 'ready' | 'live_campus' | 'live_finale';

const LIMIT = 12;

const LIVE_POOL_OPTIONS = [
  { value: 'campus' as const, label: 'Matchs live samedi (arbitre)', hint: 'Tableau 20 → 10 → 5' },
  { value: 'finale' as const, label: 'Scène finale (arbitre)', hint: 'Top 5 sur scène' },
];

export default function ArenaBankPage() {
  const levels = useLevelsQuery();
  const coverage = useArenaCoverage();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [universeFilter, setUniverseFilter] = useState('');
  const [listPool, setListPool] = useState<ListPool>('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const editionKey = useArenaEditionKey();
  const [exporting, setExporting] = useState<'json' | 'xlsx' | 'pdf' | null>(null);

  const questionsQuery = useArenaQuestions({
    page,
    limit: LIMIT,
    status: status || undefined,
    universe: universeFilter || undefined,
    pool: listPool || undefined,
    search: debouncedSearch || undefined,
    edition_key: editionKey || undefined,
  });

  const [draftOverlay, setDraftOverlay] = useState<ArenaQuestionView[]>([]);
  const [authorId, setAuthorId] = useState<string | null>(null);
  const [authorLabel, setAuthorLabel] = useState<string | null>(null);
  const [actorId, setActorId] = useState<string | null>(null);
  const [actorLabel, setActorLabel] = useState<string | null>(null);
  const [universe, setUniverse] = useState<string>(ARENA_UNIVERSES[0].code);
  const [difficulty, setDifficulty] = useState('Z0');
  const [count, setCount] = useState(2);
  const [livePool, setLivePool] = useState<LivePool>('campus');
  const [busy, setBusy] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const items = useMemo(() => {
    const remote = questionsQuery.data?.items ?? questionsQuery.data?.questions ?? [];
    if (page !== 1 || draftOverlay.length === 0) return remote;
    const map = new Map<string, ArenaQuestionView>();
    for (const row of draftOverlay) map.set(row.id, row);
    for (const row of remote) map.set(row.id, row);
    return [...map.values()];
  }, [draftOverlay, page, questionsQuery.data?.items, questionsQuery.data?.questions]);

  const total = questionsQuery.data?.total ?? items.length;
  const act = useArenaAction(async (job: () => Promise<unknown>) => job());

  const exportBank = async (format: 'json' | 'xlsx' | 'pdf') => {
    setExporting(format);
    try {
      const query = {
        status: status || undefined,
        universe: universeFilter || undefined,
        pool: listPool || undefined,
        search: debouncedSearch || undefined,
        edition_key: editionKey || undefined,
      };
      const stem = `arena-banque-${editionKey || 'arena'}`;
      if (format === 'json') {
        const doc = await apiClient.get<BankExport>(Endpoints.arena.bankExport, query);
        if (doc.counts.exported !== doc.counts.matching) {
          throw new Error('Le fichier ne couvre pas tout le filtre.');
        }
        saveFile(`${stem}.json`, JSON.stringify(doc, null, 2), 'application/json');
        toast.success(
          `${formatNumber(doc.counts.exported)} questions exportées, identique au filtre (${formatNumber(doc.counts.matching)}).`,
        );
      } else if (format === 'xlsx') {
        saveBlob(`${stem}.xlsx`, await apiClient.download(Endpoints.arena.bankExportXlsx, query));
        toast.success('Classeur Excel prêt pour la revue éditoriale.');
      } else {
        saveBlob(`${stem}.pdf`, await apiClient.download(Endpoints.arena.bankExportPdf, query));
        toast.success('PDF prêt pour la revue éditoriale.');
      }
    } catch (error) {
      toastApiError(error);
    } finally {
      setExporting(null);
    }
  };

  const generate = async () => {
    if (!authorId) return;
    setBusy(true);
    try {
      const created = await generateArenaDrafts({
        author_id: authorId,
        universe,
        difficulty,
        count,
      });
      const rows = created.questions ?? [];
      setDraftOverlay((current) => [...rows, ...current]);
      setPage(1);
      setListPool('drafts');
      setStatus('');
      toast.success(`${rows.length} brouillon${rows.length > 1 ? 's' : ''} créé${rows.length > 1 ? 's' : ''}. Soumets puis fais valider.`);
      void questionsQuery.refetch();
    } catch (error) {
      toastApiError(error);
    } finally {
      setBusy(false);
    }
  };

  const run = async (label: string, job: () => Promise<unknown>) => {
    try {
      await act.mutateAsync(job);
      toast.success(label);
      setDraftOverlay([]);
      void questionsQuery.refetch();
      void coverage.refetch();
    } catch (error) {
      toastApiError(error);
    }
  };

  const putInLiveReserve = (questionId: string) => {
    if (!actorId) {
      toast.error('Choisis d’abord l’acteur (relecteur / préparateur).');
      return;
    }
    void run(
      livePool === 'finale' ? 'Question prête pour la scène finale.' : 'Question prête pour les matchs live samedi.',
      () => apiClient.post(Endpoints.arena.bankReserve(questionId), { kind: livePool }),
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Arena"
        title="Banque live / arbitre"
        description="Questions pour les affrontements qui nécessitent un arbitre : tableau samedi et scène. Les quiz individuels lun–jeu viennent de la banque Quiz classique."
      />
      <ArenaTabs />

      <Card className="border-brand-500/20 bg-gradient-to-br from-[#FFF8F0] to-white dark:from-[#2a2218] dark:to-surface">
        <CardBody className="space-y-3">
          <p className="text-sm font-bold text-foreground">À quoi sert cette banque ?</p>
          <ol className="grid gap-2 text-sm text-muted md:grid-cols-3">
            <li className="rounded-[16px] bg-white/80 px-3 py-2 dark:bg-surfaceMuted/60">
              <span className="font-bold text-foreground">1. Générer</span>
              <br />Brouillons IA pour le live.
            </li>
            <li className="rounded-[16px] bg-white/80 px-3 py-2 dark:bg-surfaceMuted/60">
              <span className="font-bold text-foreground">2. Relire</span>
              <br />Soumettre puis valider (pas l’auteur).
            </li>
            <li className="rounded-[16px] bg-white/80 px-3 py-2 dark:bg-surfaceMuted/60">
              <span className="font-bold text-foreground">3. Réserver</span>
              <br />Matchs samedi ou scène top 5.
            </li>
          </ol>
        </CardBody>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary label="Validées" value={formatNumber(coverage.data?.validated ?? 0)} />
        <Summary label="En réserve live" value={formatNumber(coverage.data?.reserve ?? 0)} />
        <Summary label="Déjà jouées" value={formatNumber(coverage.data?.played ?? 0)} />
        <Summary label="Liste filtrée" value={formatNumber(total)} />
      </div>

      <Card>
        <CardHeader
          title="Qui agit ?"
          description="Un seul acteur pour toute la page. L’auteur ne valide pas sa propre question."
        />
        <CardBody className="grid gap-4 lg:grid-cols-2">
          <ProfilePickerField
            label="Acteur (relecteur / préparateur)"
            value={actorId}
            displayLabel={actorLabel}
            onChange={(id, profile) => {
              setActorId(id);
              setActorLabel(profile ? formatProfileLabel(profile as Profile) : null);
            }}
          />
          <Select
            label="Destination live"
            value={livePool}
            onChange={(event) => setLivePool(event.target.value as LivePool)}
            options={LIVE_POOL_OPTIONS.map((item) => ({
              value: item.value,
              label: `${item.label} — ${item.hint}`,
            }))}
          />
        </CardBody>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,22rem)_1fr]">
        <Card className="h-fit xl:sticky xl:top-4">
          <CardHeader title="Créer des brouillons" description="1 à 8 questions, format Quizz+." />
          <CardBody className="space-y-4">
            <ProfilePickerField
              label="Auteur"
              value={authorId}
              displayLabel={authorLabel}
              onChange={(id, profile) => {
                setAuthorId(id);
                setAuthorLabel(profile ? formatProfileLabel(profile as Profile) : null);
              }}
            />
            <Select
              label="Univers"
              value={universe}
              onChange={(event) => setUniverse(event.target.value)}
              options={ARENA_UNIVERSES.map((item) => ({ value: item.code, label: item.label }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Difficulté"
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value)}
                options={
                  (levels.data ?? []).length
                    ? (levels.data ?? []).map((level) => ({ value: level.code, label: `${level.code}` }))
                    : [{ value: 'Z0', label: 'Z0' }]
                }
              />
              <Input
                label="Nombre"
                type="number"
                min={1}
                max={8}
                value={count}
                onChange={(event) => setCount(Math.min(8, Math.max(1, Number(event.target.value) || 1)))}
              />
            </div>
            <Button className="w-full" disabled={!authorId || busy} loading={busy} onClick={() => void generate()}>
              Générer
            </Button>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardBody className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Input
                label="Rechercher"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Texte de la question…"
              />
              <Select
                label="État"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'Tous' },
                  { value: 'draft', label: 'Brouillon' },
                  { value: 'in_review', label: 'En relecture' },
                  { value: 'validated', label: 'Validée' },
                ]}
              />
              <Select
                label="Univers"
                value={universeFilter}
                onChange={(event) => {
                  setUniverseFilter(event.target.value);
                  setPage(1);
                }}
                options={[{ value: '', label: 'Tous' }, ...ARENA_UNIVERSES.map((item) => ({ value: item.code, label: item.label }))]}
              />
              <Select
                label="Filtre live"
                value={listPool}
                onChange={(event) => {
                  setListPool(event.target.value as ListPool);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'Toute la banque' },
                  { value: 'drafts', label: 'À traiter' },
                  { value: 'ready', label: 'Validées à réserver' },
                  { value: 'live_campus', label: 'Réserve matchs samedi' },
                  { value: 'live_finale', label: 'Réserve scène' },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardBody className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Cette page en montre {formatNumber(items.length)} sur {formatNumber(total)}. L’export reprend les {formatNumber(total)} questions du filtre, en Excel, en PDF ou en JSON : identifiant, version, énoncé, options, clé, explication, univers, difficulté, source et état.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button loading={exporting === 'xlsx'} disabled={exporting !== null} onClick={() => void exportBank('xlsx')}>
                  Exporter Excel
                </Button>
                <Button variant="secondary" loading={exporting === 'pdf'} disabled={exporting !== null} onClick={() => void exportBank('pdf')}>
                  Exporter PDF
                </Button>
                <Button variant="outline" loading={exporting === 'json'} disabled={exporting !== null} onClick={() => void exportBank('json')}>
                  Exporter JSON
                </Button>
              </div>
            </CardBody>
          </Card>

          {questionsQuery.isLoading ? (
            <Card>
              <CardBody>
                <p className="text-sm text-muted">Chargement des questions…</p>
              </CardBody>
            </Card>
          ) : null}

          {!questionsQuery.isLoading && items.length === 0 ? (
            <Card>
              <CardBody>
                <p className="text-sm text-muted">Aucune question pour ces filtres. Génère un brouillon ou élargis la recherche.</p>
              </CardBody>
            </Card>
          ) : null}

          <div className="space-y-3">
            {items.map((question) => {
              const own = Boolean(actorId && question.author_id && actorId === question.author_id);
              const isValidated = question.status === 'validated' && !question.played_at;
              const isDraft = question.status === 'draft';
              const isReview = question.status === 'in_review';
              return (
                <Card key={question.id}>
                  <CardBody className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="brand">{universeLabel(question.universe)}</Badge>
                      <Badge tone={statusTone(question.status)}>{questionStatusLabel(question.status)}</Badge>
                      {question.difficulty_label ? <Badge tone="accent">{question.difficulty_label}</Badge> : null}
                      {question.live_target === 'live_campus' ? <Badge tone="success">Matchs samedi</Badge> : null}
                      {question.live_target === 'live_finale' ? <Badge tone="info">Scène finale</Badge> : null}
                      {question.played_at ? <Badge tone="warning">Déjà jouée</Badge> : null}
                    </div>
                    <p className="text-base font-bold leading-snug text-foreground">{question.question_text || 'Énoncé manquant'}</p>
                    {question.explanation ? <p className="text-sm text-muted">{question.explanation}</p> : null}

                    <div className="flex flex-wrap gap-2">
                      {isDraft ? (
                        <Button
                          size="sm"
                          disabled={!actorId || act.isPending}
                          onClick={() => void run('Question soumise à relecture.', () => apiClient.post(Endpoints.arena.bankSubmit(question.id), { actor_id: actorId }))}
                        >
                          Soumettre
                        </Button>
                      ) : null}
                      {isReview ? (
                        <Button
                          size="sm"
                          disabled={!actorId || own || act.isPending}
                          onClick={() => void run('Question validée.', () => apiClient.post(Endpoints.arena.bankValidate(question.id), { actor_id: actorId }))}
                        >
                          Valider
                        </Button>
                      ) : null}
                      {isValidated ? (
                        <Button size="sm" disabled={act.isPending} onClick={() => putInLiveReserve(question.id)}>
                          {livePool === 'finale' ? 'Réserver pour la scène' : 'Réserver pour le live samedi'}
                        </Button>
                      ) : null}
                      {(isDraft || isReview) && showAdvanced ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!actorId || act.isPending}
                          onClick={() => void run('Question retirée.', () => apiClient.post(Endpoints.arena.bankRetire(question.id), { actor_id: actorId }))}
                        >
                          Retirer
                        </Button>
                      ) : null}
                    </div>
                    {own && isReview ? <p className="text-xs text-muted">L’auteur ne peut pas valider sa propre question — change d’acteur.</p> : null}
                    {!actorId && (isDraft || isReview || isValidated) ? (
                      <p className="text-xs text-warning">Choisis un acteur en haut pour continuer.</p>
                    ) : null}
                  </CardBody>
                </Card>
              );
            })}
          </div>

          <Pagination
            page={questionsQuery.data?.page ?? page}
            limit={questionsQuery.data?.limit ?? LIMIT}
            total={total}
            onPageChange={(next) => {
              setDraftOverlay([]);
              setPage(next);
            }}
          />

          <div className="pt-1">
            <button
              type="button"
              className="text-sm font-semibold text-muted underline-offset-2 hover:text-foreground hover:underline"
              onClick={() => setShowAdvanced((value) => !value)}
            >
              {showAdvanced ? 'Masquer les actions avancées' : 'Actions avancées (retirer, verrouiller)'}
            </button>
            {showAdvanced ? (
              <p className="mt-2 text-xs text-muted">
                Verrouillage et retrait restent disponibles pour le support. Les quiz individuels lun–jeu ne passent pas par cette banque.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

type BankExport = {
  schema_version: string;
  scope: { edition_key: string };
  counts: { matching: number; exported: number };
};

function saveFile(name: string, contents: string, type: string) {
  saveBlob(name, new Blob([contents], { type }));
}

function saveBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function statusTone(status: string): 'neutral' | 'warning' | 'success' | 'info' {
  if (status === 'validated') return 'success';
  if (status === 'in_review') return 'info';
  if (status === 'draft') return 'warning';
  return 'neutral';
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-[#FFF6E8] p-4 dark:bg-[#3a2a18]">
      <p className="text-2xs font-bold uppercase tracking-widest text-muted">{label}</p>
      <p className="mt-1 text-2xl font-black text-foreground">{value}</p>
    </div>
  );
}

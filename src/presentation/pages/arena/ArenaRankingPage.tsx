import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { arenaKeys, useArenaAction, useArenaEdition, useArenaRanking, useArenaSuddenDeath } from '@application/arena/use-arena';
import type { ArenaRankingRow } from '@domain/entities/arena';
import type { Profile } from '@domain/entities/profile';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ProfilePickerField } from '@presentation/components/pickers/ProfilePickerField';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Select } from '@presentation/components/ui/Select';
import { Textarea } from '@presentation/components/ui/Textarea';
import { toastApiError } from '@shared/lib/api-error-toast';
import { ABSENT, formatDuration, formatNumber } from '@shared/lib/format';
import { formatProfileLabel } from '@shared/lib/profile-label';
import { ArenaCampusCupCard } from './ArenaCampusCupCard';
import { ArenaGrandFinalistsCard } from './ArenaGrandFinalistsCard';
import { ArenaTabs } from './ArenaTabs';

type SdAnswer = 'correct' | 'wrong' | 'absent' | 'late';

export default function ArenaRankingPage() {
  const edition = useArenaEdition();
  const queryClient = useQueryClient();
  const [periodId, setPeriodId] = useState('');
  const ranking = useArenaRanking(periodId);
  const sudden = useArenaSuddenDeath(periodId);
  const [actorId, setActorId] = useState<string | null>(null);
  const [actorLabel, setActorLabel] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState('');
  const [action, setAction] = useState('suspend');
  const [reason, setReason] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, SdAnswer>>({});
  const [drawnQuestion, setDrawnQuestion] = useState<{ id: string; question_text: string; universe: string } | null>(null);
  const act = useArenaAction(async (job: () => Promise<unknown>) => job());

  const rows = useMemo(() => {
    const data = ranking.data;
    if (!data) return [];
    if (data.finalists?.length) {
      return data.finalists.map((row) => ({
        userId: '',
        pseudonym: row.pseudonym,
        campusName: row.campus,
        score: row.score,
        correctTimeMs: row.correct_time_ms,
        rank: row.rank,
      }));
    }
    return [...(data.qualified ?? []), ...(data.tied_at_cut ?? []), ...(data.eliminated ?? [])];
  }, [ranking.data]);

  const named = rows.filter((row) => row.userId);
  const tied = ranking.data?.tied_at_cut ?? [];

  const refreshSudden = () => {
    if (!periodId) return;
    void queryClient.invalidateQueries({ queryKey: arenaKeys.suddenDeath(periodId) });
    void queryClient.invalidateQueries({ queryKey: arenaKeys.ranking(periodId) });
  };

  const call = async (label: string, job: () => Promise<unknown>) => {
    try {
      await act.mutateAsync(job);
      toast.success(label);
      setReason('');
      refreshSudden();
    } catch (error) {
      toastApiError(error);
      refreshSudden();
    }
  };

  const sdPlan = sudden.data?.plan;
  const sdSession = sudden.data?.session;
  const sdReserve = sudden.data?.reserve;
  const sdContenders = sdSession?.contender_ids?.length
    ? (sdPlan?.contenders ?? []).filter((row) => sdSession.contender_ids.includes(row.user_id))
    : sdPlan?.contenders ?? [];

  const move = (userId: string, direction: -1 | 1) => {
    setOrder((current) => {
      const base = current.length ? current : tied.map((row) => row.userId);
      const index = base.indexOf(userId);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= base.length) return base;
      const copy = [...base];
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item!);
      return copy;
    });
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Arena"
        title="Qualification"
        description="Vendredi : figer puis publier le Top 20. Lun–jeu = quiz individuels (pas d’arbitrage). Un ex æquo à la limite bloque la publication."
      />
      <ArenaTabs />
      <Card className="mb-4">
        <CardBody>
          <Select
            label="Période"
            value={periodId}
            onChange={(event) => setPeriodId(event.target.value)}
            options={[{ value: '', label: 'Choisir une période' }, ...(edition.data?.periods ?? []).map((period) => ({ value: period.id, label: period.label }))]}
          />
          {ranking.data?.reason ? <p className="mt-3 text-sm text-muted">{ranking.data.reason}</p> : null}
          {ranking.data?.campus ? <p className="text-sm font-bold">Campus : {ranking.data.campus}</p> : null}
          <p className="mt-3 text-sm text-muted">SP03 — vendredi : interface classement + Top 20 prêts à publier. Samedi : tableau pots 1–10 vs 11–20 puis scène top 5.</p>
        </CardBody>
      </Card>
      <Card className="mb-4">
        <CardHeader title="Classement" />
        <CardBody className="space-y-2">
          {rows.length === 0 ? <p className="text-sm text-muted">{periodId ? 'Aucun classement pour cette période.' : 'Choisissez une période.'}</p> : null}
          {rows.map((row, index) => (
            <RankingLine key={`${row.pseudonym}-${row.rank ?? index}`} row={row} />
          ))}
        </CardBody>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Gel et publication" />
          <CardBody className="space-y-4">
            <ProfilePickerField
              label="Arbitre / organisation"
              value={actorId}
              displayLabel={actorLabel}
              onChange={(id, profile) => {
                setActorId(id);
                setActorLabel(profile ? formatProfileLabel(profile as Profile) : null);
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={!periodId || !actorId || act.isPending} onClick={() => actorId && void call('Classement figé.', () => apiClient.post(Endpoints.arena.rankingFreeze(periodId), { actor_id: actorId }))}>
                Figer
              </Button>
              <Button disabled={!periodId || !actorId || act.isPending} onClick={() => actorId && void call('Top 20 publié. Tableau samedi prêt.', () => apiClient.post(Endpoints.arena.rankingPublish(periodId), { actor_id: actorId }))}>
                Publier le Top 20
              </Button>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Décision ou forfait" />
          <CardBody className="space-y-4">
            <Select
              label="Joueur"
              value={playerId}
              onChange={(event) => setPlayerId(event.target.value)}
              options={[{ value: '', label: 'Choisir un pseudonyme' }, ...named.map((row) => ({ value: row.userId, label: `${row.pseudonym}, ${row.campusName || ABSENT}` }))]}
            />
            <Select
              label="Décision"
              value={action}
              onChange={(event) => setAction(event.target.value)}
              options={[
                { value: 'suspend', label: 'Suspendre' },
                { value: 'exclude', label: 'Exclure' },
                { value: 'lift', label: 'Lever' },
                { value: 'clear', label: 'Régulariser le justificatif' },
              ]}
            />
            <Textarea label="Motif" value={reason} onChange={(event) => setReason(event.target.value)} hint="Au moins 8 caractères." rows={3} />
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!periodId || !actorId || !playerId || reason.trim().length < 8 || act.isPending}
                onClick={() =>
                  actorId &&
                  void call('Décision enregistrée.', () =>
                    apiClient.post(Endpoints.arena.rankingDecisions(periodId), {
                      actor_id: actorId,
                      user_id: playerId,
                      action,
                      reason: reason.trim(),
                    }),
                  )
                }
              >
                Décider
              </Button>
              <Button
                variant="outline"
                disabled={!periodId || !actorId || !playerId || reason.trim().length < 8 || act.isPending}
                onClick={() =>
                  actorId &&
                  void call('Forfait enregistré. Le remplaçant garde son score.', () =>
                    apiClient.post(Endpoints.arena.rankingForfeits(periodId), {
                      actor_id: actorId,
                      user_id: playerId,
                      reason: reason.trim(),
                    }),
                  )
                }
              >
                Forfait
              </Button>
            </div>
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Ordre des ex æquo" description="Classez les pseudonymes avant de publier." />
          <CardBody className="space-y-2">
            {(order.length ? order : tied.map((row) => row.userId)).map((userId, index) => {
              const row = tied.find((item) => item.userId === userId);
              return (
                <div key={userId} className="flex items-center justify-between gap-3 rounded-[18px] bg-surfaceMuted px-4 py-2">
                  <span className="font-bold">{index + 1}. {row?.pseudonym ?? 'Joueur'}</span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => move(userId, -1)}>Monter</Button>
                    <Button size="sm" variant="ghost" onClick={() => move(userId, 1)}>Descendre</Button>
                  </span>
                </div>
              );
            })}
            {tied.length === 0 ? <p className="text-sm text-muted">Aucun ex æquo à la limite.</p> : null}
            <Button
              disabled={tied.length < 2 || !actorId || reason.trim().length < 8 || act.isPending}
              onClick={() =>
                actorId &&
                void call('Ordre des ex æquo enregistré.', () =>
                  apiClient.post(Endpoints.arena.rankingOrder(periodId), {
                    actor_id: actorId,
                    user_ids: order.length ? order : tied.map((row) => row.userId),
                    reason: reason.trim(),
                  }),
                )
              }
            >
              Enregistrer l&apos;ordre
            </Button>
          </CardBody>
        </Card>

        <ArenaGrandFinalistsCard actorId={actorId} />
        <ArenaCampusCupCard actorId={actorId} />

        <Card className="lg:col-span-2">
          <CardHeader
            title="Mort subite digitale"
            description="Parcours digital (QZ-128) : seuls les joueurs à égalité sur une place. Réserve kind=digital, pause si épuisée — pas de qualification arbitraire. Interfaces live Animateur/Player conservées pour le lot finales."
          />
          <CardBody className="space-y-4">
            {!periodId ? <p className="text-sm text-muted">Choisissez une période.</p> : null}
            {sudden.isFetching ? <p className="text-sm text-muted">Chargement du plan…</p> : null}
            {sdPlan ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={sdPlan.needed ? 'warning' : 'success'}>{sdPlan.needed ? 'SD requise' : 'Pas de SD'}</Badge>
                {sdSession ? <Badge tone={sdSession.status === 'paused' ? 'danger' : 'info'}>Session {sdSession.status}</Badge> : null}
                {sdReserve ? (
                  <Badge tone={sdReserve.exhausted ? 'danger' : sdReserve.ready ? 'success' : 'warning'}>
                    Réserve {sdReserve.available}/{sdReserve.minimum}
                  </Badge>
                ) : null}
                <p className="w-full text-sm text-muted">{sdPlan.reason}</p>
                {sdReserve?.reason ? <p className="w-full text-sm text-muted">{sdReserve.reason}</p> : null}
              </div>
            ) : null}

            {sdContenders.length > 0 ? (
              <div className="space-y-2">
                <p className="text-2xs font-bold uppercase tracking-widest text-muted">Joueurs concernés ({sdPlan?.places ?? sdSession?.places ?? '—'} place(s))</p>
                {sdContenders.map((row) => (
                  <div key={row.user_id} className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] bg-surfaceMuted px-4 py-2">
                    <span className="font-bold">
                      {row.pseudonym} · {formatNumber(row.score)} · {formatDuration(row.correct_time_ms)}
                    </span>
                    {sdSession?.status === 'open' ? (
                      <Select
                        value={answers[row.user_id] ?? ''}
                        onChange={(event) =>
                          setAnswers((current) => ({
                            ...current,
                            [row.user_id]: event.target.value as SdAnswer,
                          }))
                        }
                        options={[
                          { value: '', label: 'Résultat' },
                          { value: 'correct', label: 'Bonne' },
                          { value: 'wrong', label: 'Fausse' },
                          { value: 'absent', label: 'Absent' },
                          { value: 'late', label: 'Retard' },
                        ]}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            {drawnQuestion ? (
              <div className="rounded-[18px] border border-border bg-surface px-4 py-3 text-sm">
                <p className="font-bold">{drawnQuestion.universe}</p>
                <p className="mt-1 text-muted">{drawnQuestion.question_text}</p>
                <p className="mt-2 text-2xs text-muted">id {drawnQuestion.id} · 15 s · même question pour le groupe</p>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!periodId || !actorId || !sdPlan?.needed || Boolean(sdSession) || act.isPending}
                onClick={() => actorId && void call('Session de mort subite ouverte.', () => apiClient.post(Endpoints.arena.suddenDeathStart(periodId), { actor_id: actorId }))}
              >
                Démarrer SD
              </Button>
              <Button
                variant="secondary"
                disabled={!periodId || !actorId || sdSession?.status !== 'open' || act.isPending}
                onClick={() =>
                  actorId &&
                  void call('Question de réserve tirée.', async () => {
                    const data = await apiClient.post<{ question: { id: string; question_text: string; universe: string } }>(
                      Endpoints.arena.suddenDeathDraw(periodId),
                      { actor_id: actorId },
                    );
                    setDrawnQuestion(data.question);
                    return data;
                  })
                }
              >
                Tirer réserve
              </Button>
              <Button
                disabled={
                  !periodId ||
                  !actorId ||
                  sdSession?.status !== 'open' ||
                  sdContenders.length === 0 ||
                  sdContenders.some((row) => !answers[row.user_id]) ||
                  act.isPending
                }
                onClick={() =>
                  actorId &&
                  void call('Round enregistré.', () =>
                    apiClient.post(Endpoints.arena.suddenDeathRounds(periodId), {
                      actor_id: actorId,
                      answers,
                      question_id: drawnQuestion?.id,
                    }),
                  )
                }
              >
                Valider le round
              </Button>
              <Button
                variant="outline"
                disabled={!periodId || !actorId || sdSession?.status !== 'open' || act.isPending}
                onClick={() => actorId && void call('Départage en pause.', () => apiClient.post(Endpoints.arena.suddenDeathPause(periodId), { actor_id: actorId, reason: 'manual_pause' }))}
              >
                Pause
              </Button>
              <Button
                variant="outline"
                disabled={!periodId || !actorId || sdSession?.status !== 'paused' || act.isPending}
                onClick={() => actorId && void call('Départage repris.', () => apiClient.post(Endpoints.arena.suddenDeathResume(periodId), { actor_id: actorId }))}
              >
                Reprendre
              </Button>
              <Button variant="ghost" size="sm" disabled={!periodId || sudden.isFetching} onClick={() => refreshSudden()}>
                Actualiser
              </Button>
            </div>
            {sdSession?.rounds && sdSession.rounds.length > 0 ? (
              <p className="text-xs text-muted">{sdSession.rounds.length} round(s) historisé(s) — décisions conservées en pause.</p>
            ) : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function RankingLine({ row }: { row: ArenaRankingRow }) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-[18px] bg-surfaceMuted px-4 py-3 sm:grid-cols-5">
      <span className="font-black">{row.rank ?? ABSENT}</span>
      <span className="font-bold">{row.pseudonym || ABSENT}</span>
      <span>{row.campusName || ABSENT}</span>
      <span>{formatNumber(row.score)}</span>
      <span>{formatDuration(row.correctTimeMs)}</span>
    </div>
  );
}

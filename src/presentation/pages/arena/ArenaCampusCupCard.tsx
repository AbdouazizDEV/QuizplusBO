import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useArenaAction, useArenaCampusCup } from '@application/arena/use-arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Select } from '@presentation/components/ui/Select';
import { toastApiError } from '@shared/lib/api-error-toast';
import { ABSENT, formatDuration, formatNumber } from '@shared/lib/format';
import { useArenaEditionKey } from './arena-selection';

const REASON_LABELS: Record<string, string> = {
  DUPLICATE_PLAYER: 'Doublon détecté dans les dix représentants d’un campus.',
  INVALID_ROSTER_SIZE: 'Chaque campus doit compter exactement 10 représentants.',
  MISSING_CW: 'Donnée Champions Week manquante : calcul collectif suspendu.',
  MISSING_STAGE: 'Progression Grande Finale manquante : calcul collectif suspendu.',
  INVALID_PROGRESSION_TOTAL: 'Le total de progression Grande Finale doit valoir 19 points.',
};

const STAGE_LABELS: Record<string, string> = {
  OUT: 'Non qualifié',
  R1: 'Tour 1',
  R2: 'Tour 2',
  R3: 'Tour 3',
  ULTIMATE: 'Ultimate',
  CHAMPION: 'Champion',
};

function awardMessage(action: string, byCampus: Record<string, number> | null, coChampions: string[]) {
  if (action === 'WAIT_FOR_AWARD_CONFIRMATION') {
    return 'Classement validé. Dotation à confirmer : aucun montant annoncé.';
  }
  if (action === 'ARRANGE_EQUIVALENT_LOTS_WITH_PARTNER') {
    const target = coChampions[0] ? byCampus?.[coChampions[0]] : undefined;
    return `Lot indivisible : cible interne de ${target !== undefined ? formatNumber(target) : ABSENT} FCFA de valeur par campus. Lots équivalents à convenir avec le partenaire.`;
  }
  if (action === 'EQUAL_VALUE' && byCampus) {
    const parts = Object.entries(byCampus)
      .map(([campusId, value]) => `${campusId} : ${formatNumber(value)} FCFA`)
      .join(' · ');
    return `Dotation confirmée partagée à parts égales (${parts}). Les prix individuels restent inchangés.`;
  }
  return 'Classement en attente de contrôle. Rien à publier.';
}

export function ArenaCampusCupCard({ actorId }: { actorId: string | null }) {
  const editionKey = useArenaEditionKey();
  const preview = useArenaCampusCup();
  const act = useArenaAction(async (job: () => Promise<unknown>) => job());
  const data = preview.data;

  const [focusCampusId, setFocusCampusId] = useState('');
  const [awardConfirmed, setAwardConfirmed] = useState(false);
  const [totalValue, setTotalValue] = useState('');
  const [indivisible, setIndivisible] = useState(false);

  const focusCampus = useMemo(() => {
    const source = data?.representatives?.length ? data.representatives : data?.standings ?? [];
    const wanted = focusCampusId;
    const found = source.find((row) => row.campus_id === wanted);
    return found ?? source.find((row) => row.campus_id === data?.top[0]) ?? source[0] ?? null;
  }, [data, focusCampusId]);

  const focusStanding = useMemo(
    () => data?.standings.find((row) => row.campus_id === focusCampus?.campus_id) ?? null,
    [data, focusCampus],
  );

  const focusPlayers = useMemo(() => {
    const group = data?.representatives.find((row) => row.campus_id === focusCampus?.campus_id);
    return group?.players ?? [];
  }, [data, focusCampus]);

  const parsedTotal = Number.parseInt(totalValue.replace(/\s/g, ''), 10);

  const publish = async () => {
    if (!actorId) return;
    try {
      await act.mutateAsync(() =>
        apiClient.post(Endpoints.arena.campusCupPublish, {
          actor_id: actorId,
          ...(editionKey ? { edition_key: editionKey } : {}),
          award_confirmed: awardConfirmed,
          ...(awardConfirmed && Number.isFinite(parsedTotal) ? { total_value_fcfa: parsedTotal } : {}),
          indivisible,
        }),
      );
      toast.success('Campus Cup publiée.');
    } catch (error) {
      toastApiError(error);
    }
  };

  return (
    <Card className="lg:col-span-2">
      <CardHeader title="Campus Cup (70/30)" description={data?.formula_label} />
      <CardBody className="space-y-5">
        {preview.isLoading ? <p className="text-sm text-muted">Chargement de la Campus Cup…</p> : null}
        {data ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={data.published ? 'success' : data.publishable ? 'info' : 'warning'}>
              {data.published ? 'Publiée' : data.publishable ? 'Prête à publier' : data.state}
            </Badge>
            <Badge tone="neutral">{data.formula_version}</Badge>
            {data.co_champions.length > 1 ? (
              <Badge tone="info">Co-champions ({data.co_champions.length})</Badge>
            ) : null}
            <p className="w-full text-sm text-muted">
              {data.published && data.published_at
                ? `Publiée le ${new Date(data.published_at).toLocaleString('fr-FR')}.`
                : data.reason
                  ? REASON_LABELS[data.reason] ?? data.reason
                  : 'Calcul complet. Vérifier le classement avant publication manuelle.'}
            </p>
          </div>
        ) : null}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded bg-[#4146a3]" /> Champions Week (70 %)
            </span>
            <span className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded bg-[#ff731c]" /> Grande Finale (30 %)
            </span>
          </div>
          {(data?.standings ?? []).map((row) => {
            const digitalPart = (row.digital_100 ?? 0) * 0.7;
            const livePart = (row.live_100 ?? 0) * 0.3;
            return (
              <div key={row.campus_id} className="rounded-[18px] bg-surfaceMuted px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black">
                    #{row.rank} · {row.campus_name}
                  </span>
                  <span className="font-bold">{row.display_2dp} / 100</span>
                </div>
                <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-white">
                  <div className="h-full bg-[#4146a3]" style={{ width: `${Math.max(0, Math.min(100, digitalPart))}%` }} />
                  <div className="h-full bg-[#ff731c]" style={{ width: `${Math.max(0, Math.min(100, livePart))}%` }} />
                </div>
                <p className="mt-2 text-xs text-muted">
                  CW {formatNumber(row.sum_cw)} / 2000 → {digitalPart.toFixed(2)} pts · GF {row.progress}/19 →{' '}
                  {livePart.toFixed(2)} pts · Temps bonnes réponses {formatDuration(row.correct_time_ms)}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-bold">Détail des 10 représentants</h4>
              <Select
                label="Campus"
                value={focusCampus?.campus_id ?? ''}
                onChange={(event) => setFocusCampusId(event.target.value)}
                options={(data?.representatives ?? []).map((row) => ({
                  value: row.campus_id,
                  label: row.campus_name,
                }))}
              />
            </div>
            {focusPlayers.length ? (
              <div className="overflow-x-auto rounded-[18px] border border-border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surfaceMuted text-left">
                      <th className="px-4 py-2">Joueur</th>
                      <th className="px-4 py-2 text-right">Digital / 200</th>
                      <th className="px-4 py-2 text-right">Temps (s)</th>
                      <th className="px-4 py-2">Finale</th>
                      <th className="px-4 py-2 text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {focusPlayers.map((player) => (
                      <tr key={player.user_id} className="border-t border-border">
                        <td className="px-4 py-2 font-bold">{player.pseudonym}</td>
                        <td className="px-4 py-2 text-right">
                          {player.cw_points === null ? 'Inconnu' : formatNumber(player.cw_points)}
                        </td>
                        <td className="px-4 py-2 text-right">
                          {player.correct_time_ms === null
                            ? 'Inconnu'
                            : (player.correct_time_ms / 1000).toLocaleString('fr-FR', {
                                minimumFractionDigits: 3,
                                maximumFractionDigits: 3,
                              })}
                        </td>
                        <td className="px-4 py-2">
                          {player.best_stage ? STAGE_LABELS[player.best_stage] ?? player.best_stage : 'Inconnue'}
                        </td>
                        <td className="px-4 py-2 text-right">{player.stage_points ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted">Aucun représentant pour ce campus.</p>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold">Comment lire le calcul</h4>
            {focusStanding ? (
              <p className="text-sm text-muted">
                <strong className="text-foreground">{focusStanding.campus_name}</strong> : 70 × {formatNumber(focusStanding.sum_cw)} /
                2000 + 30 × {focusStanding.progress} / 19 = {focusStanding.display_2dp}
                {focusStanding.stage_counts
                  ? ` (${focusStanding.stage_counts[0]} finalistes, ${focusStanding.stage_counts[1]} au tour 2, ${focusStanding.stage_counts[2]} au tour 3, ${focusStanding.stage_counts[3]} à l’Ultimate, ${focusStanding.stage_counts[4]} titre(s)).`
                  : '.'}
              </p>
            ) : null}
            <p className="text-sm text-muted">
              Chaque représentant compte une seule fois, selon sa meilleure étape : non qualifié ou sortie au tour 1 = 0,
              tour 2 = 1, Final Five = 2, Ultimate sans titre = 3, champion = 4. Les 5 campus cumulent 19 points de
              progression.
            </p>
            <p className="text-sm text-muted">
              Départage : score exact (sans arrondi), puis meilleur total Champions Week, puis temps cumulé le plus court
              sur les seules bonnes réponses. Si tout est identique, les campus sont ex æquo (co-champions, un trophée
              chacun). Une absence définitive vaut 0 ; une donnée manquante suspend le calcul collectif, sans impacter
              le titre individuel.
            </p>
            <details className="text-sm">
              <summary className="cursor-pointer font-bold">Points de progression par étape</summary>
              <p className="mt-2 text-muted">
                Round 1 : 10 duels → 10 accès au tour 2 (+10). Round 2 : 5 duels → 5 accès au Final Five (+5).
                Final Five : 3 accès à l’Ultimate (+3). Ultimate : 1 champion (+1). Total : 19 points.
              </p>
            </details>
          </div>
        </div>

        <div className="space-y-3 rounded-[18px] border border-border p-4">
          <h4 className="text-sm font-bold">Campus Impact Award</h4>
          {data?.published && data.award ? (
            <p className="text-sm text-muted">
              {awardMessage(data.award.action, data.award.target_value_by_campus_fcfa, data.co_champions)}
            </p>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={awardConfirmed}
                  onChange={(event) => setAwardConfirmed(event.target.checked)}
                />
                Dotation Campus Impact Award confirmée par l’organisation
              </label>
              <label className="block text-sm">
                Enveloppe globale (FCFA)
                <input
                  className="mt-1 w-full rounded-[12px] border border-border bg-white px-3 py-2"
                  inputMode="numeric"
                  value={totalValue}
                  onChange={(event) => setTotalValue(event.target.value)}
                  placeholder="Ex. 1000000"
                  disabled={!awardConfirmed}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={indivisible} onChange={(event) => setIndivisible(event.target.checked)} />
                Lot indivisible (lots équivalents à convenir avec le partenaire)
              </label>
              <p className="text-xs text-muted">
                Aucune opération ni publication automatique : le montant n’est divulgué publiquement que si la dotation
                est confirmée et divisible.
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!actorId || !data?.publishable || data.published || act.isPending}
            onClick={() => void publish()}
          >
            Publier la Campus Cup
          </Button>
          <Button variant="ghost" size="sm" disabled={preview.isFetching} onClick={() => void preview.refetch()}>
            Actualiser
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

import { toast } from 'sonner';
import { useArenaAction, useArenaCampusCup } from '@application/arena/use-arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { toastApiError } from '@shared/lib/api-error-toast';
import { formatDuration, formatNumber } from '@shared/lib/format';
import { useArenaEditionKey } from './arena-selection';

const REASON_LABELS: Record<string, string> = {
  DUPLICATE_PLAYER: 'Doublon détecté dans les dix représentants d’un campus.',
  INVALID_ROSTER_SIZE: 'Chaque campus doit compter exactement 10 représentants.',
  MISSING_CW: 'Donnée Champions Week manquante : calcul collectif suspendu.',
  MISSING_STAGE: 'Progression Grande Finale manquante : calcul collectif suspendu.',
  INVALID_PROGRESSION_TOTAL: 'Le total de progression Grande Finale doit valoir 19 points.',
};

export function ArenaCampusCupCard({ actorId }: { actorId: string | null }) {
  const editionKey = useArenaEditionKey();
  const preview = useArenaCampusCup();
  const act = useArenaAction(async (job: () => Promise<unknown>) => job());
  const data = preview.data;

  const publish = async () => {
    if (!actorId) return;
    try {
      await act.mutateAsync(() =>
        apiClient.post(Endpoints.arena.campusCupPublish, {
          actor_id: actorId,
          ...(editionKey ? { edition_key: editionKey } : {}),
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
      <CardBody className="space-y-4">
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

        <div className="space-y-2">
          {(data?.standings ?? []).map((row) => (
            <div key={row.campus_id} className="grid grid-cols-2 gap-2 rounded-[18px] bg-surfaceMuted px-4 py-3 sm:grid-cols-5">
              <span className="font-black">#{row.rank}</span>
              <span className="font-bold">{row.campus_name}</span>
              <span>{row.display_2dp} / 100</span>
              <span>CW {formatNumber(row.sum_cw)} · GF {row.progress}/19</span>
              <span>{formatDuration(row.correct_time_ms)}</span>
            </div>
          ))}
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

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useArenaAction, useArenaGrandFinalists } from '@application/arena/use-arena';
import type { ArenaGrandFinalistRow } from '@domain/entities/arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Textarea } from '@presentation/components/ui/Textarea';
import { toastApiError } from '@shared/lib/api-error-toast';
import { ABSENT, formatDuration, formatNumber } from '@shared/lib/format';
import { useArenaEditionKey } from './arena-selection';

const CONTROL_LABELS: Record<string, string> = {
  document: 'Justificatif non validé',
  suspended: 'Suspendu',
  excluded: 'Exclu',
};

function tieKey(row: ArenaGrandFinalistRow) {
  return [row.mode, row.score, row.correct_time_ms, row.mode === 'campus' ? row.campus_id : ''].join('|');
}

export function ArenaGrandFinalistsCard({ actorId }: { actorId: string | null }) {
  const editionKey = useArenaEditionKey();
  const preview = useArenaGrandFinalists();
  const act = useArenaAction(async (job: () => Promise<unknown>) => job());
  const [reason, setReason] = useState('');
  const [orders, setOrders] = useState<Record<string, string[]>>({});
  const data = preview.data;

  const groups = useMemo(() => {
    const byKey = new Map<string, ArenaGrandFinalistRow[]>();
    for (const row of data?.tied ?? []) byKey.set(tieKey(row), [...(byKey.get(tieKey(row)) ?? []), row]);
    return [...byKey.entries()].filter(([, rows]) => rows.length > 1);
  }, [data?.tied]);

  const call = async (label: string, job: () => Promise<unknown>) => {
    try {
      await act.mutateAsync(job);
      toast.success(label);
      setReason('');
      setOrders({});
    } catch (error) {
      toastApiError(error);
    }
  };

  const move = (key: string, base: string[], userId: string, direction: -1 | 1) => {
    const current = orders[key] ?? base;
    const index = current.indexOf(userId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= current.length) return;
    const copy = [...current];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item!);
    setOrders((state) => ({ ...state, [key]: copy }));
  };

  const edition = editionKey ? { edition_key: editionKey } : {};

  return (
    <Card className="lg:col-span-2">
      <CardHeader title="Grand Finalists (Champions Week)" description={data?.rule} />
      <CardBody className="space-y-4">
        {preview.isLoading ? <p className="text-sm text-muted">Chargement de la sélection…</p> : null}
        {data ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={data.published ? 'success' : data.publishable ? 'info' : 'warning'}>
              {data.published ? 'Publiée' : data.publishable ? 'Prête à publier' : 'Bloquée'}
            </Badge>
            <Badge tone="neutral">{data.roster_count} Champions</Badge>
            <Badge tone="neutral">
              {data.per_campus} par campus + {data.wild_cards} au meilleur score
            </Badge>
            <p className="w-full text-sm text-muted">
              {data.published && data.published_at
                ? `Publiée le ${new Date(data.published_at).toLocaleString('fr-FR')}.`
                : data.reason}
            </p>
            {data.short_campuses.length > 0 ? (
              <p className="w-full text-sm text-danger">
                Campus sans assez de Champions éligibles : {data.short_campuses.map((campus) => campus.name).join(', ')}.
              </p>
            ) : null}
          </div>
        ) : null}

        {groups.length > 0 ? (
          <div className="space-y-3">
            <p className="text-2xs font-bold uppercase tracking-widest text-muted">Ex æquo à départager</p>
            {groups.map(([key, rows]) => {
              const base = rows.map((row) => row.user_id);
              const order = orders[key] ?? base;
              return (
                <div key={key} className="space-y-2 rounded-[18px] border border-border p-3">
                  <p className="text-sm font-bold">
                    {rows[0]!.mode === 'campus' ? `Place garantie, ${rows[0]!.campus}` : 'Dernière place au meilleur score'} ·{' '}
                    {formatNumber(rows[0]!.score)} · {formatDuration(rows[0]!.correct_time_ms)}
                  </p>
                  {order.map((userId, index) => (
                    <div key={userId} className="flex items-center justify-between gap-3 rounded-[18px] bg-surfaceMuted px-4 py-2">
                      <span className="font-bold">
                        {index + 1}. {rows.find((row) => row.user_id === userId)?.pseudonym ?? ABSENT}
                      </span>
                      <span className="flex gap-2">
                        <Button size="sm" variant="ghost" onClick={() => move(key, base, userId, -1)}>Monter</Button>
                        <Button size="sm" variant="ghost" onClick={() => move(key, base, userId, 1)}>Descendre</Button>
                      </span>
                    </div>
                  ))}
                  <Button
                    size="sm"
                    disabled={!actorId || reason.trim().length < 8 || act.isPending || data?.published}
                    onClick={() =>
                      actorId &&
                      void call('Ordre des ex æquo enregistré.', () =>
                        apiClient.post(Endpoints.arena.grandFinalistsOrder, {
                          actor_id: actorId,
                          user_ids: order,
                          reason: reason.trim(),
                          ...edition,
                        }),
                      )
                    }
                  >
                    Enregistrer cet ordre
                  </Button>
                </div>
              );
            })}
            <Textarea label="Motif du départage" value={reason} onChange={(event) => setReason(event.target.value)} hint="Au moins 8 caractères." rows={2} />
          </div>
        ) : null}

        <div className="space-y-2">
          {(data?.finalists ?? []).map((row) => (
            <div key={row.user_id} className="grid grid-cols-2 gap-2 rounded-[18px] bg-surfaceMuted px-4 py-3 sm:grid-cols-5">
              <span className="font-black">{row.rank ?? ABSENT}</span>
              <span className="font-bold">{row.pseudonym}</span>
              <span>{row.campus}</span>
              <span>
                {formatNumber(row.score)} · {formatDuration(row.correct_time_ms)}
              </span>
              <Badge tone={row.mode === 'campus' ? 'info' : 'neutral'}>{row.mode === 'campus' ? 'Place campus' : 'Meilleur score'}</Badge>
            </div>
          ))}
        </div>

        {(data?.control.length ?? 0) > 0 ? (
          <div className="space-y-2">
            <p className="text-2xs font-bold uppercase tracking-widest text-muted">Liste de contrôle (non retenus)</p>
            {data!.control.map((row) => (
              <p key={row.user_id} className="text-sm">
                {row.pseudonym}, {row.campus} · {CONTROL_LABELS[row.control_reason ?? ''] ?? row.control_reason ?? ABSENT}
              </p>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!actorId || !data?.publishable || data.published || act.isPending}
            onClick={() =>
              actorId &&
              void call('Grand Finalists publiés.', () =>
                apiClient.post(Endpoints.arena.grandFinalistsPublish, { actor_id: actorId, ...edition }),
              )
            }
          >
            Publier les Grand Finalists
          </Button>
          <Button variant="ghost" size="sm" disabled={preview.isFetching} onClick={() => void preview.refetch()}>
            Actualiser
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

import { useState } from 'react';
import { toast } from 'sonner';
import { useArenaAction, useArenaEdition } from '@application/arena/use-arena';
import { campusRoleLabel, type ArenaCampus } from '@domain/entities/arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ErrorState } from '@presentation/components/feedback/ErrorState';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Select } from '@presentation/components/ui/Select';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { ABSENT, formatDateRange } from '@shared/lib/format';
import { toastApiError } from '@shared/lib/api-error-toast';
import { ArenaTabs } from './ArenaTabs';

export default function ArenaEditionPage() {
  const edition = useArenaEdition();
  const [periodId, setPeriodId] = useState('');
  const [campusId, setCampusId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const assign = useArenaAction((input: { periodId: string; campus_id: string }) =>
    apiClient.post(Endpoints.arena.assignCampus(input.periodId), {
      campus_id: input.campus_id,
      confirmed: true,
    }),
  );

  const data = edition.data;
  const campusWeeks = (data?.periods ?? []).filter((period) => period.kind === 'campus_week');
  const campuses = data?.campuses ?? [];

  const save = async () => {
    if (!confirmed) return;
    try {
      await assign.mutateAsync({ periodId, campus_id: campusId });
      toast.success('Campus confirmé pour cette période.');
      setConfirmed(false);
    } catch (error) {
      toastApiError(error);
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Arena"
        title="Édition et calendrier"
        description="Fuseau, créneaux et campus prioritaire. Les textes joueurs se gèrent dans l’onglet Contenu."
      />
      <ArenaTabs />
      {edition.isLoading ? <Skeleton className="h-48 w-full" /> : null}
      {edition.isError ? <ErrorState error={edition.error} onRetry={() => edition.refetch()} /> : null}
      {data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Rythme" description={data.timezone || ABSENT} />
            <CardBody className="space-y-3 text-sm">
              <p>
                <span className="font-bold">Créneaux : </span>
                {(data.schedule.daily_open_hours ?? []).join(', ') || ABSENT}
              </p>
              <p>
                <span className="font-bold">Fermeture du lundi au jeudi : </span>
                {data.schedule.weekday_closes_at || ABSENT}
              </p>
              <p>Vendredi sans mission. Recours jusqu&apos;à {data.schedule.friday_appeal_until || ABSENT}.</p>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Périodes" description="Le campus se choisit par son nom." />
            <CardBody className="space-y-3">
              {(data.periods ?? []).map((period) => (
                <div key={period.id} className="rounded-[18px] bg-surfaceMuted/70 px-4 py-3">
                  <p className="font-bold text-foreground">{period.label}</p>
                  <p className="text-sm text-muted">{formatDateRange(period.starts_on, period.ends_on)}</p>
                  <p className="text-sm">
                    Campus : {period.campus?.name ?? 'Non confirmé'}
                    {period.campus_confirmed_at ? ', confirmé' : ''}
                  </p>
                </div>
              ))}
            </CardBody>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Confirmer un campus" description="La case doit être cochée. Le secours est indiqué à côté du nom." />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Période"
                value={periodId}
                onChange={(event) => setPeriodId(event.target.value)}
                options={[{ value: '', label: 'Choisir une période' }, ...campusWeeks.map((period) => ({ value: period.id, label: period.label }))]}
              />
              <Select
                label="Campus"
                value={campusId}
                onChange={(event) => setCampusId(event.target.value)}
                options={[{ value: '', label: 'Choisir un campus' }, ...campuses.map((campus) => ({ value: campus.id, label: campusOption(campus) }))]}
              />
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                Je confirme l&apos;affectation de ce campus.
              </label>
              <div>
                <Button disabled={!confirmed || !periodId || !campusId || assign.isPending} loading={assign.isPending} onClick={() => void save()}>
                  Enregistrer le campus
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function campusOption(campus: ArenaCampus): string {
  const role = campusRoleLabel(campus.role);
  return role ? `${campus.name}, ${role}` : campus.name;
}

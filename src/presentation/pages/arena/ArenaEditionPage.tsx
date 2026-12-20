import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { arenaKeys, useArenaAction, useArenaEdition } from '@application/arena/use-arena';
import { campusRoleLabel, type ArenaCampus, type ArenaPeriod } from '@domain/entities/arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ErrorState } from '@presentation/components/feedback/ErrorState';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Input } from '@presentation/components/ui/Input';
import { Select } from '@presentation/components/ui/Select';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { ABSENT, formatDateRange } from '@shared/lib/format';
import { toastApiError } from '@shared/lib/api-error-toast';
import { ArenaTabs } from './ArenaTabs';
import { readArenaEditionKey, useArenaEditionKey, writeArenaEditionKey } from './arena-selection';

type EditionRow = {
  edition_key: string;
  title: string;
  status: string;
  starts_on: string | null;
  ends_on: string | null;
  campuses: number;
  registrations: number;
  periods: Array<{ sort_order: number; label: string; starts_on: string; ends_on: string }>;
};

const KINDS = [
  { value: 'campus_week', label: 'Semaine campus' },
  { value: 'champions', label: 'Champions Week' },
  { value: 'reveal', label: 'Annonce' },
  { value: 'finale', label: 'Grande Finale' },
];

const STATUSES = [
  { value: 'configured', label: 'Brouillon' },
  { value: 'live', label: 'Ouverte aux joueurs' },
  { value: 'closed', label: 'Fermée' },
];

export default function ArenaEditionPage() {
  const queryClient = useQueryClient();
  const selectedKey = useArenaEditionKey();
  const edition = useArenaEdition();
  const editions = useQuery({
    queryKey: ['arena', 'editions'],
    queryFn: () => apiClient.get<EditionRow[]>(Endpoints.arena.editions),
  });
  const [draft, setDraft] = useState({ title: '', starts_on: '2026-12-10', ends_on: '2027-01-16', status: 'live' });
  const [rhythm, setRhythm] = useState<string[]>([]);
  const [closesAt, setClosesAt] = useState('23:59');
  const [appealUntil, setAppealUntil] = useState('12:00');
  const [meta, setMeta] = useState({ title: '', starts_on: '', ends_on: '', status: 'configured' });
  const [period, setPeriod] = useState({ id: '', sort_order: '1', kind: 'campus_week', label: '', starts_on: '', ends_on: '' });
  const [campus, setCampus] = useState({ name: '', acronym: '', city: '', wave: '1' });
  const [periodId, setPeriodId] = useState('');
  const [campusId, setCampusId] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const data = edition.data;
  useEffect(() => {
    if (!data) return;
    setMeta({
      title: data.title || data.edition_key,
      starts_on: data.starts_on || '',
      ends_on: data.ends_on || '',
      status: data.status,
    });
    setRhythm(data.schedule.daily_open_hours ?? []);
    setClosesAt(data.schedule.weekday_closes_at || '23:59');
    setAppealUntil(data.schedule.friday_appeal_until || '12:00');
  }, [data]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['arena', 'editions'] });
    await queryClient.invalidateQueries({ queryKey: arenaKeys.all });
  };

  const createEdition = async () => {
    try {
      const created = await apiClient.post<{ edition_key: string }>(Endpoints.arena.editions, draft);
      writeArenaEditionKey(created.edition_key);
      toast.success('Édition créée.');
      await refresh();
    } catch (error) {
      toastApiError(error);
    }
  };

  const saveEdition = async () => {
    if (!selectedKey) return;
    try {
      await apiClient.patch(Endpoints.arena.editionItem(selectedKey), meta);
      toast.success('Édition mise à jour.');
      await refresh();
    } catch (error) {
      toastApiError(error);
    }
  };

  const removeEdition = async () => {
    if (!selectedKey || !window.confirm(`Supprimer l’édition ${selectedKey} et tout ce qu’elle contient ?`)) return;
    try {
      await apiClient.post(Endpoints.arena.deleteEdition(selectedKey), {});
      writeArenaEditionKey('');
      toast.success('Édition supprimée.');
      await refresh();
    } catch (error) {
      toastApiError(error);
    }
  };

  const saveRhythm = async () => {
    if (!selectedKey) return;
    try {
      await apiClient.patch(Endpoints.arena.editionItem(selectedKey), {
        daily_open_hours: rhythm.map((hour) => hour.trim()).filter(Boolean),
        weekday_closes_at: closesAt,
        friday_appeal_until: appealUntil,
      });
      toast.success('Rythme enregistré.');
      await refresh();
    } catch (error) {
      toastApiError(error);
    }
  };

  const savePeriod = async () => {
    if (!selectedKey) return;
    try {
      await apiClient.post(Endpoints.arena.editionPeriods(selectedKey), {
        id: period.id || undefined,
        sort_order: Number(period.sort_order),
        kind: period.kind,
        label: period.label,
        starts_on: period.starts_on,
        ends_on: period.ends_on,
      });
      setPeriod({ id: '', sort_order: String((data?.periods.length ?? 0) + 1), kind: 'campus_week', label: '', starts_on: '', ends_on: '' });
      toast.success('Période enregistrée.');
      await refresh();
    } catch (error) {
      toastApiError(error);
    }
  };

  const removePeriod = async (item: ArenaPeriod) => {
    if (!window.confirm(`Supprimer ${item.label} ?`)) return;
    try {
      await apiClient.post(Endpoints.arena.deletePeriod(item.id), {});
      toast.success('Période supprimée.');
      await refresh();
    } catch (error) {
      toastApiError(error);
    }
  };

  const addCampus = async () => {
    const key = selectedKey || readArenaEditionKey();
    try {
      await apiClient.post(Endpoints.arena.campuses, {
        name: campus.name,
        acronym: campus.acronym,
        code: campus.acronym.toLowerCase(),
        city: campus.city,
        wave: Number(campus.wave),
        lifecycle_status: 'confirmed',
        role: 'priority',
      }, { edition_key: key });
      setCampus({ name: '', acronym: '', city: '', wave: '1' });
      toast.success('Campus ajouté.');
      await refresh();
    } catch (error) {
      toastApiError(error);
    }
  };

  const assign = useArenaAction((input: { periodId: string; campus_id: string }) =>
    apiClient.post(Endpoints.arena.assignCampus(input.periodId), { campus_id: input.campus_id, confirmed: true }),
  );

  const confirmCampus = async () => {
    if (!confirmed) return;
    try {
      await assign.mutateAsync({ periodId, campus_id: campusId });
      toast.success('Campus confirmé pour cette période.');
      setConfirmed(false);
    } catch (error) {
      toastApiError(error);
    }
  };

  const campusWeeks = (data?.periods ?? []).filter((item) => item.kind === 'campus_week');

  return (
    <div>
      <PageHeader
        breadcrumb="Arena"
        title="Édition et calendrier"
        description="Créez une édition, son rythme et ses périodes. Une édition ouverte n’est visible par un joueur qu’après son inscription, entre la date de début et la date de fin."
      />
      <ArenaTabs />
      <div className="mb-4 grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card>
          <CardHeader title="Éditions" />
          <CardBody className="space-y-2">
            {(editions.data ?? []).map((item) => (
              <button
                key={item.edition_key}
                type="button"
                className={`w-full rounded-xl border px-3 py-2 text-left ${item.edition_key === selectedKey ? 'border-brand-500 bg-surfaceMuted' : 'border-border'}`}
                onClick={() => writeArenaEditionKey(item.edition_key)}
              >
                <p className="font-bold">{item.title}</p>
                <p className="text-xs text-muted">{statusLabel(item.status)} · {item.starts_on || '—'} → {item.ends_on || '—'}</p>
              </button>
            ))}
            <div className="space-y-2 border-t border-border pt-3">
              <Input label="Nouvelle édition" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
              <Input label="Début" type="date" value={draft.starts_on} onChange={(event) => setDraft({ ...draft, starts_on: event.target.value })} />
              <Input label="Fin" type="date" value={draft.ends_on} onChange={(event) => setDraft({ ...draft, ends_on: event.target.value })} />
              <Select label="Statut" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })} options={STATUSES} />
              <Button type="button" disabled={!draft.title} onClick={() => void createEdition()}>Créer</Button>
            </div>
          </CardBody>
        </Card>
        <div className="space-y-4">
          {edition.isLoading ? <Skeleton className="h-48 w-full" /> : null}
          {edition.isError ? <ErrorState error={edition.error} onRetry={() => edition.refetch()} /> : null}
          {data && selectedKey ? (
            <>
              <Card>
                <CardHeader title={data.title || data.edition_key} description={data.edition_key} actions={<Button type="button" variant="danger" onClick={() => void removeEdition()}>Supprimer</Button>} />
                <CardBody className="grid gap-3 sm:grid-cols-2">
                  <Input label="Titre" value={meta.title} onChange={(event) => setMeta({ ...meta, title: event.target.value })} />
                  <Select label="Statut" value={meta.status} onChange={(event) => setMeta({ ...meta, status: event.target.value })} options={STATUSES} />
                  <Input label="Début" type="date" value={meta.starts_on} onChange={(event) => setMeta({ ...meta, starts_on: event.target.value })} />
                  <Input label="Fin" type="date" value={meta.ends_on} onChange={(event) => setMeta({ ...meta, ends_on: event.target.value })} />
                  <div><Button type="button" onClick={() => void saveEdition()}>Enregistrer l’édition</Button></div>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Rythme" description={data.timezone || ABSENT} />
                <CardBody className="space-y-3">
                  {rhythm.map((hour, index) => (
                    <div key={`${hour}-${index}`} className="flex items-end gap-2">
                      <Input label={`Créneau ${index + 1}`} value={hour} onChange={(event) => {
                        const next = [...rhythm];
                        next[index] = event.target.value;
                        setRhythm(next);
                      }} />
                      <Button type="button" variant="secondary" onClick={() => setRhythm(rhythm.filter((_, item) => item !== index))}>Retirer</Button>
                    </div>
                  ))}
                  <Button type="button" variant="secondary" onClick={() => setRhythm([...rhythm, '08:00'])}>Ajouter un créneau</Button>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Fermeture du lundi au jeudi" value={closesAt} onChange={(event) => setClosesAt(event.target.value)} />
                    <Input label="Heure limite de recours" value={appealUntil} onChange={(event) => setAppealUntil(event.target.value)} />
                  </div>
                  <Button type="button" onClick={() => void saveRhythm()}>Enregistrer le rythme</Button>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Périodes" />
                <CardBody className="space-y-3">
                  {(data.periods ?? []).map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 rounded-[18px] bg-surfaceMuted/70 px-4 py-3">
                      <div>
                        <p className="font-bold">{item.label}</p>
                        <p className="text-sm text-muted">{formatDateRange(item.starts_on, item.ends_on)} · ordre {item.sort_order}</p>
                        <p className="text-sm">Campus : {item.campus?.name ?? 'Non confirmé'}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button type="button" variant="secondary" onClick={() => setPeriod({
                          id: item.id,
                          sort_order: String(item.sort_order),
                          kind: item.kind,
                          label: item.label,
                          starts_on: item.starts_on,
                          ends_on: item.ends_on,
                        })}>Modifier</Button>
                        <Button type="button" variant="secondary" onClick={() => void removePeriod(item)}>Supprimer</Button>
                      </div>
                    </div>
                  ))}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Libellé" value={period.label} onChange={(event) => setPeriod({ ...period, label: event.target.value })} />
                    <Input label="Ordre" value={period.sort_order} onChange={(event) => setPeriod({ ...period, sort_order: event.target.value })} />
                    <Select label="Type" value={period.kind} onChange={(event) => setPeriod({ ...period, kind: event.target.value })} options={KINDS} />
                    <Input label="Début" type="date" value={period.starts_on} onChange={(event) => setPeriod({ ...period, starts_on: event.target.value })} />
                    <Input label="Fin" type="date" value={period.ends_on} onChange={(event) => setPeriod({ ...period, ends_on: event.target.value })} />
                  </div>
                  <Button type="button" disabled={!period.label} onClick={() => void savePeriod()}>{period.id ? 'Mettre à jour la période' : 'Ajouter la période'}</Button>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Campus de cette édition" />
                <CardBody className="space-y-3">
                  <ul className="text-sm">
                    {(data.campuses ?? []).map((item) => (
                      <li key={item.id}>{item.name} · vague {item.wave ?? '—'} · {item.code}</li>
                    ))}
                  </ul>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Nom" value={campus.name} onChange={(event) => setCampus({ ...campus, name: event.target.value })} />
                    <Input label="Sigle" value={campus.acronym} onChange={(event) => setCampus({ ...campus, acronym: event.target.value })} />
                    <Input label="Ville" value={campus.city} onChange={(event) => setCampus({ ...campus, city: event.target.value })} />
                    <Select label="Vague" value={campus.wave} onChange={(event) => setCampus({ ...campus, wave: event.target.value })} options={[{ value: '1', label: 'Vague 1' }, { value: '2', label: 'Vague 2' }]} />
                  </div>
                  <Button type="button" disabled={!campus.name || !campus.acronym} onClick={() => void addCampus()}>Ajouter le campus</Button>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Confirmer un campus" description="La case doit être cochée." />
                <CardBody className="grid gap-4 sm:grid-cols-2">
                  <Select label="Période" value={periodId} onChange={(event) => setPeriodId(event.target.value)} options={[{ value: '', label: 'Choisir une période' }, ...campusWeeks.map((item) => ({ value: item.id, label: item.label }))]} />
                  <Select label="Campus" value={campusId} onChange={(event) => setCampusId(event.target.value)} options={[{ value: '', label: 'Choisir un campus' }, ...(data.campuses ?? []).map((item) => ({ value: item.id, label: campusOption(item) }))]} />
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                    Je confirme l’affectation de ce campus.
                  </label>
                  <div>
                    <Button disabled={!confirmed || !periodId || !campusId || assign.isPending} loading={assign.isPending} onClick={() => void confirmCampus()}>
                      Enregistrer le campus
                    </Button>
                  </div>
                </CardBody>
              </Card>
            </>
          ) : (
            <p className="text-sm text-muted">Choisissez une édition, ou créez-en une.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function statusLabel(status: string): string {
  return STATUSES.find((item) => item.value === status)?.label ?? status;
}

function campusOption(campus: ArenaCampus): string {
  const role = campusRoleLabel(campus.role);
  return role ? `${campus.name}, ${role}` : campus.name;
}

import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  useArenaAction,
  useArenaCampuses,
  useArenaEditionSettings,
} from '@application/arena/use-arena';
import { useUploadImageFile } from '@application/media/use-media';
import {
  campusLifecycleLabel,
  type ArenaCampus,
  type ArenaCampusLifecycle,
  type ArenaEditionSettings,
} from '@domain/entities/arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ErrorState } from '@presentation/components/feedback/ErrorState';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Input } from '@presentation/components/ui/Input';
import { Select } from '@presentation/components/ui/Select';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { toastApiError } from '@shared/lib/api-error-toast';
import { formatNumber } from '@shared/lib/format';
import { ArenaTabs } from './ArenaTabs';

type CampusForm = {
  name: string;
  acronym: string;
  code: string;
  logo_url: string;
  city: string;
  wave: string;
  finale_at: string;
  finale_place: string;
  lifecycle_status: ArenaCampusLifecycle;
  is_active: boolean;
};

const EMPTY_FORM: CampusForm = {
  name: '',
  acronym: '',
  code: '',
  logo_url: '',
  city: '',
  wave: '',
  finale_at: '',
  finale_place: '',
  lifecycle_status: 'confirmed',
  is_active: true,
};

function toForm(campus?: ArenaCampus | null): CampusForm {
  if (!campus) return EMPTY_FORM;
  return {
    name: campus.name ?? '',
    acronym: campus.acronym ?? campus.code ?? '',
    code: campus.code ?? '',
    logo_url: campus.logo_url ?? '',
    city: campus.city ?? '',
    wave: campus.wave ? String(campus.wave) : '',
    finale_at: campus.finale_at ? campus.finale_at.slice(0, 16) : '',
    finale_place: campus.finale_place ?? '',
    lifecycle_status: (campus.lifecycle_status as ArenaCampusLifecycle) || 'confirmed',
    is_active: campus.is_active !== false,
  };
}

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function ArenaCampusesPage() {
  const board = useArenaCampuses();
  const settingsQuery = useArenaEditionSettings();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<CampusForm>(EMPTY_FORM);
  const [settingsDraft, setSettingsDraft] = useState<ArenaEditionSettings | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const uploadLogo = useUploadImageFile();

  const selected = useMemo(
    () => board.data?.campuses.find((campus) => campus.id === selectedId) ?? null,
    [board.data?.campuses, selectedId],
  );

  const create = useArenaAction((payload: Record<string, unknown>) =>
    apiClient.post(Endpoints.arena.campuses, payload),
  );
  const update = useArenaAction((input: { id: string; payload: Record<string, unknown> }) =>
    apiClient.patch(Endpoints.arena.campus(input.id), input.payload),
  );
  const deactivate = useArenaAction((id: string) => apiClient.post(Endpoints.arena.deactivateCampus(id), {}));
  const saveSettings = useArenaAction((payload: Partial<ArenaEditionSettings>) =>
    apiClient.put(Endpoints.arena.settings, payload),
  );

  const settings = settingsDraft ?? settingsQuery.data ?? null;
  const totals = board.data?.totals;
  const goal = board.data?.registration_goal ?? settings?.registration_goal ?? 2500;

  const openCreate = () => {
    setSelectedId(null);
    setForm(EMPTY_FORM);
  };

  const openEdit = (campus: ArenaCampus) => {
    setSelectedId(campus.id);
    setForm(toForm(campus));
  };

  const payloadFromForm = () => ({
    name: form.name.trim(),
    acronym: form.acronym.trim(),
    code: form.code.trim() || undefined,
    logo_url: form.logo_url.trim() || null,
    city: form.city.trim() || null,
    wave: form.wave ? Number(form.wave) : null,
    finale_at: form.finale_at ? new Date(form.finale_at).toISOString() : null,
    finale_place: form.finale_place.trim() || null,
    lifecycle_status: form.lifecycle_status,
    is_active: form.is_active,
  });

  const submit = async () => {
    if (form.name.trim().length < 2 || form.acronym.trim().length < 1) {
      toast.error('Nom et sigle sont obligatoires.');
      return;
    }
    try {
      if (selectedId) {
        await update.mutateAsync({ id: selectedId, payload: payloadFromForm() });
        toast.success('Campus mis à jour. Visible dans l’app sans nouvelle version.');
      } else {
        await create.mutateAsync(payloadFromForm());
        toast.success('Campus créé.');
        openCreate();
      }
    } catch (error) {
      toastApiError(error);
    }
  };

  const softDisable = async () => {
    if (!selectedId) return;
    try {
      await deactivate.mutateAsync(selectedId);
      toast.success('Campus désactivé (conservé pour les inscrits).');
    } catch (error) {
      toastApiError(error);
    }
  };

  const exportCsv = async (campusId?: string) => {
    try {
      const csv = await apiClient.get<string>(
        campusId ? Endpoints.arena.campusRegistrationsCsv(campusId) : Endpoints.arena.registrationsCsv,
      );
      downloadCsv(campusId ? `arena-campus-${campusId}.csv` : 'arena-registrations.csv', csv);
      toast.success('Export CSV téléchargé.');
    } catch (error) {
      toastApiError(error);
    }
  };

  const persistSettings = async () => {
    if (!settings) return;
    try {
      await saveSettings.mutateAsync(settings);
      setSettingsDraft(null);
      toast.success('Paramètres Arena enregistrés.');
    } catch (error) {
      toastApiError(error);
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Arena"
        title="Campus"
        description="Gestion des campus visés, compteurs d’inscriptions et objectif 2 500. Preuve joueur = numéro étudiant."
      />
      <ArenaTabs />

      {board.isLoading ? <Skeleton className="mb-4 h-28 w-full" /> : null}
      {board.isError ? <ErrorState error={board.error} onRetry={() => board.refetch()} /> : null}

      {board.data ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardBody>
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Objectif</p>
              <p className="mt-1 text-2xl font-black">{formatNumber(goal)}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Inscrits</p>
              <p className="mt-1 text-2xl font-black">{formatNumber(totals?.registered ?? 0)}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-xs font-bold uppercase tracking-wide text-muted">En attente</p>
              <p className="mt-1 text-2xl font-black">{formatNumber(totals?.pending ?? 0)}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Validés / actifs</p>
              <p className="mt-1 text-2xl font-black">{formatNumber(totals?.active ?? 0)}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Rejetés</p>
              <p className="mt-1 text-2xl font-black">{formatNumber(totals?.rejected ?? 0)}</p>
            </CardBody>
          </Card>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap gap-2">
        <Button type="button" onClick={openCreate}>
          Nouveau campus
        </Button>
        <Button type="button" variant="secondary" onClick={() => exportCsv()}>
          Export CSV global
        </Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader title="Campus de l’édition" description="Un campus avec inscrits se désactive, il ne se supprime pas." />
          <CardBody className="space-y-3">
            {(board.data?.campuses ?? []).map((campus) => (
              <button
                key={campus.id}
                type="button"
                onClick={() => openEdit(campus)}
                className={`flex w-full items-start gap-3 rounded-[18px] px-4 py-3 text-left transition ${
                  selectedId === campus.id ? 'bg-[#1A1A2E] text-white' : 'bg-surfaceMuted/70 hover:bg-surfaceMuted'
                }`}
              >
                {campus.logo_url ? (
                  <img src={campus.logo_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-xs font-black">
                    {(campus.acronym || campus.code || '?').slice(0, 3)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold">{campus.name}</p>
                    <Badge tone={campus.is_active === false ? 'danger' : 'neutral'}>
                      {campus.is_active === false ? 'Inactif' : campusLifecycleLabel(campus.lifecycle_status)}
                    </Badge>
                    {campus.wave ? <Badge tone="neutral">Vague {campus.wave}</Badge> : null}
                  </div>
                  <p className={`text-sm ${selectedId === campus.id ? 'text-white/80' : 'text-muted'}`}>
                    {campus.acronym || campus.code}
                    {campus.city ? ` · ${campus.city}` : ''}
                  </p>
                  <p className={`mt-1 text-xs ${selectedId === campus.id ? 'text-white/70' : 'text-muted'}`}>
                    {formatNumber(campus.counters?.registered ?? 0)} inscrits ·{' '}
                    {formatNumber(campus.counters?.pending ?? 0)} attente ·{' '}
                    {formatNumber(campus.counters?.active ?? 0)} actifs
                  </p>
                </div>
              </button>
            ))}
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title={selected ? `Modifier · ${selected.name}` : 'Créer un campus'}
              description="Les apps lisent GET /arena/edition : pas de rebuild mobile requis."
            />
            <CardBody className="space-y-3">
              <Input label="Nom" value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Sigle"
                  value={form.acronym}
                  onChange={(e) => setForm((prev) => ({ ...prev, acronym: e.target.value }))}
                />
                <Input
                  label="Code"
                  value={form.code}
                  onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
                  hint="Optionnel à la création (sinon dérivé du sigle)."
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Logo</p>
                <div className="flex items-center gap-3">
                  {form.logo_url ? (
                    <img src={form.logo_url} alt="" className="h-14 w-14 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-xs text-muted">Aucun</div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (!file) return;
                        if (!file.type.startsWith('image/')) {
                          toast.error('Choisissez une image.');
                          return;
                        }
                        if (file.size > 5 * 1024 * 1024) {
                          toast.error('L’image dépasse 5 Mo.');
                          return;
                        }
                        void uploadLogo
                          .mutateAsync({
                            file,
                            ownerId: selectedId ? `arena-campus-${selectedId}` : 'arena-campus',
                          })
                          .then((result) => {
                            setForm((prev) => ({ ...prev, logo_url: result.secure_url }));
                            toast.success('Logo envoyé.');
                          })
                          .catch((error) => toastApiError(error));
                      }}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      loading={uploadLogo.isPending}
                      onClick={() => logoInputRef.current?.click()}
                    >
                      Choisir une image
                    </Button>
                    {form.logo_url ? (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setForm((prev) => ({ ...prev, logo_url: '' }))}
                      >
                        Retirer
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Ville" value={form.city} onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))} />
                <Select
                  label="Vague"
                  value={form.wave}
                  onChange={(e) => setForm((prev) => ({ ...prev, wave: e.target.value }))}
                  options={[
                    { value: '', label: 'Non définie' },
                    { value: '1', label: 'Vague 1' },
                    { value: '2', label: 'Vague 2' },
                  ]}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Date finale"
                  type="datetime-local"
                  value={form.finale_at}
                  onChange={(e) => setForm((prev) => ({ ...prev, finale_at: e.target.value }))}
                />
                <Input
                  label="Lieu finale"
                  value={form.finale_place}
                  onChange={(e) => setForm((prev) => ({ ...prev, finale_place: e.target.value }))}
                />
              </div>
              <Select
                label="Statut"
                value={form.lifecycle_status}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    lifecycle_status: e.target.value as ArenaCampusLifecycle,
                  }))
                }
                options={[
                  { value: 'to_confirm', label: 'À confirmer' },
                  { value: 'confirmed', label: 'Confirmé' },
                  { value: 'substitute', label: 'Remplaçant' },
                ]}
              />
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                />
                Campus actif (visible à l’inscription)
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={submit} disabled={create.isPending || update.isPending}>
                  {selected ? 'Enregistrer' : 'Créer'}
                </Button>
                {selected ? (
                  <>
                    <Button type="button" variant="secondary" onClick={() => exportCsv(selected.id)}>
                      CSV campus
                    </Button>
                    <Button type="button" variant="danger" onClick={softDisable} disabled={deactivate.isPending}>
                      Désactiver
                    </Button>
                  </>
                ) : null}
              </div>
            </CardBody>
          </Card>

          {settings ? (
            <Card>
              <CardHeader
                title="Règles paramétrables"
                description="Ne jamais inventer ces règles en dur dans le moteur."
              />
              <CardBody className="space-y-3">
                <Input
                  label="Objectif inscriptions"
                  type="number"
                  value={String(settings.registration_goal)}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settings,
                      registration_goal: Number(e.target.value) || 2500,
                    })
                  }
                />
                <Select
                  label="Mode de vérification"
                  value={settings.verification_mode}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settings,
                      verification_mode: e.target.value,
                    })
                  }
                  options={[
                    { value: 'manual', label: 'Manuel (numéro étudiant)' },
                    { value: 'roster_import', label: 'Import liste (à activer plus tard)' },
                    { value: 'email_domain', label: 'E-mail institutionnel (à activer plus tard)' },
                  ]}
                />
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={settings.require_regulation_consent}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settings,
                        require_regulation_consent: e.target.checked,
                      })
                    }
                  />
                  Consentement règlement obligatoire
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={settings.allow_player_campus_change}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settings,
                        allow_player_campus_change: e.target.checked,
                      })
                    }
                  />
                  Autoriser le joueur à changer de campus
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={settings.mission_requires_accepted_doc}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settings,
                        mission_requires_accepted_doc: e.target.checked,
                      })
                    }
                  />
                  Missions réservées aux numéros validés
                </label>
                <Button type="button" onClick={persistSettings} disabled={saveSettings.isPending}>
                  Sauver les paramètres
                </Button>
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

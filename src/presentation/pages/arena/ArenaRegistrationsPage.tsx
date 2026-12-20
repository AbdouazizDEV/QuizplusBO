import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useArenaAction, useArenaEdition, useArenaRegistrations } from '@application/arena/use-arena';
import type { Profile } from '@domain/entities/profile';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { Pagination } from '@presentation/components/data/Pagination';
import { EmptyState } from '@presentation/components/feedback/EmptyState';
import { ProfilePickerField } from '@presentation/components/pickers/ProfilePickerField';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Input } from '@presentation/components/ui/Input';
import { Select } from '@presentation/components/ui/Select';
import { Textarea } from '@presentation/components/ui/Textarea';
import { toastApiError } from '@shared/lib/api-error-toast';
import { formatNumber } from '@shared/lib/format';
import { formatProfileLabel } from '@shared/lib/profile-label';
import { useDebouncedValue } from '@shared/lib/use-debounced-value';
import { ArenaTabs } from './ArenaTabs';

const LIMIT = 20;

const DOCUMENT_LABEL: Record<string, string> = {
  pending: 'En attente',
  accepted: 'Accepté',
  rejected: 'Rejeté',
};

function documentTone(status: string): 'warning' | 'success' | 'danger' | 'neutral' {
  if (status === 'accepted') return 'success';
  if (status === 'rejected') return 'danger';
  if (status === 'pending') return 'warning';
  return 'neutral';
}

export default function ArenaRegistrationsPage() {
  const edition = useArenaEdition();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [documentStatus, setDocumentStatus] = useState('');
  const [identity, setIdentity] = useState('');
  const [campusId, setCampusId] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  const list = useArenaRegistrations({
    page,
    limit: LIMIT,
    search: debouncedSearch || undefined,
    document_status: documentStatus || undefined,
    identity: identity || undefined,
    campus_id: campusId || undefined,
  });

  const registrations = useMemo(
    () =>
      (list.data?.registrations ?? list.data?.items ?? []).map((row) => ({
        id: row.id,
        pseudonym: row.pseudonym,
        campus: row.campus,
        documentStatus: row.document_status,
        documentReference: row.document_reference,
        documentNote: row.document_note,
        identityVerified: row.identity_verified,
      })),
    [list.data?.items, list.data?.registrations],
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decision, setDecision] = useState<'accepted' | 'rejected'>('accepted');
  const [note, setNote] = useState('');
  const [actorId, setActorId] = useState<string | null>(null);
  const [actorLabel, setActorLabel] = useState<string | null>(null);
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const selected = registrations.find((row) => row.id === selectedId) ?? null;
  const summary = list.data?.summary;

  const review = useArenaAction(
    (input: { registrationId: string; actor_id: string; decision: 'accepted' | 'rejected'; note: string }) =>
      apiClient.post(Endpoints.arena.reviewDocument(input.registrationId), {
        actor_id: input.actor_id,
        decision: input.decision,
        note: input.note,
      }),
  );
  const verify = useArenaAction((registrationId: string) =>
    apiClient.post(Endpoints.arena.verifyIdentity(registrationId), { confirmed: true }),
  );

  const submitReview = async () => {
    if (!selected || !actorId) return;
    if (decision === 'rejected' && note.trim().length < 8) {
      toast.error('Un rejet demande une note d’au moins 8 caractères, affichée au joueur.');
      return;
    }
    try {
      await review.mutateAsync({ registrationId: selected.id, actor_id: actorId, decision, note: note.trim() });
      toast.success(
        decision === 'accepted'
          ? 'Numéro étudiant accepté. Le joueur est notifié.'
          : 'Numéro étudiant rejeté. Le joueur est notifié.',
      );
      setNote('');
      void list.refetch();
    } catch (error) {
      toastApiError(error);
    }
  };

  const submitIdentity = async () => {
    if (!selected || !identityConfirmed) return;
    try {
      await verify.mutateAsync(selected.id);
      toast.success('Identité vérifiée. Le joueur est notifié.');
      setIdentityConfirmed(false);
      void list.refetch();
    } catch (error) {
      toastApiError(error);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Arena"
        title="Inscriptions & justificatifs"
        description="Contrôle campus : justificatif obligatoire avant qualification. Téléphone et e-mail restent hors de cette liste."
      />
      <ArenaTabs />

      <div className="grid gap-4 sm:grid-cols-3">
        <Summary label="En attente" value={formatNumber(summary?.pending ?? 0)} tone="bg-[#FFF6E8] dark:bg-[#3a2a18]" />
        <Summary label="Acceptés" value={formatNumber(summary?.accepted ?? 0)} tone="bg-[#E7F6EF] dark:bg-[#163028]" />
        <Summary label="Rejetés" value={formatNumber(summary?.rejected ?? 0)} tone="bg-[#FFEDE6] dark:bg-[#3a221c]" />
      </div>

      <Card>
        <CardBody className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Input
            label="Rechercher"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Pseudonyme ou référence…"
          />
          <Select
            label="Justificatif"
            value={documentStatus}
            onChange={(event) => {
              setDocumentStatus(event.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Tous' },
              { value: 'pending', label: 'En attente' },
              { value: 'accepted', label: 'Accepté' },
              { value: 'rejected', label: 'Rejeté' },
            ]}
          />
          <Select
            label="Identité"
            value={identity}
            onChange={(event) => {
              setIdentity(event.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Toutes' },
              { value: 'unverified', label: 'À vérifier' },
              { value: 'verified', label: 'Vérifiée' },
            ]}
          />
          <Select
            label="Campus"
            value={campusId}
            onChange={(event) => {
              setCampusId(event.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Tous' },
              ...(edition.data?.campuses ?? []).map((campus) => ({ value: campus.id, label: campus.name })),
            ]}
          />
        </CardBody>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Inscrits" description={`${formatNumber(list.data?.total ?? registrations.length)} résultat(s)`} />
          <CardBody>
            {list.isLoading ? (
              <p className="text-sm text-muted">Chargement des inscrits…</p>
            ) : list.isError ? (
              <EmptyState title="Inscriptions indisponibles" description="La liste des inscrits n’a pas pu être chargée." />
            ) : registrations.length === 0 ? (
              <EmptyState title="Aucune inscription" description="Aucun inscrit pour ces filtres." />
            ) : (
              <ul className="space-y-2">
                {registrations.map((row) => {
                  const active = row.id === selectedId;
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(row.id)}
                        className={`w-full rounded-[18px] px-4 py-3 text-left transition ${
                          active ? 'bg-[#1A1A2E] text-white dark:bg-white dark:text-[#1A1A2E]' : 'bg-surfaceMuted hover:bg-surface'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold">{row.pseudonym}</p>
                          <Badge tone={documentTone(row.documentStatus)} size="sm">
                            {DOCUMENT_LABEL[row.documentStatus] ?? row.documentStatus}
                          </Badge>
                          <Badge tone={row.identityVerified ? 'success' : 'warning'} size="sm">
                            {row.identityVerified ? 'Identité OK' : 'Identité à vérifier'}
                          </Badge>
                        </div>
                        <p className={`mt-1 text-sm ${active ? 'opacity-90' : 'text-muted'}`}>{row.campus}</p>
                        {row.documentReference ? (
                          <p className={`mt-1 text-xs ${active ? 'opacity-80' : 'text-muted'}`}>Réf. {row.documentReference}</p>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <Pagination
              page={list.data?.page ?? page}
              limit={list.data?.limit ?? LIMIT}
              total={list.data?.total ?? 0}
              onPageChange={setPage}
            />
          </CardBody>
        </Card>

        <Card className="h-fit lg:sticky lg:top-4">
          <CardHeader
            title="Décision"
            description={selected ? `${selected.pseudonym} · ${selected.campus}` : 'Choisis un inscrit dans la liste.'}
          />
          <CardBody className="space-y-4">
            <ProfilePickerField
              label="Acteur (contrôle)"
              value={actorId}
              displayLabel={actorLabel}
              onChange={(id, profile) => {
                setActorId(id);
                setActorLabel(profile ? formatProfileLabel(profile as Profile) : null);
              }}
            />
            <Select
              label="Justificatif"
              value={decision}
              onChange={(event) => setDecision(event.target.value as 'accepted' | 'rejected')}
              options={[
                { value: 'accepted', label: 'Accepter' },
                { value: 'rejected', label: 'Rejeter' },
              ]}
            />
            <Textarea
              label="Note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              hint="Rejet : au moins 8 caractères (visible par le joueur). Acceptation : justificatif déjà déposé."
              rows={3}
            />
            <Button
              className="w-full"
              disabled={!selected || !actorId || review.isPending}
              loading={review.isPending}
              onClick={() => void submitReview()}
            >
              Enregistrer la décision
            </Button>
            <div className="rounded-[18px] bg-surfaceMuted px-4 py-3 space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={identityConfirmed}
                  onChange={(event) => setIdentityConfirmed(event.target.checked)}
                />
                L’identité a été vérifiée en présentiel / en ligne.
              </label>
              <Button
                variant="secondary"
                className="w-full"
                disabled={!selected || !identityConfirmed || verify.isPending}
                loading={verify.isPending}
                onClick={() => void submitIdentity()}
              >
                Marquer l’identité vérifiée
              </Button>
            </div>
            {selected?.documentNote ? <p className="text-sm text-muted">Note actuelle : {selected.documentNote}</p> : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={`rounded-[18px] p-4 ${tone}`}>
      <p className="text-2xs font-bold uppercase tracking-widest text-muted">{label}</p>
      <p className="mt-1 text-2xl font-black text-foreground">{value}</p>
    </div>
  );
}

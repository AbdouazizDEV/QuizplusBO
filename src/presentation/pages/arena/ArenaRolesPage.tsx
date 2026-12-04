import { useState } from 'react';
import { toast } from 'sonner';
import { useArenaAction } from '@application/arena/use-arena';
import { ARENA_ROLES, type ArenaRoleId } from '@domain/entities/arena';
import type { Profile } from '@domain/entities/profile';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ProfilePickerField } from '@presentation/components/pickers/ProfilePickerField';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Select } from '@presentation/components/ui/Select';
import { toastApiError } from '@shared/lib/api-error-toast';
import { formatProfileLabel } from '@shared/lib/profile-label';
import { ArenaTabs } from './ArenaTabs';

export default function ArenaRolesPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [role, setRole] = useState<ArenaRoleId>('relecteur');
  const [confirmed, setConfirmed] = useState(false);
  const grant = useArenaAction((input: { user_id: string; role: ArenaRoleId }) =>
    apiClient.post(Endpoints.arena.grantRole, { ...input, confirmed: true }),
  );

  const save = async () => {
    if (!userId || !confirmed) return;
    try {
      await grant.mutateAsync({ user_id: userId, role });
      toast.success(`Rôle enregistré pour ${label ?? 'ce joueur'}.`);
      setConfirmed(false);
    } catch (error) {
      toastApiError(error);
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Arena"
        title="Rôles"
        description="Le joueur se choisit par son pseudonyme. Un sponsor ne reçoit ni coordonnées ni droit d'écriture."
      />
      <ArenaTabs />
      <Card className="max-w-2xl">
        <CardHeader title="Attribuer un rôle" />
        <CardBody className="space-y-4">
          <ProfilePickerField
            label="Joueur"
            value={userId}
            displayLabel={label}
            onChange={(id, profile) => {
              setUserId(id);
              setLabel(profile ? formatProfileLabel(profile as Profile) : null);
            }}
          />
          <Select
            label="Rôle"
            value={role}
            onChange={(event) => setRole(event.target.value as ArenaRoleId)}
            options={ARENA_ROLES.map((item) => ({ value: item.id, label: item.label }))}
          />
          {role === 'sponsor' ? (
            <p className="text-sm text-muted">Le sponsor voit des agrégats. Téléphone, e-mail et justificatif restent hors de son écran.</p>
          ) : null}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            Je confirme cette attribution.
          </label>
          <Button disabled={!userId || !confirmed || grant.isPending} loading={grant.isPending} onClick={() => void save()}>
            Enregistrer le rôle
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}

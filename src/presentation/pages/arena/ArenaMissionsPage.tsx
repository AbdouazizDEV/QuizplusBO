import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useArenaAction, useArenaEdition, useArenaMissions } from '@application/arena/use-arena';
import type { Profile } from '@domain/entities/profile';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ProfilePickerField } from '@presentation/components/pickers/ProfilePickerField';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Input } from '@presentation/components/ui/Input';
import { Select } from '@presentation/components/ui/Select';
import { toastApiError } from '@shared/lib/api-error-toast';
import { formatProfileLabel } from '@shared/lib/profile-label';
import { ArenaTabs } from './ArenaTabs';

type BracketMatch = {
  code: string;
  home_label: string;
  away_label: string;
  has_referee: boolean;
  round?: string;
  round_label?: string;
};

const PHASE_LABEL: Record<string, string> = {
  idle: 'Hors semaine campus',
  rest: 'Pas de mission aujourd’hui',
  upcoming: 'Créneaux à venir',
  in_progress: 'Quiz individuels ouverts',
  closed: 'Quiz individuels clos',
  friday_appeal: 'Vendredi — recours',
  friday_closed: 'Vendredi — Top 20 à publier',
  campus_finals: 'Samedi — finale live',
};

export default function ArenaMissionsPage() {
  const edition = useArenaEdition();
  const board = useArenaMissions();
  const [periodId, setPeriodId] = useState('');
  const [bracketMatches, setBracketMatches] = useState<BracketMatch[]>([]);
  const [bracketCode, setBracketCode] = useState('');
  const [refereeId, setRefereeId] = useState<string | null>(null);
  const [refereeLabel, setRefereeLabel] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerLabel, setPlayerLabel] = useState<string | null>(null);
  const [missionDay, setMissionDay] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const act = useArenaAction(async (job: () => Promise<unknown>) => job());

  const campusPeriods = useMemo(
    () => (edition.data?.periods ?? []).filter((period) => period.kind === 'campus_week' || period.kind === 'champions'),
    [edition.data?.periods],
  );

  useEffect(() => {
    if (periodId || !campusPeriods.length) return;
    const campus1 = campusPeriods.find((period) => /campus\s*1/i.test(period.label));
    setPeriodId((campus1 ?? campusPeriods[0])!.id);
  }, [campusPeriods, periodId]);

  useEffect(() => {
    if (!periodId) {
      setBracketMatches([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiClient.get<{
          rounds: Array<{ round: string; label: string; matches: Array<{ code: string; home_label: string; away_label: string; has_referee: boolean }> }>;
        }>(Endpoints.arena.bracket(periodId));
        if (cancelled) return;
        setBracketMatches(
          data.rounds.flatMap((round) =>
            round.matches.map((match) => ({
              ...match,
              round: round.round,
              round_label: round.label,
            })),
          ),
        );
      } catch {
        if (!cancelled) setBracketMatches([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [periodId]);

  const assignBracketReferee = async () => {
    if (!periodId || !bracketCode || !refereeId) return;
    try {
      const data = (await act.mutateAsync(() =>
        apiClient.post<{
          rounds: Array<{ round: string; label: string; matches: Array<{ code: string; home_label: string; away_label: string; has_referee: boolean }> }>;
        }>(Endpoints.arena.bracketReferee(periodId, bracketCode), { user_id: refereeId }),
      )) as {
        rounds: Array<{ round: string; label: string; matches: Array<{ code: string; home_label: string; away_label: string; has_referee: boolean }> }>;
      };
      setBracketMatches(
        data.rounds.flatMap((round) =>
          round.matches.map((match) => ({
            ...match,
            round: round.round,
            round_label: round.label,
          })),
        ),
      );
      toast.success(`Arbitre nommé sur ${bracketCode}.`);
    } catch (error) {
      toastApiError(error);
    }
  };

  const tieBreak = async () => {
    if (!periodId || !playerId || !/^\d{4}-\d{2}-\d{2}$/.test(missionDay)) {
      toast.error('Choisis la période, le joueur et un vendredi (AAAA-MM-JJ).');
      return;
    }
    try {
      await act.mutateAsync(() =>
        apiClient.post(Endpoints.arena.tieBreaks, { period_id: periodId, user_id: playerId, mission_day: missionDay }),
      );
      toast.success(`Départage ouvert pour ${playerLabel ?? 'ce joueur'}.`);
    } catch (error) {
      toastApiError(error);
    }
  };

  const phase = typeof board.data?.phase === 'string' ? board.data.phase : '';
  const finals = board.data?.finals as { open?: boolean; reason?: string } | undefined;
  const withoutReferee = bracketMatches.filter((match) => !match.has_referee).length;
  const selected = bracketMatches.find((match) => match.code === bracketCode) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Arena"
        title="Finale live & organisation"
        description="Lun–jeu : quiz individuels (pas d’arbitre). Vendredi : Top 20. Samedi : nomme les arbitres sur le tableau et la scène."
      />
      <ArenaTabs />

      <Card className="border-brand-500/20 bg-gradient-to-br from-[#FFF8F0] to-white dark:from-[#2a2218] dark:to-surface">
        <CardBody className="grid gap-3 md:grid-cols-3">
          <div>
            <p className="text-2xs font-bold uppercase tracking-widest text-muted">Phase</p>
            <p className="mt-1 font-bold text-foreground">{(PHASE_LABEL[phase] ?? phase) || 'Chargement…'}</p>
          </div>
          <div className="md:col-span-2">
            <p className="text-2xs font-bold uppercase tracking-widest text-muted">Consigne</p>
            <p className="mt-1 text-sm text-muted">
              {(finals?.reason as string) ||
                'Les affrontements live (avec arbitre) sont réservés au samedi. Prépare les questions dans Banque live.'}
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
          <Select
            label="Semaine campus"
            value={periodId}
            onChange={(event) => {
              setPeriodId(event.target.value);
              setBracketCode('');
            }}
            options={[
              { value: '', label: 'Choisir une période' },
              ...campusPeriods.map((period) => ({ value: period.id, label: period.label })),
            ]}
          />
          <div className="flex flex-wrap gap-2 pb-1">
            <Badge tone={withoutReferee ? 'warning' : 'success'}>
              {bracketMatches.length
                ? `${bracketMatches.length - withoutReferee}/${bracketMatches.length} matchs avec arbitre`
                : 'Tableau non publié'}
            </Badge>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Nommer un arbitre (samedi)"
          description="Le joueur doit déjà avoir le rôle arbitre. Codes type r20-1, r10-1, stage-final."
        />
        <CardBody className="space-y-4">
          {!periodId ? <p className="text-sm text-muted">Choisis d’abord une semaine campus.</p> : null}
          {periodId && bracketMatches.length === 0 ? (
            <p className="text-sm text-muted">
              Aucun match : publie le Top 20 (onglet Classement) pour générer le tableau, ou la période n’a pas encore de bracket.
            </p>
          ) : null}

          {bracketMatches.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {bracketMatches.map((match) => {
                const active = match.code === bracketCode;
                return (
                  <button
                    key={match.code}
                    type="button"
                    onClick={() => setBracketCode(match.code)}
                    className={`rounded-[18px] px-4 py-3 text-left transition ${
                      active ? 'bg-[#1A1A2E] text-white dark:bg-white dark:text-[#1A1A2E]' : 'bg-surfaceMuted hover:bg-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide opacity-80">{match.round_label || match.round || match.code}</span>
                      <Badge tone={match.has_referee ? 'success' : 'warning'} size="sm">
                        {match.has_referee ? 'Arbitre OK' : 'Sans arbitre'}
                      </Badge>
                    </div>
                    <p className="mt-1 font-bold">{match.code}</p>
                    <p className={`text-sm ${active ? 'opacity-90' : 'text-muted'}`}>
                      {match.code === 'stage-final' || match.round === 'stage_final'
                        ? match.away_label || match.home_label
                        : `${match.home_label} contre ${match.away_label}`}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <ProfilePickerField
              label="Arbitre"
              value={refereeId}
              displayLabel={refereeLabel}
              onChange={(id, profile) => {
                setRefereeId(id);
                setRefereeLabel(profile ? formatProfileLabel(profile as Profile) : null);
              }}
            />
            <div className="flex items-end">
              <Button
                className="w-full"
                disabled={!periodId || !bracketCode || !refereeId || act.isPending}
                loading={act.isPending}
                onClick={() => void assignBracketReferee()}
              >
                {selected ? `Nommer sur ${selected.code}` : 'Nommer l’arbitre'}
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Départage du vendredi" description="Uniquement pour les ex æquo concernés. N’ouvre pas les missions générales." />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <ProfilePickerField
            label="Joueur"
            value={playerId}
            displayLabel={playerLabel}
            onChange={(id, profile) => {
              setPlayerId(id);
              setPlayerLabel(profile ? formatProfileLabel(profile as Profile) : null);
            }}
          />
          <Input label="Vendredi" type="date" value={missionDay} onChange={(event) => setMissionDay(event.target.value)} />
          <div>
            <Button disabled={act.isPending || !periodId} onClick={() => void tieBreak()}>
              Ouvrir le départage
            </Button>
          </div>
        </CardBody>
      </Card>

      <div>
        <button
          type="button"
          className="text-sm font-semibold text-muted underline-offset-2 hover:text-foreground hover:underline"
          onClick={() => setShowAdvanced((value) => !value)}
        >
          {showAdvanced ? 'Masquer l’aide organisation' : 'Aide organisation (rappel SP03)'}
        </button>
        {showAdvanced ? (
          <Card className="mt-3">
            <CardBody className="space-y-2 text-sm text-muted">
              <p>Les quiz individuels lun–jeu se jouent dans l’app (onglet Missions joueur), pas ici.</p>
              <p>Les questions d’arbitrage live se préparent dans <strong className="text-foreground">Banque live / arbitre</strong>.</p>
              <p>Le Top 20 se fige et se publie dans <strong className="text-foreground">Classement</strong> le vendredi après 12 h.</p>
              <p>Les textes joueurs se modifient dans <strong className="text-foreground">Contenu</strong>.</p>
            </CardBody>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

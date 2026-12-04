import { useMemo, useState } from 'react';
import { useArenaCompetitionEvents, useArenaResilience } from '@application/arena/use-arena';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ErrorState } from '@presentation/components/feedback/ErrorState';
import { Badge } from '@presentation/components/ui/Badge';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Input } from '@presentation/components/ui/Input';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { formatNumber } from '@shared/lib/format';
import { ArenaTabs } from './ArenaTabs';

const KIND_LABELS: Record<string, string> = {
  answer_accepted: 'Réponse acceptée',
  answer_replay: 'Rejeu',
  answer_persist_failure: 'Échec écriture',
  attempt_resume: 'Reprise',
  attempt_abandon: 'Abandon',
  attempt_submitted: 'Soumission',
  score_sync: 'Score sync',
  score_correction: 'Correction score',
  qualification_freeze: 'Gel classement',
  qualification_publish: 'Publication Top 20',
  qualification_decision: 'Décision qualification',
  qualification_order: 'Départage',
  qualification_forfeit: 'Forfait',
  match_buzz: 'Buzz live',
  match_ruling: 'Arbitrage',
  bracket_pairing: 'Appariement',
  screen_blur: 'Sortie écran',
  screen_focus: 'Retour écran',
};

const KIND_OPTIONS = Object.keys(KIND_LABELS);

export default function ArenaResiliencePage() {
  const snapshot = useArenaResilience();
  const signals = snapshot.data?.signals;
  const alerts = snapshot.data?.alerts ?? [];
  const tips = (snapshot.data as { tips?: string[] } | undefined)?.tips ?? [];
  const level = (snapshot.data as { level?: string } | undefined)?.level ?? (snapshot.data?.ok === false ? 'alert' : 'ok');
  const purpose =
    (snapshot.data as { purpose?: string } | undefined)?.purpose ??
    'Suivi solidité des quiz individuels Arena et détection de comportements anormaux.';

  const [subject, setSubject] = useState('');
  const [kind, setKind] = useState('');
  const [campusId, setCampusId] = useState('');
  const [userId, setUserId] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [attemptId, setAttemptId] = useState('');

  const filters = useMemo(
    () => ({
      subject: subject || undefined,
      kind: kind || undefined,
      campus_id: campusId.trim() || undefined,
      user_id: userId.trim() || undefined,
      period_id: periodId.trim() || undefined,
      session_id: sessionId.trim() || undefined,
      attempt_id: attemptId.trim() || undefined,
      limit: 100,
    }),
    [subject, kind, campusId, userId, periodId, sessionId, attemptId],
  );

  const journal = useArenaCompetitionEvents(filters);
  const events = journal.data?.events ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Arena"
        title="Contrôle & intégrité"
        description="Signaux process anti-triche + journal durable des événements digital/live (vendredi / live) : chronologie, filtres et preuves."
      />
      <ArenaTabs />

      <Card className="border-brand-500/20 bg-gradient-to-br from-[#F3EEF8] to-white dark:from-[#2a2236] dark:to-surface">
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-foreground">État process (mémoire)</p>
            <p className="mt-1 text-sm text-muted">{purpose}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={level === 'ok' ? 'success' : 'danger'}>{level === 'ok' ? 'OK' : 'Alerte'}</Badge>
            <Button variant="secondary" size="sm" onClick={() => void snapshot.refetch()} disabled={snapshot.isFetching}>
              Actualiser
            </Button>
          </div>
        </CardBody>
      </Card>

      {snapshot.isLoading ? <Skeleton className="h-40 w-full" /> : null}
      {snapshot.isError ? <ErrorState error={snapshot.error} onRetry={() => snapshot.refetch()} /> : null}

      {snapshot.data ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Tile label="Réponses OK" value={formatNumber(signals?.answers_saved ?? 0)} tone="bg-[#F3EEF8] dark:bg-[#2a2236]" />
            <Tile label="Reprises" value={formatNumber(signals?.resumes ?? 0)} tone="bg-[#E7F6EF] dark:bg-[#163028]" />
            <Tile label="Rejeux" value={formatNumber(signals?.replays ?? 0)} tone="bg-[#E8F4FF] dark:bg-[#1a2838]" />
            <Tile label="Échecs écriture" value={formatNumber(signals?.persist_failures ?? 0)} tone="bg-[#FFEDE6] dark:bg-[#3a221c]" />
            <Tile label="Confirm. lentes" value={formatNumber(signals?.slow_answers ?? 0)} tone="bg-[#FFF6E8] dark:bg-[#3a2a18]" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Alertes actives" description="Une écriture ratée suffit. Cinq confirmations ≥ 2 s signalent un ralentissement." />
              <CardBody className="space-y-2">
                {alerts.length === 0 ? (
                  <p className="rounded-[18px] bg-surfaceMuted px-4 py-3 text-sm text-muted">Aucun signal d’alerte sur ce processus.</p>
                ) : (
                  alerts.map((alert) => (
                    <p key={alert.code} className="rounded-[18px] bg-[#FFEDE6] px-4 py-3 text-sm font-semibold dark:bg-[#3a221c]">
                      {alert.detail}
                    </p>
                  ))
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Lecture rapide" description="Compteurs process + journal durable ci-dessous (QZ-286 / QZ-287)." />
              <CardBody className="space-y-2 text-sm text-muted">
                {(tips.length
                  ? tips
                  : [
                      'Échecs d’écriture : surveiller multi-appareils / retry.',
                      'Confirmations lentes : latence ou automatisation.',
                      'Reprises nombreuses : abandons ou appels répétés.',
                      'Erreur non résolue : suspendre la qualification, sans sanction auto.',
                    ]
                ).map((tip) => (
                  <p key={tip} className="rounded-[18px] bg-surfaceMuted px-4 py-3">
                    {tip}
                  </p>
                ))}
                {signals?.last_attempt_id ? (
                  <p className="text-xs">Dernière tentative suivie : {signals.last_attempt_id}</p>
                ) : null}
              </CardBody>
            </Card>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader
          title="Journal de compétition"
          description="Chronologie durable digital/live : réponses, scores, décisions, forfaits, arbitrages. Filtrer campus / session / joueur."
        />
        <CardBody className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="space-y-1 text-sm">
              <span className="text-2xs font-bold uppercase tracking-widest text-muted">Sujet</span>
              <select
                className="w-full rounded-[14px] border border-border bg-surface px-3 py-2 text-sm"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                <option value="">Tous</option>
                <option value="digital">Digital</option>
                <option value="live">Live</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-2xs font-bold uppercase tracking-widest text-muted">Type</span>
              <select
                className="w-full rounded-[14px] border border-border bg-surface px-3 py-2 text-sm"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="">Tous</option>
                {KIND_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {KIND_LABELS[code]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-2xs font-bold uppercase tracking-widest text-muted">Campus ID</span>
              <Input value={campusId} onChange={(e) => setCampusId(e.target.value)} placeholder="uuid campus" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-2xs font-bold uppercase tracking-widest text-muted">Joueur ID</span>
              <Input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="uuid joueur" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-2xs font-bold uppercase tracking-widest text-muted">Période ID</span>
              <Input value={periodId} onChange={(e) => setPeriodId(e.target.value)} placeholder="uuid période" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-2xs font-bold uppercase tracking-widest text-muted">Session / match</span>
              <Input value={sessionId} onChange={(e) => setSessionId(e.target.value)} placeholder="match_code" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-2xs font-bold uppercase tracking-widest text-muted">Tentative ID</span>
              <Input value={attemptId} onChange={(e) => setAttemptId(e.target.value)} placeholder="uuid attempt" />
            </label>
            <div className="flex items-end">
              <Button variant="secondary" size="sm" onClick={() => void journal.refetch()} disabled={journal.isFetching}>
                Actualiser journal
              </Button>
            </div>
          </div>

          {journal.isLoading ? <Skeleton className="h-32 w-full" /> : null}
          {journal.isError ? <ErrorState error={journal.error} onRetry={() => journal.refetch()} /> : null}

          {!journal.isLoading && !journal.isError ? (
            <div className="overflow-x-auto rounded-[18px] border border-border">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-surfaceMuted text-2xs uppercase tracking-widest text-muted">
                  <tr>
                    <th className="px-3 py-2 font-bold">Horodatage</th>
                    <th className="px-3 py-2 font-bold">Sujet</th>
                    <th className="px-3 py-2 font-bold">Événement</th>
                    <th className="px-3 py-2 font-bold">Joueur</th>
                    <th className="px-3 py-2 font-bold">Session</th>
                    <th className="px-3 py-2 font-bold">Q</th>
                    <th className="px-3 py-2 font-bold">Preuve</th>
                  </tr>
                </thead>
                <tbody>
                  {events.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-muted">
                        Aucun événement pour ces filtres. Le journal se remplit dès le prochain trafic mission / décision.
                      </td>
                    </tr>
                  ) : (
                    events.map((row) => (
                      <tr key={row.id} className="border-t border-border align-top">
                        <td className="px-3 py-2 whitespace-nowrap text-xs">{formatWhen(row.created_at)}</td>
                        <td className="px-3 py-2">
                          <Badge tone={row.subject === 'live' ? 'warning' : 'neutral'}>{row.subject}</Badge>
                        </td>
                        <td className="px-3 py-2 font-semibold">{KIND_LABELS[row.kind] ?? row.kind}</td>
                        <td className="px-3 py-2 font-mono text-xs">{shortId(row.user_id)}</td>
                        <td className="px-3 py-2 font-mono text-xs">
                          {row.match_code || shortId(row.session_id) || shortId(row.attempt_id) || '—'}
                        </td>
                        <td className="px-3 py-2">{row.question_position ?? '—'}</td>
                        <td className="px-3 py-2 max-w-[280px] truncate font-mono text-xs text-muted" title={JSON.stringify(row.payload ?? {})}>
                          {proofSummary(row.kind, row.payload)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <p className="border-t border-border px-3 py-2 text-xs text-muted">
                {journal.data?.count ?? 0} événement(s) — une erreur non résolue doit suspendre la qualification, sans sanction automatique.
              </p>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={`rounded-[18px] p-5 ${tone}`}>
      <p className="text-2xs font-bold uppercase tracking-widest text-muted">{label}</p>
      <p className="mt-2 text-3xl font-black text-foreground">{value}</p>
    </div>
  );
}

function shortId(value?: string | null) {
  if (!value) return '—';
  return value.length > 12 ? `${value.slice(0, 8)}…` : value;
}

function formatWhen(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('fr-FR', { timeZone: 'Africa/Dakar' });
}

function proofSummary(kind: string, payload?: Record<string, unknown>) {
  if (!payload) return '—';
  if (kind === 'score_correction' || kind === 'qualification_decision' || kind === 'qualification_forfeit') {
    const reason = typeof payload.reason === 'string' ? payload.reason : null;
    if (reason) return reason.slice(0, 80);
  }
  if (kind === 'answer_accepted' && typeof payload.option_id === 'string') return `option ${payload.option_id}`;
  if (kind === 'match_ruling' && typeof payload.decision === 'string') return payload.decision;
  if (kind === 'score_sync') {
    return `${payload.previous_score ?? '?'} → ${payload.next_score ?? '?'}`;
  }
  try {
    return JSON.stringify(payload).slice(0, 80);
  } catch {
    return '—';
  }
}

import { PageHeader } from '@presentation/components/data/PageHeader';
import { ErrorState } from '@presentation/components/feedback/ErrorState';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { formatNumber } from '@shared/lib/format';
import { useArenaProductDashboard } from '@application/arena/use-arena';
import { ArenaTabs } from './ArenaTabs';

export default function ArenaProductPage() {
  const dash = useArenaProductDashboard();
  const data = dash.data;

  return (
    <div>
      <PageHeader
        breadcrumb="Arena"
        title="Produit / tableau de bord"
        description="Vue ops : phase, inscriptions, anti-triche et copy réseaux (éditables dans Contenu)."
      />
      <ArenaTabs />
      {dash.isLoading ? <Skeleton className="h-40 w-full" /> : null}
      {dash.isError ? <ErrorState error={dash.error} onRetry={() => dash.refetch()} /> : null}
      {data ? (
        <div className="space-y-4">
          <Card>
            <CardHeader title="Consigne SP03" />
            <CardBody className="space-y-2 text-sm">
              <p>Semaine : {data.sp03.week_mode}. Finale : {data.sp03.finals_mode}.</p>
              {data.sp03.week_blurb ? <p className="font-bold">{data.sp03.week_blurb}</p> : null}
              <p className="text-muted">{data.sp03.calendar_note}</p>
              <p>
                Phase actuelle : <strong>{data.phase}</strong>
                {data.period ? ` · ${data.period.label}${data.period.campus ? ` (${data.period.campus})` : ''}` : ' · hors semaine campus'}
              </p>
              {data.next_period ? (
                <p className="text-muted">
                  Prochaine : {data.next_period.label} ({data.next_period.starts_on} → {data.next_period.ends_on})
                </p>
              ) : null}
            </CardBody>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Tile label="Inscriptions" value={formatNumber(data.registrations.total)} />
            <Tile label="Justificatifs OK" value={formatNumber(data.registrations.accepted)} />
            <Tile label="Justificatifs en attente" value={formatNumber(data.registrations.pending)} />
            <Tile label="Quiz joués (semaine)" value={formatNumber(data.activity.quiz_plays)} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Thématiques jouées" description="Univers Arena couverts cette semaine." />
              <CardBody className="space-y-2">
                {data.activity.themes.length === 0 ? (
                  <p className="text-sm text-muted">Aucune partie enregistrée pour l’instant.</p>
                ) : (
                  data.activity.themes.map((theme) => (
                    <div key={theme.universe} className="flex justify-between rounded-[18px] bg-surfaceMuted px-4 py-2 text-sm">
                      <span className="font-bold">{theme.universe}</span>
                      <span>{formatNumber(theme.plays)}</span>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Anti-triche" description={`Niveau : ${data.anti_cheat.level}`} />
              <CardBody className="space-y-2 text-sm">
                {data.anti_cheat.flags.length === 0 ? (
                  <p className="text-muted">Aucun signal d’alerte.</p>
                ) : (
                  data.anti_cheat.flags.map((flag) => (
                    <p key={flag.code} className="rounded-[18px] bg-surfaceMuted px-4 py-3 font-semibold">
                      {flag.detail}
                    </p>
                  ))
                )}
                <ul className="list-disc space-y-1 pl-5 text-muted">
                  {data.anti_cheat.prevention.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Publication / réseaux" />
              <CardBody className="space-y-2 text-sm">
                <p>{data.publish.social_copy}</p>
                {data.finalists ? (
                  <p className="font-bold">
                    Top {data.finalists.count} publié le {new Date(data.finalists.published_at).toLocaleString('fr-FR')}
                  </p>
                ) : (
                  <p className="text-muted">Publier depuis l’onglet Classement le vendredi après 12 h.</p>
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Arena Live / spectateurs" />
              <CardBody className="space-y-2 text-sm">
                <p>Pack public : {data.arena_live.spectator_endpoint}</p>
                <p>Host : {data.arena_live.host_commands}</p>
                <p className="text-muted">Partage d’écran côté client. Mode manuel arbitre si la technique lâche.</p>
              </CardBody>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-surfaceMuted p-5">
      <p className="text-2xs font-bold uppercase tracking-widest text-muted">{label}</p>
      <p className="mt-2 text-3xl font-black text-foreground">{value}</p>
    </div>
  );
}

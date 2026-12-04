import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useArenaAction, useArenaEdition } from '@application/arena/use-arena';
import type { ArenaPageContent } from '@domain/entities/arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { ErrorState } from '@presentation/components/feedback/ErrorState';
import { Button } from '@presentation/components/ui/Button';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Input } from '@presentation/components/ui/Input';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { Textarea } from '@presentation/components/ui/Textarea';
import { toastApiError } from '@shared/lib/api-error-toast';
import { ArenaTabs } from './ArenaTabs';

type ContentSection = 'hero' | 'tabs' | 'inscription' | 'classement' | 'finalistes' | 'missions' | 'calendrier' | 'product';

const SECTIONS: Array<{ id: ContentSection; label: string }> = [
  { id: 'hero', label: 'Hero' },
  { id: 'tabs', label: 'Onglets' },
  { id: 'inscription', label: 'Inscription' },
  { id: 'classement', label: 'Classement' },
  { id: 'finalistes', label: 'Top 20' },
  { id: 'missions', label: 'Missions' },
  { id: 'calendrier', label: 'Calendrier' },
  { id: 'product', label: 'Produit / réseaux' },
];

export default function ArenaContentPage() {
  const edition = useArenaEdition();
  const [draft, setDraft] = useState<ArenaPageContent | null>(null);
  const [section, setSection] = useState<ContentSection>('hero');
  const save = useArenaAction((input: { page_content: ArenaPageContent }) =>
    apiClient.put(Endpoints.arena.updateContent, input),
  );

  useEffect(() => {
    if (edition.data?.page_content) {
      setDraft(structuredClone(edition.data.page_content));
    }
  }, [edition.data?.page_content]);

  const persist = async () => {
    if (!draft) return;
    try {
      await save.mutateAsync({ page_content: draft });
      toast.success('Contenu Arena enregistré. Visible sur web et mobile.');
    } catch (error) {
      toastApiError(error);
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Arena"
        title="Contenu de la page"
        description="Textes joueurs de /arena et de tous les onglets. Rien n’est codé en dur côté clients."
      />
      <ArenaTabs />
      {edition.isLoading ? <Skeleton className="h-48 w-full" /> : null}
      {edition.isError ? <ErrorState error={edition.error} onRetry={() => edition.refetch()} /> : null}
      {draft ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SECTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={
                  section === item.id
                    ? 'rounded-full bg-[#1A1A2E] px-4 py-2 text-sm font-bold text-white dark:bg-white dark:text-[#1A1A2E]'
                    : 'rounded-full bg-surface px-4 py-2 text-sm font-bold text-muted hover:bg-surfaceMuted'
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          <Card>
            <CardHeader title={SECTIONS.find((item) => item.id === section)?.label ?? 'Contenu'} />
            <CardBody className="grid gap-4">
              {section === 'hero' ? (
                <>
                  <Input label="Titre" value={draft.hero_title} onChange={(e) => setDraft({ ...draft, hero_title: e.target.value })} />
                  <Input label="Badge" value={draft.hero_badge} onChange={(e) => setDraft({ ...draft, hero_badge: e.target.value })} />
                  <Textarea label="Intro" rows={3} value={draft.intro} onChange={(e) => setDraft({ ...draft, intro: e.target.value })} />
                  <Textarea
                    label="Note calendrier (callout)"
                    rows={3}
                    value={draft.calendar_note}
                    onChange={(e) => setDraft({ ...draft, calendar_note: e.target.value })}
                  />
                </>
              ) : null}

              {section === 'tabs' ? (
                <>
                  {(Object.keys(draft.tab_labels) as Array<keyof ArenaPageContent['tab_labels']>).map((key) => (
                    <Input
                      key={key}
                      label={key}
                      value={draft.tab_labels[key]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          tab_labels: { ...draft.tab_labels, [key]: e.target.value },
                        })
                      }
                    />
                  ))}
                </>
              ) : null}

              {section === 'inscription' ? (
                <>
                  <Input label="Titre" value={draft.inscription.title} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, title: e.target.value } })} />
                  <Textarea label="Lead (non inscrit)" rows={3} value={draft.inscription.lead} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, lead: e.target.value } })} />
                  <Textarea label="Justificatif accepté" rows={2} value={draft.inscription.document_accepted} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, document_accepted: e.target.value } })} />
                  <Textarea label="Justificatif rejeté" rows={2} value={draft.inscription.document_rejected} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, document_rejected: e.target.value } })} />
                  <Textarea label="Justificatif en attente" rows={2} value={draft.inscription.document_pending} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, document_pending: e.target.value } })} />
                  <Textarea label="Justificatif requis" rows={2} value={draft.inscription.document_required} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, document_required: e.target.value } })} />
                  <Input label="Titre partenaire" value={draft.inscription.partner_title} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, partner_title: e.target.value } })} />
                  <Textarea label="Lead partenaire" rows={2} value={draft.inscription.partner_lead} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, partner_lead: e.target.value } })} />
                  <Textarea label="Partenaire OK" rows={2} value={draft.inscription.partner_done} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, partner_done: e.target.value } })} />
                  <Input label="CTA partenaire" value={draft.inscription.partner_cta} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, partner_cta: e.target.value } })} />
                  <Input label="Titre visibilité" value={draft.inscription.visibility_title} onChange={(e) => setDraft({ ...draft, inscription: { ...draft.inscription, visibility_title: e.target.value } })} />
                </>
              ) : null}

              {section === 'classement' ? (
                <>
                  <Input label="Titre" value={draft.classement.title} onChange={(e) => setDraft({ ...draft, classement: { ...draft.classement, title: e.target.value } })} />
                  <Textarea label="Lead" rows={2} value={draft.classement.lead} onChange={(e) => setDraft({ ...draft, classement: { ...draft.classement, lead: e.target.value } })} />
                  <Textarea label="Callout vendredi" rows={2} value={draft.classement.friday_callout} onChange={(e) => setDraft({ ...draft, classement: { ...draft.classement, friday_callout: e.target.value } })} />
                  <Input label="Vide" value={draft.classement.empty} onChange={(e) => setDraft({ ...draft, classement: { ...draft.classement, empty: e.target.value } })} />
                </>
              ) : null}

              {section === 'finalistes' ? (
                <>
                  <Input label="Titre" value={draft.finalistes.title} onChange={(e) => setDraft({ ...draft, finalistes: { ...draft.finalistes, title: e.target.value } })} />
                  <Textarea label="Non publié" rows={2} value={draft.finalistes.empty_note} onChange={(e) => setDraft({ ...draft, finalistes: { ...draft.finalistes, empty_note: e.target.value } })} />
                  <Textarea label="En attente" rows={2} value={draft.finalistes.pending_note} onChange={(e) => setDraft({ ...draft, finalistes: { ...draft.finalistes, pending_note: e.target.value } })} />
                  <Textarea label="Chapeaux" rows={2} value={draft.finalistes.hat_copy} onChange={(e) => setDraft({ ...draft, finalistes: { ...draft.finalistes, hat_copy: e.target.value } })} />
                </>
              ) : null}

              {section === 'missions' ? (
                <>
                  <Input label="Titre" value={draft.missions.title} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, title: e.target.value } })} />
                  <Textarea label="Callout vendredi" rows={2} value={draft.missions.friday_callout} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, friday_callout: e.target.value } })} />
                  <Input label="Vide" value={draft.missions.empty} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, empty: e.target.value } })} />
                  <Input label="Section quiz" value={draft.missions.quiz_section_title} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, quiz_section_title: e.target.value } })} />
                  <Input label="Section live" value={draft.missions.live_section_title} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, live_section_title: e.target.value } })} />
                  <Textarea label="Live vide" rows={2} value={draft.missions.live_empty} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, live_empty: e.target.value } })} />
                  <Textarea label="Départage (concerné)" rows={2} value={draft.missions.tie_break_mine} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, tie_break_mine: e.target.value } })} />
                  <Textarea label="Départage (autres)" rows={2} value={draft.missions.tie_break_other} onChange={(e) => setDraft({ ...draft, missions: { ...draft.missions, tie_break_other: e.target.value } })} />
                  <Textarea
                    label="Labels de phase (JSON)"
                    rows={8}
                    value={JSON.stringify(draft.phase_labels, null, 2)}
                    onChange={(e) => {
                      try {
                        const parsed = JSON.parse(e.target.value) as Record<string, string>;
                        setDraft({ ...draft, phase_labels: parsed });
                      } catch {
                        /* garde la saisie invalidée jusqu’au blur / save */
                      }
                    }}
                    hint="Objet clé → libellé. Ex. friday_appeal."
                  />
                </>
              ) : null}

              {section === 'calendrier' ? (
                <>
                  <Input label="Titre" value={draft.calendrier.title} onChange={(e) => setDraft({ ...draft, calendrier: { ...draft.calendrier, title: e.target.value } })} />
                  <Textarea
                    label="Ligne lun–jeu"
                    rows={2}
                    hint="Placeholder {closes_at}"
                    value={draft.calendrier.weekday_line}
                    onChange={(e) => setDraft({ ...draft, calendrier: { ...draft.calendrier, weekday_line: e.target.value } })}
                  />
                  <Textarea
                    label="Ligne vendredi"
                    rows={2}
                    hint="Placeholder {appeal_until}"
                    value={draft.calendrier.friday_line}
                    onChange={(e) => setDraft({ ...draft, calendrier: { ...draft.calendrier, friday_line: e.target.value } })}
                  />
                  <Textarea label="Ligne samedi" rows={2} value={draft.calendrier.saturday_line} onChange={(e) => setDraft({ ...draft, calendrier: { ...draft.calendrier, saturday_line: e.target.value } })} />
                  <Textarea label="Lead pedigree" rows={2} value={draft.pedigree.lead} onChange={(e) => setDraft({ ...draft, pedigree: { ...draft.pedigree, lead: e.target.value } })} />
                </>
              ) : null}

              {section === 'product' ? (
                <>
                  <Textarea label="Blurb semaine (BO Produit)" rows={2} value={draft.product.week_blurb} onChange={(e) => setDraft({ ...draft, product: { ...draft.product, week_blurb: e.target.value } })} />
                  <Textarea label="Note calendrier produit" rows={2} value={draft.product.calendar_note} onChange={(e) => setDraft({ ...draft, product: { ...draft.product, calendar_note: e.target.value } })} />
                  <Textarea label="Copy sociale semaine" rows={2} value={draft.product.social_week} onChange={(e) => setDraft({ ...draft, product: { ...draft.product, social_week: e.target.value } })} />
                  <Textarea
                    label="Copy sociale finalistes"
                    rows={2}
                    hint="Placeholder {count}"
                    value={draft.product.social_finalists}
                    onChange={(e) => setDraft({ ...draft, product: { ...draft.product, social_finalists: e.target.value } })}
                  />
                  <Textarea label="Copy sociale en attente" rows={2} value={draft.product.social_pending} onChange={(e) => setDraft({ ...draft, product: { ...draft.product, social_pending: e.target.value } })} />
                </>
              ) : null}
            </CardBody>
          </Card>

          <div className="flex justify-end">
            <Button loading={save.isPending} disabled={save.isPending} onClick={() => void persist()}>
              Enregistrer le contenu
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

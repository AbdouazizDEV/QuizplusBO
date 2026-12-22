export const ARENA_ROLES = [
  { id: 'auteur', label: 'Auteur, prépare les brouillons' },
  { id: 'relecteur', label: 'Relecteur, valide, jamais sa propre question' },
  { id: 'host', label: 'Host, pilote le direct et voit les données habilitées' },
  { id: 'arbitre', label: 'Arbitre, recours, score et qualification' },
  { id: 'sponsor', label: 'Sponsor, agrégats seulement, aucune écriture' },
] as const;

export type ArenaRoleId = (typeof ARENA_ROLES)[number]['id'];

export const ARENA_UNIVERSES = [
  { code: 'senegal-afrique', label: 'Sénégal et Afrique' },
  { code: 'monde', label: 'Monde, Histoire et Actualités' },
  { code: 'sciences', label: 'Sciences, Tech et Innovation' },
  { code: 'business', label: 'Business, Société et Vie pratique' },
  { code: 'culture', label: 'Culture, Médias, Sport et Divertissement' },
] as const;

export const ARENA_WEEKDAYS = [
  { id: 'monday', label: 'Lundi' },
  { id: 'tuesday', label: 'Mardi' },
  { id: 'wednesday', label: 'Mercredi' },
  { id: 'thursday', label: 'Jeudi' },
] as const;

export const ARENA_ANSWER_LETTERS = ['A', 'B', 'C', 'D'] as const;

export type ArenaCampusLifecycle = 'to_confirm' | 'confirmed' | 'substitute';

export interface ArenaCampusCounters {
  registered: number;
  pending: number;
  accepted: number;
  rejected: number;
  active: number;
}

export interface ArenaCampus {
  id: string;
  code: string;
  name: string;
  acronym?: string;
  logo_url?: string | null;
  city?: string | null;
  wave?: number | null;
  finale_at?: string | null;
  finale_place?: string | null;
  lifecycle_status?: ArenaCampusLifecycle | string;
  role: string;
  prospect_order: number;
  is_active?: boolean;
  counters?: ArenaCampusCounters;
}

export interface ArenaCampusBoard {
  registration_goal: number;
  totals: ArenaCampusCounters;
  campuses: ArenaCampus[];
}

export interface ArenaEditionSettings {
  registration_goal: number;
  verification_mode: 'manual' | 'roster_import' | 'email_domain' | string;
  require_regulation_consent: boolean;
  allow_player_campus_change: boolean;
  mission_requires_accepted_doc: boolean;
}

export interface ArenaPeriod {
  id: string;
  kind: string;
  label: string;
  starts_on: string;
  ends_on: string;
  sort_order: number;
  campus: { id: string; code: string; name: string } | null;
  campus_confirmed_at: string | null;
}

export interface ArenaPageContent {
  hero_title: string;
  hero_badge: string;
  intro: string;
  calendar_note: string;
  tab_labels: {
    inscription: string;
    classement: string;
    finalistes: string;
    missions: string;
    calendrier: string;
    pedigree: string;
  };
  inscription: {
    title: string;
    lead: string;
    document_accepted: string;
    document_rejected: string;
    document_pending: string;
    document_required: string;
    partner_title: string;
    partner_lead: string;
    partner_done: string;
    partner_cta: string;
    visibility_title: string;
  };
  classement: {
    title: string;
    lead: string;
    friday_callout: string;
    empty: string;
  };
  finalistes: {
    title: string;
    empty_note: string;
    pending_note: string;
    hat_copy: string;
  };
  missions: {
    title: string;
    friday_callout: string;
    empty: string;
    quiz_section_title: string;
    live_section_title: string;
    live_empty: string;
    tie_break_mine: string;
    tie_break_other: string;
  };
  calendrier: {
    title: string;
    weekday_line: string;
    friday_line: string;
    saturday_line: string;
  };
  pedigree: {
    lead: string;
  };
  phase_labels: Record<string, string>;
  mission_state_labels: Record<string, string>;
  product: {
    week_blurb: string;
    calendar_note: string;
    social_week: string;
    social_finalists: string;
    social_pending: string;
  };
}

export interface ArenaEdition {
  edition_key: string;
  title?: string;
  starts_on?: string | null;
  ends_on?: string | null;
  timezone: string;
  status: string;
  premium_expires_at?: string | null;
  schedule: {
    daily_open_hours: string[];
    weekday_closes_at: string;
    friday_appeal_until: string;
  };
  settings?: ArenaEditionSettings;
  page_content?: ArenaPageContent;
  campuses: ArenaCampus[];
  periods: ArenaPeriod[];
}

export interface ArenaCoverageUniverse {
  code: string;
  label: string;
  reserve: number;
  digital_ready?: boolean;
  campus_ready?: boolean;
  finale_ready?: boolean;
}

export interface ArenaCoverage {
  validated?: number;
  reserve?: number;
  played?: number;
  universes?: ArenaCoverageUniverse[];
}

export interface ArenaQuestionView {
  id: string;
  status: string;
  universe?: string | null;
  question_text?: string | null;
  options?: unknown;
  correct_option_id?: string | null;
  explanation?: string | null;
  difficulty_label?: string | null;
  author_id?: string | null;
  source?: string | null;
  pool_role?: string | null;
  reserve_kind?: string | null;
  live_target?: 'live_campus' | 'live_finale' | null;
  played_at?: string | null;
  created_at?: string | null;
}

export interface ArenaBankQuestionsPage {
  items: ArenaQuestionView[];
  questions?: ArenaQuestionView[];
  page: number;
  limit: number;
  total: number;
  purpose?: string;
  purpose_label?: string;
}

export interface ArenaRankingRow {
  userId: string;
  pseudonym: string;
  campusName?: string;
  score: number;
  correctTimeMs: number;
  rank?: number;
}

export interface ArenaRanking {
  period_id?: string;
  campus?: string | null;
  publishable?: boolean;
  reason?: string;
  qualified?: ArenaRankingRow[];
  tied_at_cut?: ArenaRankingRow[];
  eliminated?: ArenaRankingRow[];
  finalists?: Array<{
    pseudonym: string;
    campus: string;
    score: number;
    correct_time_ms: number;
    rank: number;
  }>;
}

export type ArenaGrandFinalistMode = 'campus' | 'wildcard';

export interface ArenaGrandFinalistRow {
  user_id: string;
  pseudonym: string;
  campus_id: string;
  campus: string;
  score: number;
  correct_time_ms: number;
  eligible: boolean;
  control_reason: string | null;
  rank?: number;
  mode?: ArenaGrandFinalistMode;
}

/** QZ-123 — sélection hybride des 20 Grand Finalists. */
export interface ArenaGrandFinalists {
  edition_key: string;
  period_id: string | null;
  period_ends_on: string | null;
  rule: string;
  per_campus: number;
  wild_cards: number;
  roster_count: number;
  publishable: boolean;
  reason: string;
  published: boolean;
  published_at: string | null;
  finalists: ArenaGrandFinalistRow[];
  tied: ArenaGrandFinalistRow[];
  short_campuses: Array<{ id: string; code: string; name: string }>;
  control: ArenaGrandFinalistRow[];
}

/** QZ-137 — Campus Cup (formule 70/30 validée + co-champions). */
export interface ArenaCampusCupStanding {
  campus_id: string;
  campus_name: string;
  rank: number;
  sum_cw: number;
  correct_time_ms: number;
  progress: number;
  display_2dp: string;
  key_3800: number;
  digital_100?: number;
  live_100?: number;
  cup_100?: number;
  stage_counts?: [number, number, number, number, number];
}

export interface ArenaCampusCupRepresentative {
  user_id: string;
  pseudonym: string;
  campus_id: string;
  campus: string;
  cw_status: 'SCORED' | 'MISSING';
  cw_points: number | null;
  correct_time_ms: number | null;
  best_stage: string | null;
  stage_points: number | null;
}

export interface ArenaCampusCupRepresentatives {
  campus_id: string;
  campus_name: string;
  players: ArenaCampusCupRepresentative[];
}

export interface ArenaCampusCupAward {
  public_ranking_allowed: boolean;
  public_amount_allowed: boolean;
  target_value_by_campus_fcfa: Record<string, number> | null;
  action: 'WAIT_FOR_REVIEW' | 'WAIT_FOR_AWARD_CONFIRMATION' | 'EQUAL_VALUE' | 'ARRANGE_EQUIVALENT_LOTS_WITH_PARTNER';
}

export interface ArenaCampusCup {
  edition_key: string;
  period_id: string | null;
  formula_version: string;
  formula_label: string;
  state: 'CALCULATED' | 'SUSPENDED' | 'INVALID_INPUT';
  reason: string | null;
  publishable: boolean;
  published: boolean;
  published_at: string | null;
  top: string[];
  co_champions: string[];
  individual_champion: string | null;
  award: ArenaCampusCupAward | null;
  standings: ArenaCampusCupStanding[];
  representatives: ArenaCampusCupRepresentatives[];
}

/** QZ-276 — plan / session mort subite digitale. */
export interface ArenaSuddenDeathPlan {
  period_id: string;
  engine?: string;
  plan: {
    needed: boolean;
    reason: string;
    places: number;
    contenders: Array<{ user_id: string; pseudonym: string; campus: string; score: number; correct_time_ms: number }>;
    already_qualified: Array<{ user_id: string; pseudonym: string; campus: string; score: number; correct_time_ms: number }>;
  };
  reserve?: {
    available: number;
    minimum: number;
    ready: boolean;
    exhausted: boolean;
    reason: string;
  };
  session?: {
    id: string;
    status: string;
    places: number;
    contender_ids: string[];
    qualified_ids: string[];
    rounds?: Array<{ round_index: number; question_id?: string | null; result?: unknown }>;
  } | null;
}

export interface ArenaMissionDraw {
  id: string;
  status?: string;
  universe?: string;
  weekday?: string;
  message?: string;
  referee?: { pseudonym: string; user_id: string } | null;
  questions?: Array<{
    position: number;
    question_text?: string;
    difficulty_band?: string;
    options?: unknown;
    correct_option_id?: string;
  }>;
}

export interface ArenaResilience {
  ok?: boolean;
  level?: string;
  purpose?: string;
  tips?: string[];
  alerts?: Array<{ code: string; detail: string }>;
  signals?: {
    answers_saved?: number;
    replays?: number;
    persist_failures?: number;
    resumes?: number;
    slow_answers?: number;
    last_attempt_id?: string | null;
  };
}

/** Journal durable QZ-286 / vue contrôle QZ-287. */
export interface ArenaCompetitionEvent {
  id: string;
  subject: string;
  kind: string;
  edition_id?: string | null;
  period_id?: string | null;
  campus_id?: string | null;
  user_id?: string | null;
  actor_id?: string | null;
  attempt_id?: string | null;
  match_code?: string | null;
  session_id?: string | null;
  round?: string | null;
  question_position?: number | null;
  payload?: Record<string, unknown>;
  created_at?: string | null;
}

export interface ArenaCompetitionEventsPage {
  purpose?: string;
  count: number;
  events: ArenaCompetitionEvent[];
}

export interface ArenaProductDashboard {
  sp03: {
    week_mode: string;
    finals_mode: string;
    no_weekday_refereeing: boolean;
    week_blurb?: string;
    test_window?: string;
    calendar_note: string;
  };
  clock: { date: string; weekday: string; timezone: string };
  phase: string;
  period: { id: string; label: string; campus: string | null; starts_on: string; ends_on: string } | null;
  next_period: { id: string; label: string; starts_on: string; ends_on: string } | null;
  registrations: {
    total: number;
    accepted: number;
    pending: number;
    goal?: number;
    progress_pct?: number;
    by_campus?: Array<{
      id: string;
      name: string;
      acronym: string;
      is_active: boolean;
      counters: ArenaCampusCounters;
    }>;
  };
  activity: { quiz_plays: number; themes: Array<{ universe: string; plays: number }> };
  finalists: { published_at: string; count: number } | null;
  anti_cheat: { level: string; flags: Array<{ code: string; detail: string }>; prevention: string[] };
  publish: { ranking_ready: boolean; social_copy: string };
  arena_live: { share: string; spectator_endpoint: string; host_commands: string };
}

export function campusRoleLabel(role: string): string {
  if (role === 'backup') return 'Secours';
  if (role === 'priority') return 'Prioritaire';
  return role;
}

export function campusLifecycleLabel(status?: string | null): string {
  if (status === 'to_confirm') return 'À confirmer';
  if (status === 'confirmed') return 'Confirmé';
  if (status === 'substitute') return 'Remplaçant';
  return status || 'Statut';
}

export function universeLabel(code?: string | null): string {
  return ARENA_UNIVERSES.find((item) => item.code === code)?.label ?? (code || 'Univers');
}

export function questionStatusLabel(status?: string | null): string {
  if (status === 'draft') return 'Brouillon';
  if (status === 'in_review') return 'En relecture';
  if (status === 'validated') return 'Validée';
  if (status === 'retired') return 'Retirée';
  return status || 'Statut inconnu';
}

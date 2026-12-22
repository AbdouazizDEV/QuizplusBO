import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ArenaBankQuestionsPage,
  ArenaCampusBoard,
  ArenaCampusCup,
  ArenaCompetitionEventsPage,
  ArenaCoverage,
  ArenaEdition,
  ArenaEditionSettings,
  ArenaGrandFinalists,
  ArenaMissionDraw,
  ArenaProductDashboard,
  ArenaQuestionView,
  ArenaRanking,
  ArenaResilience,
  ArenaSuddenDeathPlan,
} from '@domain/entities/arena';
import { apiClient } from '@infrastructure/http/api-client';
import { Endpoints } from '@infrastructure/http/endpoints';
import { useArenaEditionKey } from '@presentation/pages/arena/arena-selection';

export const arenaKeys = {
  all: ['arena'] as const,
  edition: ['arena', 'edition'] as const,
  coverage: ['arena', 'coverage'] as const,
  audit: ['arena', 'audit'] as const,
  playable: ['arena', 'playable'] as const,
  questions: (filters: Record<string, string | number | undefined>) => ['arena', 'questions', filters] as const,
  missions: ['arena', 'missions'] as const,
  missionDraw: (periodId: string, universe: string, weekday: string) =>
    ['arena', 'mission-draw', periodId, universe, weekday] as const,
  ranking: (periodId: string) => ['arena', 'ranking', periodId] as const,
  suddenDeath: (periodId: string) => ['arena', 'sudden-death', periodId] as const,
  grandFinalists: ['arena', 'grand-finalists'] as const,
  campusCup: ['arena', 'campus-cup'] as const,
  resilience: ['arena', 'resilience'] as const,
  competitionEvents: (filters: Record<string, string | number | undefined>) =>
    ['arena', 'competition-events', filters] as const,
  product: ['arena', 'product'] as const,
  registrations: (filters: Record<string, string | number | undefined>) => ['arena', 'registrations', filters] as const,
  campuses: ['arena', 'campuses'] as const,
  settings: ['arena', 'settings'] as const,
};

function useRefreshArena() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: arenaKeys.all });
}

export function useArenaEdition() {
  const editionKey = useArenaEditionKey();
  return useQuery({
    queryKey: [...arenaKeys.edition, editionKey],
    queryFn: () => apiClient.get<ArenaEdition>(Endpoints.arena.edition, editionKey ? { edition_key: editionKey } : undefined),
  });
}

export function useArenaCampuses() {
  const editionKey = useArenaEditionKey();
  return useQuery({
    queryKey: [...arenaKeys.campuses, editionKey],
    queryFn: () => apiClient.get<ArenaCampusBoard>(Endpoints.arena.campuses, editionKey ? { edition_key: editionKey } : undefined),
  });
}

export function useArenaEditionSettings() {
  const editionKey = useArenaEditionKey();
  return useQuery({
    queryKey: [...arenaKeys.settings, editionKey],
    queryFn: () => apiClient.get<ArenaEditionSettings>(Endpoints.arena.settings, editionKey ? { edition_key: editionKey } : undefined),
  });
}

export function useArenaCoverage() {
  return useQuery({
    queryKey: arenaKeys.coverage,
    queryFn: () => apiClient.get<ArenaCoverage>(Endpoints.arena.bankCoverage),
    retry: false,
  });
}

export function useArenaAudit() {
  return useQuery({
    queryKey: arenaKeys.audit,
    queryFn: () => apiClient.get<{ items?: Array<{ field: string; decision: string; note: string }> }>(Endpoints.arena.bankAudit),
  });
}

export function useArenaQuestions(filters: {
  page?: number;
  limit?: number;
  status?: string;
  universe?: string;
  pool?: string;
  search?: string;
  edition_key?: string;
} = {}) {
  const query = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 12,
    status: filters.status || undefined,
    universe: filters.universe || undefined,
    pool: filters.pool || undefined,
    search: filters.search || undefined,
    edition_key: filters.edition_key || undefined,
  };
  return useQuery({
    queryKey: arenaKeys.questions(query),
    queryFn: () => apiClient.get<ArenaBankQuestionsPage>(Endpoints.arena.bankQuestions, query),
    placeholderData: (previous) => previous,
  });
}

export function useArenaPlayable() {
  return useQuery({
    queryKey: arenaKeys.playable,
    queryFn: () => apiClient.get<{ questions?: ArenaQuestionView[] }>(Endpoints.arena.bankPlayable),
  });
}

export function useArenaMissions() {
  return useQuery({
    queryKey: arenaKeys.missions,
    queryFn: () => apiClient.get<Record<string, unknown>>(Endpoints.arena.missions),
  });
}

export function useArenaMissionDraw(periodId: string, universe: string, weekday: string) {
  return useQuery({
    queryKey: arenaKeys.missionDraw(periodId, universe, weekday),
    queryFn: () =>
      apiClient.get<ArenaMissionDraw>(
        `${Endpoints.arena.missionsDraw}?period_id=${encodeURIComponent(periodId)}&universe=${encodeURIComponent(universe)}&weekday=${encodeURIComponent(weekday)}`,
      ),
    enabled: Boolean(periodId && universe && weekday),
  });
}

export function useArenaRanking(periodId: string) {
  return useQuery({
    queryKey: arenaKeys.ranking(periodId),
    queryFn: () => apiClient.get<ArenaRanking>(Endpoints.arena.ranking(periodId)),
    enabled: Boolean(periodId),
  });
}

export function useArenaGrandFinalists() {
  const editionKey = useArenaEditionKey();
  return useQuery({
    queryKey: [...arenaKeys.grandFinalists, editionKey],
    queryFn: () =>
      apiClient.get<ArenaGrandFinalists>(Endpoints.arena.grandFinalists, editionKey ? { edition_key: editionKey } : undefined),
  });
}

export function useArenaCampusCup() {
  const editionKey = useArenaEditionKey();
  return useQuery({
    queryKey: [...arenaKeys.campusCup, editionKey],
    queryFn: () =>
      apiClient.get<ArenaCampusCup>(Endpoints.arena.campusCup, editionKey ? { edition_key: editionKey } : undefined),
  });
}

export function useArenaSuddenDeath(periodId: string) {
  return useQuery({
    queryKey: arenaKeys.suddenDeath(periodId),
    queryFn: () => apiClient.get<ArenaSuddenDeathPlan>(Endpoints.arena.suddenDeath(periodId)),
    enabled: Boolean(periodId),
  });
}

export function useArenaRegistrations(filters: {
  page?: number;
  limit?: number;
  document_status?: string;
  identity?: string;
  search?: string;
  campus_id?: string;
} = {}) {
  const editionKey = useArenaEditionKey();
  const query = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 20,
    document_status: filters.document_status || undefined,
    identity: filters.identity || undefined,
    search: filters.search || undefined,
    campus_id: filters.campus_id || undefined,
    edition_key: editionKey || undefined,
  };
  return useQuery({
    queryKey: arenaKeys.registrations(query),
    queryFn: () =>
      apiClient.get<{
        registrations: Array<{
          id: string;
          pseudonym: string;
          campus: string;
          document_status: string;
          document_reference: string | null;
          document_note: string | null;
          identity_verified: boolean;
        }>;
        items?: Array<{
          id: string;
          pseudonym: string;
          campus: string;
          document_status: string;
          document_reference: string | null;
          document_note: string | null;
          identity_verified: boolean;
        }>;
        page: number;
        limit: number;
        total: number;
        summary?: { pending: number; accepted: number; rejected: number; total: number };
      }>(Endpoints.arena.registrations, query),
    placeholderData: (previous) => previous,
  });
}

export function useArenaResilience() {
  return useQuery({
    queryKey: arenaKeys.resilience,
    queryFn: () => apiClient.get<ArenaResilience>(Endpoints.arena.resilience),
  });
}

export function useArenaCompetitionEvents(filters: Record<string, string | number | undefined>) {
  return useQuery({
    queryKey: arenaKeys.competitionEvents(filters),
    queryFn: () => apiClient.get<ArenaCompetitionEventsPage>(Endpoints.arena.competitionEvents, filters),
    placeholderData: (previous) => previous,
  });
}

export function useArenaProductDashboard() {
  return useQuery({
    queryKey: arenaKeys.product,
    queryFn: () => apiClient.get<ArenaProductDashboard>(Endpoints.arena.productDashboard),
  });
}

export function useArenaAction<TVariables, TResult = unknown>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) {
  const refresh = useRefreshArena();
  return useMutation({
    mutationFn,
    onSuccess: () => refresh(),
  });
}

export function generateArenaDrafts(input: {
  author_id: string;
  universe: string;
  difficulty: string;
  count: number;
}) {
  return apiClient.post<{ questions?: ArenaQuestionView[] }>(Endpoints.arena.bankGenerate, input);
}

export function drawArenaMission(input: { period_id: string; universe: string; weekday: string }) {
  return apiClient.post<ArenaMissionDraw>(Endpoints.arena.missionsDraw, input);
}

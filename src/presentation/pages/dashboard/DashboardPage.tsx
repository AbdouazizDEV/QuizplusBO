import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FolderTree,
  Layers,
  ListTodo,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useArenaCoverage } from '@application/arena/use-arena';
import { useCategoriesQuery } from '@application/categories/use-categories';
import { useChallengesQuery } from '@application/challenges/use-challenges';
import { useCompetitionsQuery } from '@application/competitions/use-competitions';
import { useLevelsQuery } from '@application/levels/use-levels';
import { useProfilesQuery } from '@application/profiles/use-profiles';
import { useQuizzesQuery } from '@application/quizzes/use-quizzes';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { COMPETITION_STATUS_LABELS } from '@shared/lib/competition-status';
import { CHALLENGE_STATUS_LABELS } from '@shared/lib/challenge-status';
import type { CompetitionStatus } from '@domain/entities/competition';
import type { ChallengeStatus } from '@domain/entities/challenge';
import { formatNumber } from '@shared/lib/format';
import { useReducedMotion } from '@shared/lib/use-reduced-motion';

const TILES = [
  { key: 'quiz', label: 'Quiz', to: '/quizzes', icon: ListTodo, tone: 'bg-[#FFF6E8] dark:bg-[#3a2a18]' },
  { key: 'profiles', label: 'Profils', to: '/profiles', icon: Users, tone: 'bg-[#FFEDE6] dark:bg-[#3a221c]' },
  { key: 'duels', label: 'Duels', to: '/challenges', icon: Swords, tone: 'bg-[#E7F6EF] dark:bg-[#163028]' },
  { key: 'tournois', label: 'Tournois', to: '/competitions', icon: Trophy, tone: 'bg-[#F3EEF8] dark:bg-[#2a2236]' },
  { key: 'niveaux', label: 'Niveaux', to: '/levels', icon: Layers, tone: 'bg-[#EAF4FF] dark:bg-[#1b2838]' },
  { key: 'categories', label: 'Catégories', to: '/categories', icon: FolderTree, tone: 'bg-[#FFF1D6] dark:bg-[#3a3018]' },
] as const;

export default function DashboardPage() {
  const reduced = useReducedMotion();
  const quizzes = useQuizzesQuery({ page: 1, limit: 100 });
  const challenges = useChallengesQuery({ page: 1, limit: 100 });
  const competitions = useCompetitionsQuery({ page: 1, limit: 100 });
  const profiles = useProfilesQuery({ page: 1, limit: 1 });
  const levels = useLevelsQuery();
  const categories = useCategoriesQuery();
  const coverage = useArenaCoverage();

  const quizItems = quizzes.data?.items ?? [];
  const categoryName = new Map((categories.data ?? []).map((category) => [category.id, category.name]));
  const byCategory = countBy(quizItems.map((quiz) => (quiz.category_id ? categoryName.get(quiz.category_id) ?? 'Sans catégorie' : 'Sans catégorie')));
  const byDifficulty = countBy(quizItems.map((quiz) => quiz.difficulty_level || 'Sans niveau'));
  const statusSeries = mergeStatus(
    countBy((challenges.data?.items ?? []).map((item) => challengeLabel(item.status))),
    countBy((competitions.data?.items ?? []).map((item) => competitionLabel(item.status))),
  );
  const arenaSeries = (coverage.data?.universes ?? []).map((universe) => ({
    name: shortUniverse(universe.label),
    reserve: universe.reserve,
  }));
  const recent = quizItems.slice(0, 6);
  const maxQuestions = Math.max(1, ...recent.map((quiz) => quiz.total_questions ?? 0));
  const values: Record<(typeof TILES)[number]['key'], string> = {
    quiz: formatNumber(quizzes.data?.total),
    profiles: formatNumber(profiles.data?.total),
    duels: formatNumber(challenges.data?.total),
    tournois: formatNumber(competitions.data?.total),
    niveaux: formatNumber(levels.data?.length),
    categories: formatNumber(categories.data?.length),
  };
  const loading: Record<(typeof TILES)[number]['key'], boolean> = {
    quiz: quizzes.isLoading,
    profiles: profiles.isLoading,
    duels: challenges.isLoading,
    tournois: competitions.isLoading,
    niveaux: levels.isLoading,
    categories: categories.isLoading,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Console admin"
        title={<span>Tableau de bord <span className="quizz-gradient-text">Quizz+</span></span>}
        description="Volumes réels du catalogue, des duels, des tournois et de la banque Arena."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {TILES.map((tile) => (
          <Link key={tile.key} to={tile.to} className={`rounded-[18px] p-5 shadow-soft transition duration-200 hover:-translate-y-0.5 ${tile.tone}`}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-[#1A1A2E] dark:text-foreground">{tile.label}</p>
              <tile.icon className="h-5 w-5 text-[#E8431A]" />
            </div>
            {loading[tile.key] ? <Skeleton className="mt-3 h-8 w-20" /> : <p className="mt-2 text-3xl font-black text-[#1A1A2E] dark:text-foreground">{values[tile.key]}</p>}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Quiz par catégorie" empty={byCategory.length === 0} loading={quizzes.isLoading}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byCategory}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="total" name="Quiz" fill="#E8431A" radius={[8, 8, 0, 0]} isAnimationActive={!reduced} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Quiz par difficulté" empty={byDifficulty.length === 0} loading={quizzes.isLoading}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byDifficulty}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="total" name="Quiz" fill="#F5A623" radius={[8, 8, 0, 0]} isAnimationActive={!reduced} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Statuts des duels et des tournois" empty={statusSeries.length === 0} loading={challenges.isLoading || competitions.isLoading}>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={statusSeries}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Area type="monotone" dataKey="duels" name="Duels" stroke="#E8431A" fill="#E8431A" fillOpacity={0.25} isAnimationActive={!reduced} />
              <Area type="monotone" dataKey="tournois" name="Tournois" stroke="#7DCEA0" fill="#7DCEA0" fillOpacity={0.35} isAnimationActive={!reduced} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard
          title="Réserve Arena par univers"
          description={coverage.data ? `${formatNumber(coverage.data.validated)} questions validées au total. La ventilation par univers porte sur la réserve.` : 'Couverture Arena indisponible.'}
          empty={!coverage.isError && arenaSeries.length === 0}
          loading={coverage.isLoading}
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={arenaSeries}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="reserve" name="Réserve" fill="#BB8FCE" radius={[8, 8, 0, 0]} isAnimationActive={!reduced} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <Card>
        <CardHeader
          title="Quiz récents"
          description="La barre compare le nombre de questions au quiz le plus fourni de cette liste."
          actions={<Link to="/quizzes" className="text-xs font-bold uppercase tracking-widest text-brand-600">Tout voir</Link>}
        />
        <CardBody className="space-y-4">
          {recent.length === 0 ? <p className="text-sm text-muted">Aucun quiz pour le moment.</p> : null}
          {recent.map((quiz) => {
            const questions = quiz.total_questions ?? 0;
            const width = Math.round((questions / maxQuestions) * 100);
            return (
              <Link key={quiz.id} to={`/quizzes/${quiz.id}`} className="block">
                <div className="mb-1 flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-bold">{quiz.title}</p>
                  <p className="text-xs text-muted">{formatNumber(questions)} questions</p>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surfaceMuted">
                  <div className="h-full rounded-full bg-[#E8431A] transition-all duration-700" style={{ width: `${width}%` }} />
                </div>
              </Link>
            );
          })}
        </CardBody>
      </Card>
    </div>
  );
}

function ChartCard({
  title,
  description,
  empty,
  loading,
  children,
}: {
  title: string;
  description?: string;
  empty: boolean;
  loading: boolean;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody>
        {loading ? <Skeleton className="h-[260px] w-full" /> : empty ? <p className="py-16 text-center text-sm text-muted">Pas encore de données pour ce graphique.</p> : children}
      </CardBody>
    </Card>
  );
}

function countBy(values: string[]): Array<{ name: string; total: number }> {
  const map = new Map<string, number>();
  for (const value of values) map.set(value, (map.get(value) ?? 0) + 1);
  return [...map.entries()].map(([name, total]) => ({ name, total }));
}

function mergeStatus(duels: Array<{ name: string; total: number }>, tournois: Array<{ name: string; total: number }>) {
  const names = [...new Set([...duels.map((item) => item.name), ...tournois.map((item) => item.name)])];
  return names.map((name) => ({
    name,
    duels: duels.find((item) => item.name === name)?.total ?? 0,
    tournois: tournois.find((item) => item.name === name)?.total ?? 0,
  }));
}

function challengeLabel(status: string): string {
  return CHALLENGE_STATUS_LABELS[status as ChallengeStatus] ?? status;
}

function competitionLabel(status: string): string {
  return COMPETITION_STATUS_LABELS[status as CompetitionStatus] ?? status;
}

function shortUniverse(label: string): string {
  return label.split(',')[0] ?? label;
}

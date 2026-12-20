import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { PrivateRoute } from './PrivateRoute';
import { PageLoader } from '../components/feedback/PageLoader';

const LoginPage = lazy(() => import('../pages/login/LoginPage'));
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage'));
const LevelsPage = lazy(() => import('../pages/levels/LevelsPage'));
const CategoriesPage = lazy(() => import('../pages/categories/CategoriesPage'));
const SubcategoriesPage = lazy(() => import('../pages/subcategories/SubcategoriesPage'));
const QuizzesPage = lazy(() => import('../pages/quizzes/QuizzesPage'));
const QuizDetailPage = lazy(() => import('../pages/quizzes/QuizDetailPage'));
const ChallengesPage = lazy(() => import('../pages/challenges/ChallengesPage'));
const CompetitionsPage = lazy(() => import('../pages/competitions/CompetitionsPage'));
const WeeklyChallengesPage = lazy(() => import('../pages/weekly-challenges/WeeklyChallengesPage'));
const WeeklyChallengeDetailPage = lazy(() => import('../pages/weekly-challenges/WeeklyChallengeDetailPage'));
const ArenaEditionPage = lazy(() => import('../pages/arena/ArenaEditionPage'));
const ArenaCampusesPage = lazy(() => import('../pages/arena/ArenaCampusesPage'));
const ArenaContentPage = lazy(() => import('../pages/arena/ArenaContentPage'));
const ArenaProductPage = lazy(() => import('../pages/arena/ArenaProductPage'));
const ArenaRolesPage = lazy(() => import('../pages/arena/ArenaRolesPage'));
const ArenaRegistrationsPage = lazy(() => import('../pages/arena/ArenaRegistrationsPage'));
const ArenaBankPage = lazy(() => import('../pages/arena/ArenaBankPage'));
const ArenaMissionsPage = lazy(() => import('../pages/arena/ArenaMissionsPage'));
const ArenaRankingPage = lazy(() => import('../pages/arena/ArenaRankingPage'));
const ArenaResiliencePage = lazy(() => import('../pages/arena/ArenaResiliencePage'));
const ProfilesPage = lazy(() => import('../pages/profiles/ProfilesPage'));
const ProfileDetailPage = lazy(() => import('../pages/profiles/ProfileDetailPage'));
const NotificationsPage = lazy(() => import('../pages/notifications/NotificationsPage'));
const MediaPage = lazy(() => import('../pages/media/MediaPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <Suspense fallback={<PageLoader />}>
        <LoginPage />
      </Suspense>
    ),
  },
  {
    element: (
      <PrivateRoute>
        <AppShell />
      </PrivateRoute>
    ),
    children: [
      { path: '/', element: <Suspense fallback={<PageLoader />}><DashboardPage /></Suspense> },
      { path: '/levels', element: <Suspense fallback={<PageLoader />}><LevelsPage /></Suspense> },
      { path: '/categories', element: <Suspense fallback={<PageLoader />}><CategoriesPage /></Suspense> },
      { path: '/subcategories', element: <Suspense fallback={<PageLoader />}><SubcategoriesPage /></Suspense> },
      { path: '/quizzes', element: <Suspense fallback={<PageLoader />}><QuizzesPage /></Suspense> },
      { path: '/quizzes/:quizId', element: <Suspense fallback={<PageLoader />}><QuizDetailPage /></Suspense> },
      { path: '/challenges', element: <Suspense fallback={<PageLoader />}><ChallengesPage /></Suspense> },
      { path: '/weekly-challenges', element: <Suspense fallback={<PageLoader />}><WeeklyChallengesPage /></Suspense> },
      { path: '/weekly-challenges/:id', element: <Suspense fallback={<PageLoader />}><WeeklyChallengeDetailPage /></Suspense> },
      { path: '/competitions', element: <Suspense fallback={<PageLoader />}><CompetitionsPage /></Suspense> },
      { path: '/arena', element: <Suspense fallback={<PageLoader />}><ArenaEditionPage /></Suspense> },
      { path: '/arena/campuses', element: <Suspense fallback={<PageLoader />}><ArenaCampusesPage /></Suspense> },
      { path: '/arena/content', element: <Suspense fallback={<PageLoader />}><ArenaContentPage /></Suspense> },
      { path: '/arena/product', element: <Suspense fallback={<PageLoader />}><ArenaProductPage /></Suspense> },
      { path: '/arena/roles', element: <Suspense fallback={<PageLoader />}><ArenaRolesPage /></Suspense> },
      { path: '/arena/registrations', element: <Suspense fallback={<PageLoader />}><ArenaRegistrationsPage /></Suspense> },
      { path: '/arena/bank', element: <Suspense fallback={<PageLoader />}><ArenaBankPage /></Suspense> },
      { path: '/arena/missions', element: <Suspense fallback={<PageLoader />}><ArenaMissionsPage /></Suspense> },
      { path: '/arena/ranking', element: <Suspense fallback={<PageLoader />}><ArenaRankingPage /></Suspense> },
      { path: '/arena/resilience', element: <Suspense fallback={<PageLoader />}><ArenaResiliencePage /></Suspense> },
      { path: '/profiles', element: <Suspense fallback={<PageLoader />}><ProfilesPage /></Suspense> },
      { path: '/profiles/:profileId', element: <Suspense fallback={<PageLoader />}><ProfileDetailPage /></Suspense> },
      { path: '/notifications', element: <Suspense fallback={<PageLoader />}><NotificationsPage /></Suspense> },
      { path: '/media', element: <Suspense fallback={<PageLoader />}><MediaPage /></Suspense> },
      { path: '*', element: <Suspense fallback={<PageLoader />}><NotFoundPage /></Suspense> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}

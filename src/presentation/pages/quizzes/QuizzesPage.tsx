import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, Eye, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCreateQuiz,
  useDeleteQuiz,
  useGenerateQuizQuestions,
  useQuizzesQuery,
  useUpdateQuiz,
} from '@application/quizzes/use-quizzes';
import { useCategoriesQuery } from '@application/categories/use-categories';
import { useSubcategoriesQuery } from '@application/subcategories/use-subcategories';
import { useLevelsQuery } from '@application/levels/use-levels';
import type { Category } from '@domain/entities/category';
import type { Quiz, QuizListQuery } from '@domain/entities/quiz';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { DataTable, type Column } from '@presentation/components/data/DataTable';
import { Pagination } from '@presentation/components/data/Pagination';
import { Button } from '@presentation/components/ui/Button';
import { Input } from '@presentation/components/ui/Input';
import { Select } from '@presentation/components/ui/Select';
import { Badge } from '@presentation/components/ui/Badge';
import { ConfirmDialog } from '@presentation/components/feedback/ConfirmDialog';
import { QuizFormModal } from './QuizFormModal';
import { useDebouncedValue } from '@shared/lib/use-debounced-value';
import { toastApiError } from '@shared/lib/api-error-toast';
import { truncate } from '@shared/lib/format';
import { getQuizThumbnailUrl, hasCustomQuizThumbnail } from '@shared/lib/quiz-thumbnail';

export default function QuizzesPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [level, setLevel] = useState('');

  const debouncedSearch = useDebouncedValue(search, 300);
  const filters: QuizListQuery = useMemo(
    () => ({
      page,
      limit: 20,
      search: debouncedSearch || undefined,
      category_id: categoryId || undefined,
      subcategory_id: subcategoryId || undefined,
      difficulty_level: level || undefined,
    }),
    [page, debouncedSearch, categoryId, subcategoryId, level],
  );

  const list = useQuizzesQuery(filters);
  const cats = useCategoriesQuery();
  const subs = useSubcategoriesQuery(categoryId || undefined);
  const allSubs = useSubcategoriesQuery();
  const lvls = useLevelsQuery();

  const createM = useCreateQuiz();
  const updateM = useUpdateQuiz();
  const deleteM = useDeleteQuiz();
  const generateM = useGenerateQuizQuestions();

  const [editing, setEditing] = useState<Quiz | null>(null);
  const [openForm, setOpenForm] = useState(false);
  const [toDelete, setToDelete] = useState<Quiz | null>(null);

  const categoryById = useMemo(() => {
    const map = new Map<string, Category>();
    (cats.data ?? []).forEach((c) => map.set(c.id, c));
    return map;
  }, [cats.data]);

  const onCreate = () => {
    setEditing(null);
    setOpenForm(true);
  };
  const onEdit = (q: Quiz) => {
    setEditing(q);
    setOpenForm(true);
  };

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setSubcategoryId('');
    setLevel('');
    setPage(1);
  };

  const columns: Column<Quiz>[] = [
    {
      key: 'cover',
      header: 'Image',
      width: '96px',
      cell: (q) => {
        const category = q.category_id ? categoryById.get(q.category_id) : null;
        const src = getQuizThumbnailUrl(q.thumbnail_url, category);
        const custom = hasCustomQuizThumbnail(q.thumbnail_url);
        return (
          <button
            type="button"
            className="group relative block overflow-hidden rounded-xl ring-1 ring-inset ring-border shadow-soft transition hover:ring-brand/40"
            aria-label={`Voir l’image de ${q.title}`}
            title={
              custom
                ? 'Image du quiz — cliquer pour modifier'
                : 'Image catégorie (défaut joueur) — cliquer pour modifier'
            }
            onClick={() => onEdit(q)}
          >
            <img src={src} alt="" className="h-14 w-20 object-cover transition group-hover:scale-[1.03]" />
            {!custom ? (
              <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1 py-0.5 text-center text-[10px] font-semibold text-white">
                Défaut
              </span>
            ) : null}
          </button>
        );
      },
    },
    {
      key: 'title',
      header: 'Quiz',
      cell: (q) => (
        <Link
          to={`/quizzes/${q.id}`}
          className="group flex items-center gap-3 hover:text-brand-600"
        >
          <span className="min-w-0">
            <span className="block truncate font-bold">{q.title}</span>
            <span className="block text-2xs text-muted">{truncate(q.description, 80)}</span>
          </span>
        </Link>
      ),
    },
    {
      key: 'category',
      header: 'Catégorie',
      cell: (q) => (
        <Badge tone="brand">
          {q.category_id ? (categoryById.get(q.category_id)?.name ?? 'Non renseigné') : 'Non renseigné'}
        </Badge>
      ),
      width: '180px',
    },
    {
      key: 'difficulty',
      header: 'Difficulté',
      cell: (q) => <Badge tone="accent">{q.difficulty_level ?? 'Non renseigné'}</Badge>,
      width: '120px',
    },
    {
      key: 'questions',
      header: 'Questions',
      align: 'right',
      cell: (q) => <span className="tabular-nums">{q.total_questions ?? 'Non renseigné'}</span>,
      width: '120px',
    },
    {
      key: 'published',
      header: 'Statut',
      cell: (q) =>
        q.is_published ? <Badge tone="success">Publié</Badge> : <Badge>Brouillon</Badge>,
      width: '120px',
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      width: '180px',
      cell: (q) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link to={`/quizzes/${q.id}`}>
            <Button variant="ghost" size="icon" aria-label="Voir">
              <Eye className="h-4 w-4" />
            </Button>
          </Link>
          <Button variant="ghost" size="icon" aria-label="Modifier" onClick={() => onEdit(q)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Supprimer"
            className="text-danger hover:bg-danger/10"
            onClick={() => setToDelete(q)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const hasFilters = !!(search || categoryId || subcategoryId || level);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Contenus"
        title="Quiz"
        description="Catalogue mobile : crée un quiz, puis génère les questions avec OpenAI, importe un fichier, ou saisis à la main."
        actions={
          <Button variant="gradient" className="w-full sm:w-auto" leftIcon={<Plus className="h-4 w-4" />} onClick={onCreate}>
            Nouveau quiz
          </Button>
        }
      />

      <div className="rounded-2xl border border-border bg-surface p-3 shadow-soft">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            leftIcon={<Search className="h-4 w-4" />}
            placeholder="Rechercher un quiz…"
          />
          <Select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setSubcategoryId('');
              setPage(1);
            }}
            options={[
              { value: '', label: 'Toutes les catégories' },
              ...(cats.data ?? []).map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Select
            value={subcategoryId}
            onChange={(e) => {
              setSubcategoryId(e.target.value);
              setPage(1);
            }}
            disabled={!categoryId}
            options={[
              { value: '', label: categoryId ? 'Toutes les sous-catégories' : 'Filtrer par catégorie d’abord' },
              ...(subs.data ?? []).map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <Select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Toutes difficultés' },
              ...(lvls.data ?? [])
                .slice()
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((l) => ({ value: l.code, label: `${l.code} • ${l.label}` })),
            ]}
          />
        </div>
        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={resetFilters}
            >
              Réinitialiser
            </Button>
          </div>
        )}
      </div>

      <DataTable<Quiz>
        columns={columns}
        data={list.data?.items}
        rowKey={(q) => q.id}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        emptyTitle={hasFilters ? 'Aucun résultat' : 'Aucun quiz'}
        emptyDescription={
          hasFilters
            ? 'Essayez d’ajuster vos filtres ou votre recherche.'
            : 'Crée ton premier quiz, puis génère les questions avec OpenAI depuis la fiche détail.'
        }
        emptyAction={
          hasFilters ? null : (
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={onCreate}>
              Créer un quiz
            </Button>
          )
        }
        mobileCard={(q) => {
          const category = q.category_id ? categoryById.get(q.category_id) : null;
          const src = getQuizThumbnailUrl(q.thumbnail_url, category);
          const custom = hasCustomQuizThumbnail(q.thumbnail_url);
          return (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <button
                type="button"
                className="relative shrink-0 overflow-hidden rounded-xl ring-1 ring-inset ring-border"
                aria-label={`Modifier l’image de ${q.title}`}
                onClick={() => onEdit(q)}
              >
                <img src={src} alt="" className="h-14 w-20 object-cover" />
                {!custom ? (
                  <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1 py-0.5 text-center text-[10px] font-semibold text-white">
                    Défaut
                  </span>
                ) : null}
              </button>
              <Link to={`/quizzes/${q.id}`} className="min-w-0 flex-1">
                <span className="block font-bold text-foreground">{q.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{truncate(q.description, 90)}</span>
              </Link>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="brand">
                {q.category_id ? (categoryById.get(q.category_id)?.name ?? 'Catégorie') : 'Sans catégorie'}
              </Badge>
              <Badge tone="accent">{q.difficulty_level ?? '—'}</Badge>
              <Badge>{q.total_questions ?? 0} q.</Badge>
              {q.is_published ? <Badge tone="success">Publié</Badge> : <Badge>Brouillon</Badge>}
            </div>
            <div className="flex items-center justify-end gap-1.5 border-t border-border pt-2">
              <Link to={`/quizzes/${q.id}`}>
                <Button variant="ghost" size="icon" aria-label="Voir">
                  <Eye className="h-4 w-4" />
                </Button>
              </Link>
              <Button variant="ghost" size="icon" aria-label="Modifier" onClick={() => onEdit(q)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Supprimer"
                className="text-danger hover:bg-danger/10"
                onClick={() => setToDelete(q)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          );
        }}
      />

      <Pagination
        page={list.data?.page ?? page}
        limit={list.data?.limit ?? 20}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />

      <QuizFormModal
        open={openForm}
        initial={editing}
        categories={cats.data ?? []}
        subcategories={allSubs.data ?? []}
        levels={lvls.data ?? []}
        onClose={() => setOpenForm(false)}
        submitting={createM.isPending || updateM.isPending || generateM.isPending}
        onSubmit={async (values, options) => {
          try {
            if (editing) {
              await updateM.mutateAsync({ id: editing.id, input: values });
              toast.success('Quiz mis à jour');
              setOpenForm(false);
              return;
            }

            const created = await createM.mutateAsync(values);
            const shouldGenerate = Boolean(options?.generateQuestions);
            const count = options?.generateCount ?? 5;

            if (shouldGenerate) {
              try {
                const res = await generateM.mutateAsync({
                  quizId: created.id,
                  input: { count },
                });
                toast.success('Quiz créé et questions générées', {
                  description: `${res.generated_questions} question(s) ajoutée(s) via OpenAI.`,
                });
              } catch (genErr) {
                toastApiError(genErr);
                toast.message('Quiz créé', {
                  description: 'La génération a échoué — tu peux réessayer depuis la fiche.',
                });
                setOpenForm(false);
                navigate(`/quizzes/${created.id}`);
                return;
              }
            } else {
              toast.success('Quiz créé', {
                description: 'Tu peux encore générer des questions depuis la fiche quiz.',
              });
            }

            setOpenForm(false);
            navigate(`/quizzes/${created.id}`);
          } catch (err) {
            toastApiError(err);
          }
        }}
      />

      <ConfirmDialog
        open={!!toDelete}
        title={`Supprimer "${toDelete?.title ?? ''}" ?`}
        description="Toutes les questions associées au quiz seront également supprimées."
        confirmLabel="Supprimer"
        destructive
        loading={deleteM.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await deleteM.mutateAsync(toDelete.id);
            toast.success('Quiz supprimé');
            setToDelete(null);
          } catch (err) {
            toastApiError(err);
          }
        }}
      />
    </div>
  );
}

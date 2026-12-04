import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Plus,
  Upload,
  CheckCircle2,
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useDeleteQuiz,
  useGenerateQuizQuestions,
  useImportIntoQuiz,
  useQuizzesQuery,
  useUpdateQuiz,
} from '@application/quizzes/use-quizzes';
import {
  useCreateQuestion,
  useDeleteQuestion,
  useQuestionsQuery,
  useUpdateQuestion,
} from '@application/questions/use-questions';
import { useCategoriesQuery } from '@application/categories/use-categories';
import { useSubcategoriesQuery } from '@application/subcategories/use-subcategories';
import { useLevelsQuery } from '@application/levels/use-levels';
import type { Question } from '@domain/entities/question';
import type { Quiz } from '@domain/entities/quiz';
import { PageHeader } from '@presentation/components/data/PageHeader';
import { Card, CardBody, CardHeader } from '@presentation/components/ui/Card';
import { Button } from '@presentation/components/ui/Button';
import { Badge } from '@presentation/components/ui/Badge';
import { Skeleton } from '@presentation/components/ui/Skeleton';
import { ConfirmDialog } from '@presentation/components/feedback/ConfirmDialog';
import { EmptyState } from '@presentation/components/feedback/EmptyState';
import { ErrorState } from '@presentation/components/feedback/ErrorState';
import { QuizFormModal } from './QuizFormModal';
import { QuestionFormModal } from './QuestionFormModal';
import { GenerateQuestionsModal } from './GenerateQuestionsModal';
import { toastApiError } from '@shared/lib/api-error-toast';
import { validateQuizImportFile } from '@shared/lib/quiz-import-file';
import { getQuizThumbnailUrl, hasCustomQuizThumbnail } from '@shared/lib/quiz-thumbnail';

export default function QuizDetailPage() {
  const { quizId = '' } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);

  const cats = useCategoriesQuery();
  const subs = useSubcategoriesQuery();
  const lvls = useLevelsQuery();
  const allQuiz = useQuizzesQuery({ page: 1, limit: 200 });
  const quiz = allQuiz.data?.items.find((q) => q.id === quizId);

  const updateQuiz = useUpdateQuiz();
  const deleteQuiz = useDeleteQuiz();
  const importInto = useImportIntoQuiz();
  const generateQ = useGenerateQuizQuestions();

  const questions = useQuestionsQuery(quizId);
  const createQ = useCreateQuestion();
  const updateQ = useUpdateQuestion(quizId);
  const deleteQ = useDeleteQuestion(quizId);

  const [openEdit, setOpenEdit] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [openGenerate, setOpenGenerate] = useState(false);

  const [openQ, setOpenQ] = useState(false);
  const [editingQ, setEditingQ] = useState<Question | null>(null);
  const [delQ, setDelQ] = useState<Question | null>(null);

  useEffect(() => {
    if (searchParams.get('generate') === '1') {
      setOpenGenerate(true);
      const next = new URLSearchParams(searchParams);
      next.delete('generate');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const remainingSlots = useMemo(() => {
    if (!quiz?.difficulty_level) return null;
    const level = (lvls.data ?? []).find((row) => row.code === quiz.difficulty_level);
    if (!level?.max_questions_per_quiz) return null;
    const current = questions.data?.length ?? quiz.total_questions ?? 0;
    return Math.max(0, level.max_questions_per_quiz - current);
  }, [quiz, lvls.data, questions.data]);

  const onCreateQ = () => {
    setEditingQ(null);
    setOpenQ(true);
  };
  const onEditQ = (q: Question) => {
    setEditingQ(q);
    setOpenQ(true);
  };

  const onTogglePublish = async (q: Quiz) => {
    try {
      await updateQuiz.mutateAsync({ id: q.id, input: { is_published: !q.is_published } });
      toast.success(q.is_published ? 'Quiz dépublié' : 'Quiz publié');
    } catch (err) {
      toastApiError(err);
    }
  };

  const handleImportFile = async (file: File) => {
    if (!quiz) return;

    const categoryName = cats.data?.find((c) => c.id === quiz.category_id)?.name ?? '';
    const subcategoryName = subs.data?.find((s) => s.id === quiz.subcategory_id)?.name ?? '';

    const validation = await validateQuizImportFile(file, {
      difficultyLevel: quiz.difficulty_level,
      categoryName,
      subcategoryName,
    });
    if (!validation.ok) {
      toast.error('Import refusé', { description: validation.message });
      return;
    }

    try {
      const res = await importInto.mutateAsync({ quizId: quiz.id, file });
      toast.success('Import réussi', {
        description: `${res.imported_questions} question(s) ajoutée(s).`,
      });
    } catch (err) {
      toastApiError(err);
    }
  };

  if (allQuiz.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate('/quizzes')}>
          Retour
        </Button>
        <ErrorState error={new Error('Quiz introuvable')} />
      </div>
    );
  }

  const questionCount = questions.data?.length ?? quiz.total_questions ?? 0;
  const quizCategory = cats.data?.find((c) => c.id === quiz.category_id) ?? null;
  const thumbSrc = getQuizThumbnailUrl(quiz.thumbnail_url, quizCategory);
  const customThumb = hasCustomQuizThumbnail(quiz.thumbnail_url);

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        breadcrumb={
          <Link to="/quizzes" className="hover:text-foreground">
            ← Tous les quiz
          </Link>
        }
        title={quiz.title}
        description={quiz.description ?? 'Détail du quiz et gestion des questions.'}
        actions={
          <>
            <Button
              variant="secondary"
              className="flex-1 sm:flex-none"
              leftIcon={quiz.is_published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              onClick={() => onTogglePublish(quiz)}
              loading={updateQuiz.isPending}
            >
              {quiz.is_published ? 'Dépublier' : 'Publier'}
            </Button>
            <Button
              variant="secondary"
              className="flex-1 sm:flex-none"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => setOpenEdit(true)}
            >
              Modifier
            </Button>
            <Button
              variant="secondary"
              className="flex-1 sm:flex-none text-danger hover:bg-danger/10"
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => setConfirmDel(true)}
            >
              Supprimer
            </Button>
          </>
        }
      />

      <Card>
        <CardBody className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <button
            type="button"
            className="group relative mx-auto w-full max-w-[220px] overflow-hidden rounded-2xl ring-1 ring-inset ring-border shadow-soft transition hover:ring-brand/40 sm:mx-0 sm:w-44"
            aria-label="Modifier l’image du quiz"
            title={customThumb ? 'Image du quiz — cliquer pour modifier' : 'Image catégorie — cliquer pour modifier'}
            onClick={() => setOpenEdit(true)}
          >
            <img src={thumbSrc} alt="" className="aspect-[4/3] w-full object-cover transition group-hover:scale-[1.02]" />
            <span className="absolute inset-x-0 bottom-0 bg-black/55 px-2 py-1 text-center text-[11px] font-semibold text-white">
              {customThumb ? 'Modifier l’image' : 'Défaut catégorie · modifier'}
            </span>
          </button>
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            <Stat label="Difficulté" value={<Badge tone="brand">{quiz.difficulty_level ?? 'Non renseigné'}</Badge>} />
            <Stat label="Questions" value={<span className="text-xl font-black">{questionCount}</span>} />
            <Stat
              label="Catégorie"
              value={
                <Badge tone="accent">
                  {quizCategory?.name ?? 'Non renseigné'}
                </Badge>
              }
            />
            <Stat
              label="Sous-catégorie"
              value={
                <Badge tone="info">
                  {subs.data?.find((s) => s.id === quiz.subcategory_id)?.name ?? 'Non renseigné'}
                </Badge>
              }
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Questions"
          description="Ajoute via OpenAI, import fichier, ou saisie manuelle. Relis toujours avant publication."
          actions={
            <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
              <Button
                variant="gradient"
                className="flex-1 sm:flex-none"
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => setOpenGenerate(true)}
                disabled={remainingSlots === 0}
              >
                Générer IA
              </Button>
              <Button
                variant="secondary"
                className="flex-1 sm:flex-none"
                leftIcon={<Upload className="h-4 w-4" />}
                onClick={() => fileRef.current?.click()}
                loading={importInto.isPending}
              >
                Importer
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportFile(f);
                  e.currentTarget.value = '';
                }}
              />
              <Button
                variant="primary"
                className="flex-1 sm:flex-none"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={onCreateQ}
              >
                Manuelle
              </Button>
            </div>
          }
        />
        <CardBody className="space-y-3">
          {questions.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : questions.error ? (
            <ErrorState error={questions.error} onRetry={() => questions.refetch()} />
          ) : questionCount === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="Aucune question"
              description="Génère automatiquement avec OpenAI, ou ajoute la première question manuellement."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="gradient" leftIcon={<Sparkles className="h-4 w-4" />} onClick={() => setOpenGenerate(true)}>
                    Générer avec l’IA
                  </Button>
                  <Button variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={onCreateQ}>
                    Créer manuellement
                  </Button>
                </div>
              }
            />
          ) : (
            questions.data!.map((q, idx) => (
              <article
                key={q.id}
                className="rounded-2xl border border-border bg-surface p-3 sm:p-4 transition-shadow hover:shadow-soft"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-3">
                    <span className="quizz-gradient inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white text-xs font-black">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground">{q.question_text}</p>
                      <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                        {q.options.map((opt) => {
                          const isCorrect = opt.id === q.correct_option_id;
                          return (
                            <li
                              key={opt.id}
                              className={
                                isCorrect
                                  ? 'flex items-center gap-2 rounded-lg bg-success/10 px-2.5 py-1.5 text-xs font-semibold text-success ring-1 ring-inset ring-success/20'
                                  : 'flex items-center gap-2 rounded-lg bg-surfaceMuted px-2.5 py-1.5 text-xs font-semibold text-foreground ring-1 ring-inset ring-border'
                              }
                            >
                              <span className="font-black">{opt.id}</span>
                              <span className="truncate">{opt.label}</span>
                              {isCorrect && <CheckCircle2 className="ml-auto h-3.5 w-3.5 shrink-0" />}
                            </li>
                          );
                        })}
                      </ul>
                      {q.explanation && (
                        <p className="mt-2 text-xs text-muted">
                          <span className="font-bold">Explication : </span>
                          {q.explanation}
                        </p>
                      )}
                      {(q.tags?.length ?? 0) > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {q.tags!.map((t) => (
                            <Badge key={t} size="sm">
                              #{t}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label="Modifier" onClick={() => onEditQ(q)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-danger hover:bg-danger/10"
                      onClick={() => setDelQ(q)}
                      aria-label="Supprimer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </article>
            ))
          )}
        </CardBody>
      </Card>

      <QuizFormModal
        open={openEdit}
        initial={quiz}
        categories={cats.data ?? []}
        subcategories={subs.data ?? []}
        levels={lvls.data ?? []}
        onClose={() => setOpenEdit(false)}
        submitting={updateQuiz.isPending}
        onSubmit={async (values) => {
          try {
            await updateQuiz.mutateAsync({ id: quiz.id, input: values });
            toast.success('Quiz mis à jour');
            setOpenEdit(false);
          } catch (err) {
            toastApiError(err);
          }
        }}
      />

      <GenerateQuestionsModal
        open={openGenerate}
        quizTitle={quiz.title}
        defaultCount={Math.min(5, remainingSlots ?? 5)}
        maxCount={remainingSlots}
        submitting={generateQ.isPending}
        onClose={() => setOpenGenerate(false)}
        onConfirm={async (count) => {
          try {
            const res = await generateQ.mutateAsync({ quizId: quiz.id, input: { count } });
            toast.success('Questions générées', {
              description: `${res.generated_questions} question(s) ajoutée(s) via OpenAI.`,
            });
            setOpenGenerate(false);
          } catch (err) {
            toastApiError(err);
          }
        }}
      />

      <QuestionFormModal
        open={openQ}
        quizId={quiz.id}
        initial={editingQ}
        onClose={() => setOpenQ(false)}
        submitting={createQ.isPending || updateQ.isPending}
        onSubmit={async (input) => {
          try {
            if (editingQ) {
              const { quiz_id: _qid, ...rest } = input;
              await updateQ.mutateAsync({ id: editingQ.id, input: rest });
              toast.success('Question mise à jour');
            } else {
              await createQ.mutateAsync(input);
              toast.success('Question créée');
            }
            setOpenQ(false);
          } catch (err) {
            toastApiError(err);
          }
        }}
      />

      <ConfirmDialog
        open={!!delQ}
        title="Supprimer cette question ?"
        description="Cette opération est irréversible."
        destructive
        loading={deleteQ.isPending}
        onCancel={() => setDelQ(null)}
        onConfirm={async () => {
          if (!delQ) return;
          try {
            await deleteQ.mutateAsync(delQ.id);
            toast.success('Question supprimée');
            setDelQ(null);
          } catch (err) {
            toastApiError(err);
          }
        }}
      />

      <ConfirmDialog
        open={confirmDel}
        title={`Supprimer "${quiz.title}" ?`}
        description="Toutes les questions associées seront supprimées."
        destructive
        loading={deleteQuiz.isPending}
        onCancel={() => setConfirmDel(false)}
        onConfirm={async () => {
          try {
            await deleteQuiz.mutateAsync(quiz.id);
            toast.success('Quiz supprimé');
            navigate('/quizzes');
          } catch (err) {
            toastApiError(err);
          }
        }}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-2xs font-bold uppercase tracking-widest text-muted">{label}</p>
      <div className="mt-1.5">{value}</div>
    </div>
  );
}

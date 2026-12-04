import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ImageUp, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { CreateQuizInput, Quiz } from '@domain/entities/quiz';
import type { Category } from '@domain/entities/category';
import type { Subcategory } from '@domain/entities/subcategory';
import type { DifficultyLevel } from '@domain/entities/level';
import { useUploadImage } from '@application/media/use-media';
import { Modal } from '@presentation/components/ui/Modal';
import { Input } from '@presentation/components/ui/Input';
import { Textarea } from '@presentation/components/ui/Textarea';
import { Select } from '@presentation/components/ui/Select';
import { Switch } from '@presentation/components/ui/Switch';
import { Button } from '@presentation/components/ui/Button';
import { cn } from '@shared/lib/cn';
import { toastApiError } from '@shared/lib/api-error-toast';
import { getQuizThumbnailUrl } from '@shared/lib/quiz-thumbnail';

export type QuizFormSubmitOptions = {
  /** Uniquement à la création : enchaîne OpenAI dans le même flux. */
  generateQuestions?: boolean;
  generateCount?: number;
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const schema = z.object({
  title: z.string().trim().min(1, 'Le titre est requis').max(160),
  description: z.string().trim().max(500).optional().nullable(),
  category_id: z.string().min(1, 'Sélectionnez une catégorie'),
  subcategory_id: z.string().min(1, 'Sélectionnez une sous-catégorie'),
  difficulty_level: z.string().min(1, 'Sélectionnez une difficulté'),
  theme: z.string().trim().max(80).optional().nullable(),
  points_per_question: z.coerce.number().int().min(0).max(1000).optional(),
  completion_bonus: z.coerce.number().int().min(0).max(10000).optional(),
  is_published: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  initial: Quiz | null;
  categories: Category[];
  subcategories: Subcategory[];
  levels: DifficultyLevel[];
  onClose: () => void;
  onSubmit: (input: CreateQuizInput, options?: QuizFormSubmitOptions) => Promise<void> | void;
  submitting?: boolean;
}

export function QuizFormModal({
  open,
  initial,
  categories,
  subcategories,
  levels,
  onClose,
  onSubmit,
  submitting,
}: Props) {
  const uploadImage = useUploadImage();
  const fileRef = useRef<HTMLInputElement>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [keptThumbnailUrl, setKeptThumbnailUrl] = useState<string | null>(null);
  const [blobPreview, setBlobPreview] = useState<string | null>(null);
  const [generateWithAi, setGenerateWithAi] = useState(true);
  const [generateCount, setGenerateCount] = useState(5);
  const isCreate = !initial;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      description: '',
      category_id: '',
      subcategory_id: '',
      difficulty_level: '',
      theme: '',
      points_per_question: 1,
      completion_bonus: 0,
      is_published: true,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: initial?.title ?? '',
        description: initial?.description ?? '',
        category_id: initial?.category_id ?? '',
        subcategory_id: initial?.subcategory_id ?? '',
        difficulty_level: initial?.difficulty_level ?? '',
        theme: initial?.theme ?? '',
        points_per_question: initial?.points_per_question ?? 1,
        completion_bonus: initial?.completion_bonus ?? 0,
        is_published: initial?.is_published ?? true,
      });
      setThumbnailFile(null);
      setKeptThumbnailUrl(initial?.thumbnail_url ?? null);
      setGenerateWithAi(!initial);
      setGenerateCount(5);
    }
  }, [open, initial, reset]);

  useEffect(() => {
    if (!thumbnailFile) {
      setBlobPreview(null);
      return;
    }
    const url = URL.createObjectURL(thumbnailFile);
    setBlobPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [thumbnailFile]);

  const categoryId = watch('category_id');
  const isPublished = watch('is_published');
  const isBusy = submitting || uploadImage.isPending;

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId],
  );

  const showingDefaultFallback = !blobPreview && !keptThumbnailUrl;
  const previewUrl =
    blobPreview
    ?? keptThumbnailUrl
    ?? (open ? getQuizThumbnailUrl(null, selectedCategory) : null);

  const filteredSubcats = useMemo(
    () => subcategories.filter((s) => !categoryId || s.category_id === categoryId),
    [subcategories, categoryId],
  );

  const onPickFile = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez choisir une image (PNG, JPG, WEBP…).');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image trop volumineuse (5 Mo max).');
      return;
    }
    setThumbnailFile(file);
  };

  const clearThumbnail = () => {
    setThumbnailFile(null);
    setKeptThumbnailUrl(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={initial ? 'Modifier le quiz' : 'Nouveau quiz'}
      description={
        initial
          ? 'Modifie les infos de base. Les questions se gèrent sur la fiche.'
          : 'Renseigne le quiz et, si tu veux, génère les questions OpenAI dans la même étape.'
      }
      footer={
        <>
          <Button variant="secondary" className="w-full sm:w-auto" onClick={onClose} disabled={isBusy}>
            Annuler
          </Button>
          <Button
            variant={isCreate && generateWithAi ? 'gradient' : 'primary'}
            className="w-full sm:w-auto"
            leftIcon={isCreate && generateWithAi ? <Sparkles className="h-4 w-4" /> : undefined}
            loading={isBusy}
            onClick={handleSubmit(async (values) => {
              try {
                let thumbnailUrl = keptThumbnailUrl;
                if (thumbnailFile) {
                  const res = await uploadImage.mutateAsync({
                    file: thumbnailFile,
                    ownerId: `quiz-${values.title.trim().slice(0, 40) || 'cover'}`,
                  });
                  thumbnailUrl = res.secure_url;
                }

                await onSubmit(
                  {
                    title: values.title,
                    description: values.description || null,
                    category_id: values.category_id,
                    subcategory_id: values.subcategory_id,
                    difficulty_level: values.difficulty_level,
                    theme: values.theme || null,
                    thumbnail_url: thumbnailUrl,
                    points_per_question: values.points_per_question ?? 1,
                    completion_bonus: values.completion_bonus ?? 0,
                    is_published: values.is_published,
                  },
                  isCreate
                    ? {
                        generateQuestions: generateWithAi,
                        generateCount: Math.min(20, Math.max(1, generateCount)),
                      }
                    : undefined,
                );
              } catch (err) {
                toastApiError(err);
              }
            })}
          >
            {initial
              ? 'Enregistrer'
              : generateWithAi
                ? `Créer et générer ${generateCount} question${generateCount > 1 ? 's' : ''}`
                : 'Créer le quiz'}
          </Button>
        </>
      }
    >
      <form className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="sm:col-span-2">
          <Input
            {...register('title')}
            label="Titre"
            placeholder="Ex. Culture générale du Sénégal"
            error={errors.title?.message}
          />
        </div>
        <div className="sm:col-span-2">
          <Textarea
            {...register('description')}
            label="Description"
            rows={2}
            error={errors.description?.message}
          />
        </div>

        <Select
          {...register('category_id')}
          label="Catégorie"
          placeholder="Sélectionner…"
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          error={errors.category_id?.message}
          onChange={(e) => {
            setValue('category_id', e.target.value, { shouldValidate: true });
            setValue('subcategory_id', '', { shouldValidate: true });
          }}
        />
        <Select
          {...register('subcategory_id')}
          label="Sous-catégorie"
          placeholder={categoryId ? 'Sélectionner…' : 'Choisissez d’abord une catégorie'}
          options={filteredSubcats.map((s) => ({ value: s.id, label: s.name }))}
          error={errors.subcategory_id?.message}
          disabled={!categoryId}
        />

        <Select
          {...register('difficulty_level')}
          label="Difficulté"
          placeholder="Sélectionner…"
          options={levels
            .slice()
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((l) => ({ value: l.code, label: `${l.code} • ${l.label}` }))}
          error={errors.difficulty_level?.message}
        />
        <Input {...register('theme')} label="Thème" placeholder="géographie, histoire…" error={errors.theme?.message ?? undefined} />

        <div className="sm:col-span-2">
          <p className="mb-1.5 text-sm font-semibold text-foreground">Image de couverture</p>
          <div className="flex items-stretch gap-3 rounded-xl border border-border bg-surfaceMuted/40 p-3">
            <div
              className={cn(
                'relative flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-surface',
                previewUrl && 'border-solid',
              )}
            >
              {previewUrl ? (
                <img src={previewUrl} alt="Aperçu du quiz" className="h-full w-full object-cover" />
              ) : (
                <ImageUp className="h-6 w-6 text-muted" />
              )}
              {showingDefaultFallback && previewUrl ? (
                <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-0.5 text-center text-[10px] font-semibold text-white">
                  Image actuelle (catégorie)
                </span>
              ) : null}
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onPickFile(f);
                  e.currentTarget.value = '';
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                  Choisir une image
                </Button>
                {keptThumbnailUrl || thumbnailFile ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={clearThumbnail}
                  >
                    Retirer
                  </Button>
                ) : null}
              </div>
              <p className="text-2xs text-muted">
                PNG, JPG, WEBP · 5 Mo max. L’aperçu montre l’image vue côté joueur (quiz ou catégorie).
              </p>
            </div>
          </div>
        </div>

        <Input
          {...register('points_per_question', { valueAsNumber: true })}
          type="number"
          min={0}
          label="Points / question"
          error={errors.points_per_question?.message}
        />
        <Input
          {...register('completion_bonus', { valueAsNumber: true })}
          type="number"
          min={0}
          label="Bonus complétion"
          error={errors.completion_bonus?.message}
        />

        <div className="sm:col-span-2 rounded-xl border border-border bg-surfaceMuted/50 p-3">
          <Switch
            checked={isPublished}
            onCheckedChange={(v) => setValue('is_published', v)}
            label="Publié"
            description="Visible et jouable côté mobile."
          />
        </div>

        {isCreate ? (
          <div className="sm:col-span-2 space-y-3 rounded-xl border border-brand-500/25 bg-gradient-to-br from-[#F3EEF8] to-white p-3 dark:from-[#2a2236] dark:to-surface">
            <Switch
              checked={generateWithAi}
              onCheckedChange={setGenerateWithAi}
              label="Générer les questions avec OpenAI"
              description="Crée le quiz puis ajoute des questions à partir du titre, de la catégorie et du thème."
            />
            {generateWithAi ? (
              <div className="space-y-2 border-t border-border/60 pt-3">
                <Input
                  label="Nombre de questions"
                  type="number"
                  min={1}
                  max={20}
                  value={generateCount}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (!Number.isFinite(next)) return;
                    setGenerateCount(Math.min(20, Math.max(1, Math.floor(next))));
                  }}
                  hint="Entre 1 et 20 questions par génération."
                />
                <p className="rounded-[14px] bg-surfaceMuted/80 px-3 py-2 text-xs text-muted">
                  Relis les questions générées avant de compter sur elles : l’IA peut se tromper.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ImageUp, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Category, CreateCategoryInput } from '@domain/entities/category';
import { useUploadImage } from '@application/media/use-media';
import { Modal } from '@presentation/components/ui/Modal';
import { Input } from '@presentation/components/ui/Input';
import { Button } from '@presentation/components/ui/Button';
import { slugify } from '@shared/lib/format';
import { cn } from '@shared/lib/cn';
import { toastApiError } from '@shared/lib/api-error-toast';
import { getCategoryCoverUrl } from '@shared/lib/category-cover';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const schema = z.object({
  name: z.string().trim().min(1, 'Le nom est requis'),
  slug: z
    .string()
    .trim()
    .min(1, 'Le slug est requis')
    .regex(/^[a-z0-9-]+$/, 'Lettres minuscules, chiffres et tirets uniquement'),
  icon: z.string().trim().max(40).optional().nullable(),
  color: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Format hexadécimal (#FFAA22)')
    .optional()
    .or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  initial: Category | null;
  onClose: () => void;
  onSubmit: (input: CreateCategoryInput) => Promise<void> | void;
  submitting?: boolean;
}

export function CategoryFormModal({ open, initial, onClose, onSubmit, submitting }: Props) {
  const uploadImage = useUploadImage();
  const fileRef = useRef<HTMLInputElement>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [keptCoverUrl, setKeptCoverUrl] = useState<string | null>(null);
  const [blobPreview, setBlobPreview] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, dirtyFields },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', slug: '', icon: '', color: '' },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: initial?.name ?? '',
        slug: initial?.slug ?? '',
        icon: initial?.icon ?? '',
        color: initial?.color ?? '',
      });
      setCoverFile(null);
      setKeptCoverUrl(initial?.cover_url ?? null);
    }
  }, [open, initial, reset]);

  useEffect(() => {
    if (!coverFile) {
      setBlobPreview(null);
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setBlobPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const name = watch('name');
  useEffect(() => {
    if (!initial && !dirtyFields.slug) {
      setValue('slug', slugify(name || ''));
    }
  }, [name, initial, dirtyFields.slug, setValue]);

  const slug = watch('slug');
  const previewUrl =
    blobPreview
    ?? keptCoverUrl
    ?? (initial ? getCategoryCoverUrl(initial.slug || slug || '', initial.cover_url) : null);
  const showingDefaultFallback = !blobPreview && !keptCoverUrl && Boolean(previewUrl);
  const isBusy = submitting || uploadImage.isPending;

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
    setCoverFile(file);
  };

  const clearCover = () => {
    setCoverFile(null);
    setKeptCoverUrl(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Annuler
          </Button>
          <Button
            variant="primary"
            loading={isBusy}
            onClick={handleSubmit(async (values) => {
              try {
                let coverUrl = keptCoverUrl;
                if (coverFile) {
                  const res = await uploadImage.mutateAsync({
                    file: coverFile,
                    ownerId: `category-${values.slug.trim() || 'cover'}`,
                  });
                  coverUrl = res.secure_url;
                }
                await onSubmit({
                  name: values.name,
                  slug: values.slug,
                  icon: values.icon || null,
                  color: values.color ? values.color : null,
                  cover_url: coverUrl,
                });
              } catch (err) {
                toastApiError(err);
                throw err;
              }
            })}
          >
            {initial ? 'Enregistrer' : 'Créer'}
          </Button>
        </>
      }
    >
      <form className="grid gap-4 sm:grid-cols-2">
        <Input {...register('name')} label="Nom" placeholder="Sciences" error={errors.name?.message} />
        <Input {...register('slug')} label="Slug" placeholder="sciences" error={errors.slug?.message} />
        <Input
          {...register('icon')}
          label="Icône (clé)"
          placeholder="atom, book…"
          hint="Clé d'icône utilisée par l'app mobile"
          error={errors.icon?.message ?? undefined}
        />
        <Input
          {...register('color')}
          label="Couleur"
          placeholder="#3366FF"
          hint="Format hexadécimal"
          error={errors.color?.message ?? undefined}
        />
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
                <img src={previewUrl} alt="Aperçu de la catégorie" className="h-full w-full object-cover" />
              ) : (
                <ImageUp className="h-6 w-6 text-muted" />
              )}
              {showingDefaultFallback ? (
                <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-0.5 text-center text-[10px] font-semibold text-white">
                  Image actuelle (défaut)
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
                {keptCoverUrl || coverFile ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={clearCover}
                  >
                    Retirer
                  </Button>
                ) : null}
              </div>
              <p className="text-2xs text-muted">
                PNG, JPG, WEBP · 5 Mo max. L’aperçu ci-contre montre l’image vue côté joueur avant modification.
              </p>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}

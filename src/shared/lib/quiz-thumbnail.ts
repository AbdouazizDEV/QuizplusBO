import { getCategoryCoverUrl } from './category-cover';

/**
 * Même logique que le web : thumbnail_url du quiz en priorité,
 * sinon couverture de la catégorie (cover_url BO ou Unsplash par slug).
 */
export function getQuizThumbnailUrl(
  thumbnailUrl?: string | null,
  category?: { slug?: string | null; cover_url?: string | null } | null,
): string {
  const custom = thumbnailUrl?.trim();
  if (custom) return custom;
  return getCategoryCoverUrl(category?.slug ?? '', category?.cover_url);
}

export function hasCustomQuizThumbnail(thumbnailUrl?: string | null): boolean {
  return Boolean(thumbnailUrl?.trim());
}

/**
 * PLACEHOLDER cross-links from the recommendation lists to related articles elsewhere on the Uni Enrol
 * site. Replace `href` (and optionally `imageUrl`) with the real article; until `href` is set the card
 * renders as a non-clickable preview.
 */
export interface RelatedArticle {
  title: string;
  blurb: string;
  /** Article URL; null while the article does not exist yet. */
  href: string | null;
  /** Thumbnail; null falls back to a neutral illustrated block. */
  imageUrl: string | null;
}

export const TOP_AI_ARTICLE: RelatedArticle = {
  title: 'Studying Artificial Intelligence in Malaysia: What to Know Before You Choose',
  blurb: 'What an AI degree covers, the careers it leads to, and how to compare programmes beyond the rankings.',
  href: null,
  imageUrl: null,
};

export const QS_RANKING_ARTICLE: RelatedArticle = {
  title: 'How Malaysian Universities Rank in the QS World University Rankings',
  blurb: 'What the QS ranking measures, where Malaysian universities stand, and why a rank is only one part of the decision.',
  href: null,
  imageUrl: null,
};

import { TOP_FIELD_LISTS } from '../../data/topLists';
import { UNI_SHOWCASES } from '../../data/uniShowcases';
import { TRANSFER_CATEGORIES } from '../../graph/transferPathways';
import type { TransferCategoryKey } from '../../graph/transferPathways';

/** Every screen the recommendations menu can open. */
export type ScreenKey =
  | 'fos-browse'
  | `top:${string}`
  | `field:${string}`
  | `uni:${string}`
  | `programme:${string}`
  | 'browse'
  | 'browse:field'
  | 'browse:uni'
  | 'template'
  | TransferCategoryKey
  | `showcase:${string}`
  | 'qs:MY'
  | 'qs:UK'
  | 'qs:AU'
  | 'qs-subject';

/** Where a search asks the Recommended Pathways box to open: a field (its routes), a university (to pick a field there), or both (that field's routes into that university). */
export interface RecommendTarget {
  fieldId?: string;
  uniId?: string;
  /** A course short of a degree (A-Level, ACCA, a Diploma): its colleges. */
  programmeId?: string;
  /** Pick and Choose: browse by field or by university. */
  browse?: boolean;
  /** Build, Start with Template: a pathway put together as a formula. */
  template?: boolean;
  /** The stage on the canvas this adds after (Find and Pick from a later "Add next stage"); left out at the starting point. */
  fromTreeNodeId?: string;
}

/** The screen a search target opens: `field:<id>`, `uni:<institution id>`, or `field:<id>@<institution id>`. */
export function screenForTarget(t: RecommendTarget): ScreenKey | null {
  if (t.browse) return 'browse';
  if (t.template) return 'template';
  if (t.programmeId) return `programme:${t.programmeId}`;
  if (t.fieldId && t.uniId) return `field:${t.fieldId}@${t.uniId}`;
  if (t.fieldId) return `field:${t.fieldId}`;
  if (t.uniId) return `uni:${t.uniId}`;
  return null;
}

export type CategoryKey = 'fos' | 'guaranteed' | 'foreign-award' | 'precedent' | 'showcase' | 'ranking';

export interface MenuOption {
  screen: ScreenKey;
  title: string;
  hint: string;
  /** Emoji icon; a showcase option shows its university's logo instead. */
  icon?: string;
  /** University whose emblem (or wordmark) stands in for the icon. */
  logo?: { name: string; wordmarkUrl?: string };
  sponsored?: boolean;
}

export interface MenuCategory {
  key: CategoryKey;
  title: string;
  hint: string;
  icon: string;
  options: MenuOption[];
}

const transfer = (key: TransferCategoryKey) => TRANSFER_CATEGORIES.find((c) => c.key === key)!;

/**
 * The recommendations menu: these six categories, each opening its own list of
 * options. A category with a single option (the three transfer ones) opens that screen straight away.
 */
export const RECOMMEND_CATEGORIES: MenuCategory[] = [
  {
    key: 'fos',
    title: 'Uni Recommendation by FOS',
    hint: 'Browse by field, or see the top 10 Malaysian universities for AI, data, computing, accounting and engineering.',
    icon: '🎓',
    options: [
      {
        screen: 'fos-browse',
        title: 'Browse by field of study',
        hint: 'Pick a field and where to study, and see every university that teaches it, best-ranked first.',
        icon: '🧭',
      },
      ...TOP_FIELD_LISTS.map((l) => ({ screen: `top:${l.id}` as const, title: `Top 10 for ${l.subject}`, hint: l.hint, icon: l.icon })),
    ],
  },
  ...(['guaranteed', 'foreign-award', 'precedent'] as const).map((key) => {
    const cat = transfer(key);
    return {
      key,
      title: cat.title,
      hint: cat.description,
      icon: cat.icon,
      options: [{ screen: key, title: cat.title, hint: cat.description, icon: cat.icon }],
    };
  }),
  {
    key: 'showcase',
    title: 'University Showcase',
    hint: 'Explore one university in depth: its programmes, fees, intakes, entry requirements and ways in.',
    icon: '🏛️',
    options: UNI_SHOWCASES.map((u) => ({
      screen: `showcase:${u.id}` as const,
      title: u.shortName,
      hint: u.hint,
      logo: { name: u.fullName, wordmarkUrl: u.wordmarkUrl },
      sponsored: u.sponsored,
    })),
  },
  {
    key: 'ranking',
    title: 'University by Ranking',
    hint: 'The top 10 by QS World Ranking in Malaysia, the UK and Australia, or the QS ranking for your subject.',
    icon: '🏆',
    options: [
      { screen: 'qs:MY', title: 'Top 10 in Malaysia (QS World Ranking)', hint: 'The best-ranked Malaysian universities, public and private.', icon: '🇲🇾' },
      { screen: 'qs:UK', title: 'Top 10 in the UK (QS World Ranking)', hint: 'Oxford, Cambridge, Imperial and the rest of the UK top 10.', icon: '🇬🇧' },
      { screen: 'qs:AU', title: 'Top 10 in Australia (QS World Ranking)', hint: 'Melbourne, UNSW, Sydney and the rest of the Australian top 10.', icon: '🇦🇺' },
      {
        screen: 'qs-subject',
        title: 'QS Ranking by Subject',
        hint: 'Real QS 2026 subject rankings: Computer Science, AI, Accounting, Business, E&E Engineering, Medicine and Law.',
        icon: '📚',
      },
    ],
  },
];

export const categoryFor = (screen: ScreenKey): MenuCategory | undefined => RECOMMEND_CATEGORIES.find((c) => c.options.some((o) => o.screen === screen));

import { TOP_AI_ARTICLE } from './relatedArticles';
import type { RelatedArticle } from './relatedArticles';

/** One "Top 10 universities in Malaysia for <field>" list in the Recommendation by Field of Study category. */
export interface TopFieldList {
  /** Menu and screen key. */
  id: string;
  /** App field id (pathway-data/fields.json) whose pathways each university shows. */
  fieldId: string;
  icon: string;
  /** The subject as it reads in the title ("Artificial Intelligence"). */
  subject: string;
  /** One line on the menu card. */
  hint: string;
  /** Editorial shortlist (graph institution ids); without one, every Malaysian university teaching the field is ranked. */
  uniIds?: readonly string[];
  article?: RelatedArticle;
}

/**
 * Editorial shortlist for the AI list (graph institution ids). Order on screen is by QS World rank, unranked last.
 * UNITEN has no QS position on file and its record and fees are placeholders.
 */
export const TOP_AI_UNIVERSITY_IDS: readonly string[] = [
  'inst-monash',
  'inst-um',
  'inst-nottingham',
  'inst-usm',
  'inst-uow',
  'inst-taylors',
  'inst-sunway',
  'inst-apu',
  'inst-mmu',
  'inst-uniten',
];

export const TOP_FIELD_LISTS: TopFieldList[] = [
  {
    id: 'top-ai',
    fieldId: 'ai',
    icon: '🤖',
    subject: 'Artificial Intelligence',
    hint: 'The best-ranked Malaysian universities for AI, with every pathway to finish the degree.',
    uniIds: TOP_AI_UNIVERSITY_IDS,
    article: TOP_AI_ARTICLE,
  },
  {
    id: 'top-datasci',
    // No Business Intelligence field exists in the data; Data Science is its closest programme (agreed with the user).
    fieldId: 'datasci',
    icon: '📊',
    subject: 'Business Intelligence & Data Analytics',
    hint: 'Data science and analytics degrees: turn business data into decisions.',
  },
  {
    id: 'top-compsci',
    fieldId: 'compsci',
    icon: '💻',
    subject: 'Computer Science',
    hint: 'Software, systems and computing degrees at the best-ranked universities.',
  },
  {
    id: 'top-accounting',
    fieldId: 'accounting',
    icon: '🧮',
    subject: 'Accounting',
    hint: 'Professionally accredited accounting degrees, best-ranked first.',
  },
  {
    id: 'top-ee',
    fieldId: 'ee_eng',
    icon: '⚡',
    subject: 'Electrical & Electronic Engineering',
    hint: 'Accredited E&E engineering degrees, best-ranked first.',
  },
];

export const topFieldListById = (id: string): TopFieldList | undefined => TOP_FIELD_LISTS.find((l) => l.id === id);

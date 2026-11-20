import type { RelatedArticle } from './relatedArticles';

/**
 * The universities in the "University Showcase" category of the recommendations menu. Each opens the same
 * screen (ui/recommend/UniShowcaseScreen.tsx): pick a field and study level, see the university's programmes
 * and the ways to get there. Programme names, intros and entry text are SAMPLES generated from the app's mock
 * course catalogue and the university's fee data (see graph/showcaseProgrammes.ts), not the university's own
 * listings. APU is the sponsored one; replace its details with APU's own when supplied.
 */
export interface UniShowcase {
  /** Menu and screen key. */
  id: string;
  /** Graph institution node id. */
  instId: string;
  /** Key used for the placeholder intake months (data/recommendPlaceholders.ts intakeMonthsFor). */
  intakeKey: string;
  /** Short name for the menu card and screen title. */
  shortName: string;
  /** Full name in the screen's hero. */
  fullName: string;
  /** Campus location under the name. */
  tagline: string;
  /** A wide wordmark logo for the menu card and hero; otherwise the square emblem from data/uniLogos.ts is used. */
  wordmarkUrl?: string;
  article?: RelatedArticle;
  sponsored: boolean;
  /** One line on the menu card. */
  hint: string;
}

export const APU_INSTITUTION_ID = 'inst-apu';

export const UNI_SHOWCASES: UniShowcase[] = [
  {
    id: 'apu',
    instId: APU_INSTITUTION_ID,
    intakeKey: 'apu',
    shortName: 'APU University',
    fullName: 'Asia Pacific University of Technology & Innovation',
    tagline: 'Technology Park Malaysia, Bukit Jalil, Kuala Lumpur',
    wordmarkUrl: `${import.meta.env.BASE_URL}apu/apu-logo.png`,
    article: {
      title: 'Learn all about APU University',
      blurb: 'Campus life, popular programmes, scholarships and what makes APU a top choice for technology and business students.',
      href: null,
      imageUrl: `${import.meta.env.BASE_URL}campus/apu-asia-pacific-university.webp`,
    },
    sponsored: true,
    hint: "Explore APU's programmes by field of study, with fees, intakes and entry details.",
  },
  {
    id: 'um',
    instId: 'inst-um',
    intakeKey: 'um',
    shortName: 'Universiti Malaya',
    fullName: 'Universiti Malaya (UM)',
    tagline: 'Kuala Lumpur · Malaysia’s oldest and highest-ranked public university',
    sponsored: false,
    hint: "Malaysia's top public university, QS #56.",
  },
  {
    id: 'taylors',
    instId: 'inst-taylors',
    intakeKey: 'taylors',
    shortName: "Taylor's University",
    fullName: "Taylor's University",
    tagline: 'Lakeside Campus, Subang Jaya, Selangor',
    sponsored: false,
    hint: 'Leading private university with a large lakeside campus.',
  },
  {
    id: 'imu',
    instId: 'inst-imu',
    intakeKey: 'imu',
    shortName: 'IMU University',
    fullName: 'IMU University',
    tagline: 'Bukit Jalil, Kuala Lumpur · Specialist in medicine and health sciences',
    sponsored: false,
    hint: 'Medicine, pharmacy and health sciences specialist.',
  },
  {
    id: 'segi',
    instId: 'inst-segi',
    intakeKey: 'segi',
    shortName: 'SEGi University',
    fullName: 'SEGi University',
    tagline: 'Kota Damansara, Selangor · also Kuching, Sarawak',
    sponsored: false,
    hint: 'Wide range of diplomas and degrees at value fees.',
  },
  {
    id: 'uniten',
    instId: 'inst-uniten',
    intakeKey: 'uniten',
    shortName: 'UNITEN',
    fullName: 'Universiti Tenaga Nasional (UNITEN)',
    tagline: 'Putrajaya Campus, Kajang, Selangor',
    sponsored: false,
    hint: 'Engineering and technology university backed by TNB.',
  },
  {
    id: 'mckl',
    instId: 'inst-mckl',
    intakeKey: 'mckl',
    shortName: 'MCKL',
    fullName: 'Methodist College KL (MCKL)',
    tagline: 'Brickfields, Kuala Lumpur',
    sponsored: false,
    hint: 'Pre-university and diploma programmes in central KL.',
  },
];

export const showcaseById = (id: string): UniShowcase | undefined => UNI_SHOWCASES.find((s) => s.id === id);

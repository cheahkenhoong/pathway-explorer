/**
 * Hand-curated, per-destination lookup from the Recommended Pathways dataset's own university
 * name strings (src/pathway-data/recommended/pathways.json) to this app's REAL institution graph
 * node ids — `inst-{id}` for Malaysia (per src/pathway-data/universities.json's own `id` field),
 * `uk-inst-{slug}`/`au-inst-{slug}` for UK/Australia (per generateUkFieldGraph.ts's/
 * generateAuFieldGraph.ts's own `instId()` slugify convention). A university name absent from a
 * map here has no matching institution in this app's data — graph/recommendedPathways.ts falls
 * back to a plain custom institution name (the dataset's own string) for those, same as a
 * student hand-typing an institution the DIY picker doesn't know either.
 *
 * Built by exact-name matching (case/punctuation-insensitive) between the dataset's ~118 unique
 * university names and this app's 28 (MY) / 44 (UK) / 42 (AU) institutions, plus a handful of
 * hand-fixed near-misses where the two datasets name the same real institution slightly
 * differently (e.g. this app's "APU (Asia Pacific University)" vs the dataset's "Asia Pacific
 * University (APU)"). One-time, static — not a runtime fuzzy-matcher, since the dataset itself is
 * static and any future addition on either side needs a human to add its match anyway.
 */

export const RECOMMENDED_UNIVERSITY_MAP_MY: Record<string, string> = {
  'Asia Pacific University (APU)': 'inst-apu',
  'Curtin University Malaysia': 'inst-curtin',
  'HELP University': 'inst-help',
  'INTI International University': 'inst-inti',
  'International Medical University (IMU)': 'inst-imu',
  'Monash University Malaysia': 'inst-monash',
  'Multimedia University (MMU)': 'inst-mmu',
  'SEGi University': 'inst-segi',
  'Sunway University': 'inst-sunway',
  'Sunway University (Le Cordon Bleu)': 'inst-sunway',
  'Swinburne University Sarawak': 'inst-swinburne',
  "Taylor's University": 'inst-taylors',
  'Tunku Abdul Rahman UMT': 'inst-tarumt',
  'UOW Malaysia KDU': 'inst-uow',
  'Universiti Teknologi PETRONAS': 'inst-utp',
  'University of Nottingham Malaysia': 'inst-nottingham',
  'Xiamen University Malaysia': 'inst-xmum',
};

export const RECOMMENDED_UNIVERSITY_MAP_UK: Record<string, string> = {
  'Anglia Ruskin University': 'uk-inst-anglia-ruskin-university',
  'Birmingham City University': 'uk-inst-birmingham-city-university',
  'Cardiff University': 'uk-inst-cardiff-university',
  'Coventry University': 'uk-inst-coventry-university',
  'Liverpool John Moores University': 'uk-inst-liverpool-john-moores-university',
  'Newcastle University': 'uk-inst-newcastle-university',
  'Oxford Brookes University': 'uk-inst-oxford-brookes-university',
  'Queen Mary University of London': 'uk-inst-queen-mary-university-of-london',
  "Queen's University Belfast": 'uk-inst-queen-s-university-belfast',
  'Teesside University': 'uk-inst-teesside-university',
  'University of Birmingham': 'uk-inst-university-of-birmingham',
  'University of Derby': 'uk-inst-university-of-derby',
  'University of Exeter': 'uk-inst-university-of-exeter',
  'University of Glasgow': 'uk-inst-university-of-glasgow',
  'University of Greenwich': 'uk-inst-university-of-greenwich',
  'University of Hertfordshire': 'uk-inst-university-of-hertfordshire',
  'University of Leeds': 'uk-inst-university-of-leeds',
  'University of Liverpool': 'uk-inst-university-of-liverpool',
  'University of Manchester': 'uk-inst-university-of-manchester',
  'University of Nottingham': 'uk-inst-university-of-nottingham',
  'University of Sheffield': 'uk-inst-university-of-sheffield',
  'University of Southampton': 'uk-inst-university-of-southampton',
  'University of Sunderland': 'uk-inst-university-of-sunderland',
  'University of Warwick': 'uk-inst-university-of-warwick',
  'University of West London': 'uk-inst-university-of-west-london',
  // Same real institution as this app's own "UWE Bristol" entry, just named in full — the
  // Transfer Pathways dataset always uses the long form.
  'University of the West of England': 'uk-inst-uwe-bristol',
  'University of York': 'uk-inst-university-of-york',
};

export const RECOMMENDED_UNIVERSITY_MAP_AU: Record<string, string> = {
  'Australian National University': 'au-inst-australian-national-university-anu',
  'Curtin University': 'au-inst-curtin-university',
  'Deakin University': 'au-inst-deakin-university',
  'Edith Cowan University': 'au-inst-edith-cowan-university-ecu',
  'Griffith University': 'au-inst-griffith-university',
  'James Cook University': 'au-inst-james-cook-university-jcu',
  'La Trobe University': 'au-inst-la-trobe-university',
  'Macquarie University': 'au-inst-macquarie-university',
  'Monash University': 'au-inst-monash-university',
  'Queensland University of Technology': 'au-inst-queensland-university-of-technology-qut',
  'RMIT University': 'au-inst-rmit-university',
  'Southern Cross University': 'au-inst-southern-cross-university',
  'Swinburne University of Technology': 'au-inst-swinburne-university-of-technology',
  'Torrens University Australia': 'au-inst-torrens-university-australia',
  'UNSW Sydney': 'au-inst-unsw-sydney',
  'University of Adelaide': 'au-inst-adelaide-university',
  'University of Canberra': 'au-inst-university-of-canberra',
  'University of Melbourne': 'au-inst-university-of-melbourne',
  'University of Newcastle (AU)': 'au-inst-university-of-newcastle',
  'University of Queensland': 'au-inst-university-of-queensland-uq',
  'University of Sydney': 'au-inst-university-of-sydney',
  'University of Tasmania': 'au-inst-university-of-tasmania-utas',
  'University of Technology Sydney': 'au-inst-university-of-technology-sydney-uts',
  'University of Western Australia': 'au-inst-university-of-western-australia-uwa',
  'University of Wollongong': 'au-inst-university-of-wollongong',
  'Victoria University': 'au-inst-victoria-university',
  'Western Sydney University': 'au-inst-western-sydney-university',
};

export type RecommendedDestination = 'Malaysia' | 'UK' | 'Australia';

/** Resolves one dataset university name (for the given destination) to this app's real
 * institution graph node id, or null when no match exists (custom-institution fallback). */
export function resolveRecommendedUniversity(name: string, destination: RecommendedDestination): string | null {
  const map =
    destination === 'Malaysia'
      ? RECOMMENDED_UNIVERSITY_MAP_MY
      : destination === 'UK'
        ? RECOMMENDED_UNIVERSITY_MAP_UK
        : RECOMMENDED_UNIVERSITY_MAP_AU;
  return map[name] ?? null;
}

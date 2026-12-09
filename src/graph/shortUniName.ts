/**
 * A university's short name for tight spaces ("APU", "Curtin Malaysia", "Imperial"). A bracketed acronym wins (Universiti Malaya (UM) → UM),
 * then a few hand-set names, then the generic words are dropped ("University of", "University", a trailing "International").
 * Local literal tables on purpose (house convention): nothing else reads them.
 */
const HAND_SET: Record<string, string> = {
  'APU (Asia Pacific University)': 'APU',
  'UOW Malaysia (KDU)': 'UOW Malaysia',
  "King's College London": 'KCL',
  'University College London': 'UCL',
  'London School of Economics': 'LSE',
  'Imperial College London': 'Imperial',
  'Universiti Teknologi PETRONAS': 'UTP',
  'Liverpool John Moores University': 'LJMU',
  'UNSW Sydney': 'UNSW',
  'Queen Mary University of London': 'Queen Mary',
  "Queen's University Belfast": "Queen's Belfast",
  'Swinburne University of Technology': 'Swinburne',
  'Batchelor Institute (specialist public)': 'Batchelor',
  'University of the Sunshine Coast (UniSC)': 'UniSC',
};

export function shortUniName(name: string): string {
  const hand = HAND_SET[name];
  if (hand) return hand;
  const acronym = /\(([A-Za-z]{2,8})\)\s*$/.exec(name)?.[1];
  if (acronym && /[A-Z].*[A-Z]/.test(acronym)) return acronym;
  const short = name
    .replace(/\s*\(.*?\)\s*$/, '')
    .replace(/^(The )?University of( the)? /, '')
    .replace(/\s+University(?=\s|$)/, '')
    .replace(/\s+International$/, '')
    .trim();
  return short || name;
}

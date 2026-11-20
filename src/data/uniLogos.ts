// University emblems for the places a university is listed (Choose Uni & Course, the recommendation screens, the programme card).
// The files in public/logos/ are square crops of each university's emblem alone (no wordmark), taken from the logo packs the
// team supplied, so they sit in a small square beside the name. A university with no logo in the pack falls back to nothing.
//
// Hand-reviewed: the keys are the exact university names used in the three universities.json data files. A test fails if a
// key stops matching a real university, or a file is missing.

const BASE = `${import.meta.env.BASE_URL}logos/`;

/** University name (exactly as in the data) -> logo file (without the .png). */
export const UNI_LOGO_FILE: Record<string, string> = {
  // United Kingdom
  'Liverpool John Moores University': 'uk-ljmu',
  'University of York': 'uk-york',
  'University of Sheffield': 'uk-sheffield',
  'Cardiff University': 'uk-cardiff',
  'Anglia Ruskin University': 'uk-anglia-ruskin',
  'UWE Bristol': 'uk-uwe',
  'University of Manchester': 'uk-manchester',
  'University of Birmingham': 'uk-birmingham',
  'University of Leeds': 'uk-leeds',
  'Coventry University': 'uk-coventry',
  "Queen's University Belfast": 'uk-qub',
  'University of Liverpool': 'uk-liverpool',
  'University of Lancashire': 'uk-lancashire',
  'Newcastle University': 'uk-newcastle',
  'University of Oxford': 'uk-oxford',
  'Birmingham City University': 'uk-bcu',
  'University of Edinburgh': 'uk-edinburgh',
  'Teesside University': 'uk-teesside',
  'University of Hertfordshire': 'uk-hertfordshire',
  // Australia
  'University of Tasmania (UTAS)': 'au-utas',
  'James Cook University (JCU)': 'au-jcu',
  'Flinders University': 'au-flinders',
  'Australian National University (ANU)': 'au-anu',
  'Curtin University': 'au-curtin',
  'University of Western Australia (UWA)': 'au-uwa',
  'Victoria University': 'au-vu',
  CQUniversity: 'au-cqu',
  'University of Canberra': 'au-canberra',
  'Deakin University': 'au-deakin',
  'University of Technology Sydney (UTS)': 'au-uts',
  'Queensland University of Technology (QUT)': 'au-qut',
  'UNSW Sydney': 'au-unsw',
  'University of Southern Queensland (UniSQ)': 'au-usq',
  'University of Sydney': 'au-sydney',
  'Charles Darwin University (CDU)': 'au-cdu',
  'Macquarie University': 'au-macquarie',
  'Edith Cowan University (ECU)': 'au-ecu',
  'Bond University': 'au-bond',
  'Swinburne University of Technology': 'au-swinburne',
  'RMIT University': 'au-rmit',
  'University of Wollongong': 'au-wollongong',
  'University of Queensland (UQ)': 'au-uq',
  'University of Melbourne': 'au-melbourne',
  'Adelaide University': 'au-adelaide',
  'La Trobe University': 'au-latrobe',
  'Western Sydney University': 'au-wsu',
  'Griffith University': 'au-griffith',
  'Murdoch University': 'au-murdoch',
  'University of Newcastle': 'au-newcastle',
  // Malaysia
  'Methodist College KL (MCKL)': 'my-mckl',
  'Universiti Teknologi Malaysia (UTM)': 'my-utm',
  'UOW Malaysia (KDU)': 'my-uow',
  'University of Reading Malaysia': 'my-reading',
  'UNITAR International University': 'my-unitar',
  'Heriot-Watt University Malaysia': 'my-heriot',
  "Taylor's University": 'my-taylors',
  'University of Southampton Malaysia': 'my-southampton',
  'TAR UMT': 'my-tarumt',
  'Universiti Tenaga Nasional (UNITEN)': 'my-uniten',
  'SEGi University': 'my-segi',
  'Xiamen University Malaysia (XMUM)': 'my-xmum',
  'HELP University': 'my-help',
  'Multimedia University (MMU)': 'my-mmu',
  'Universiti Malaya (UM)': 'my-um',
  'University of Nottingham Malaysia': 'my-nottingham',
  'APU (Asia Pacific University)': 'my-apu',
  'Swinburne University Sarawak': 'my-swinburne',
  'Monash University Malaysia': 'my-monash',
  'Raffles University': 'my-raffles',
  'Sunway University': 'my-sunway',
  'Universiti Sains Malaysia (USM)': 'my-usm',
  'IMU University': 'my-imu',
  'Curtin University Malaysia': 'my-curtin',
  UTAR: 'my-utar',
  'Universiti Teknologi PETRONAS': 'my-utp',
};

/** Other names for a university with a logo above. Two kinds: the home campus of a university in the UK or Australia, which has the
 * same emblem as its Malaysian branch campus, and the names the overseas-transfer data uses for a university (awarding, overseas
 * or the Malaysian starting university), some of which are not in the universities.json files at all. */
export const UNI_LOGO_ALIAS: Record<string, string> = {
  'Monash University': 'my-monash',
  'University of Nottingham': 'my-nottingham',
  'University of Southampton': 'my-southampton',
  'Australian National University': 'au-anu',
  'University of Central Lancashire': 'uk-lancashire',
  'University of Newcastle (AU)': 'au-newcastle',
  'University of Queensland': 'au-uq',
  'University of Tasmania': 'au-utas',
  'University of the West of England': 'uk-uwe',
  'UOW Malaysia KDU': 'my-uow',
  'UCSI University': 'my-ucsi',
  'Lancaster University': 'uk-lancaster',
};

/** URL of a university's emblem, or null when the logo pack has none for it. */
export function uniLogoUrl(universityName: string | null | undefined): string | null {
  if (!universityName) return null;
  const file = UNI_LOGO_FILE[universityName] ?? UNI_LOGO_ALIAS[universityName];
  return file ? `${BASE}${file}.png` : null;
}

import rankings from '../pathway-data/demoSubjectRankings.json';
import type { Dest } from '../engines/recommendTypes';

type Coord = { lat: number; lng: number };
type CityRow = readonly [city: string, state: string, lat: number, lng: number];

const cityKey = (city: string, state: string): string => `${city}|${state}`;

/** PROTOTYPE/INDICATIVE (quality 'placeholder'): the 16 Malaysian states/federal territories, spelled as in universities.json. */
export const MY_STATES: string[] = [
  'Johor',
  'Kedah',
  'Kelantan',
  'Melaka',
  'Negeri Sembilan',
  'Pahang',
  'Penang',
  'Perak',
  'Perlis',
  'Sabah',
  'Sarawak',
  'Selangor',
  'Terengganu',
  'Kuala Lumpur',
  'Labuan',
  'Putrajaya',
];

// Approximate town-centre coordinates from general geographic knowledge (within a few km), not surveyed.
const MY_ROWS: readonly CityRow[] = [
  ['Johor Bahru', 'Johor', 1.4927, 103.7414],
  ['Skudai', 'Johor', 1.535, 103.66],
  ['Iskandar Puteri', 'Johor', 1.4272, 103.642],
  ['EduCity', 'Johor', 1.42, 103.625],
  ['Batu Pahat', 'Johor', 1.8548, 102.9325],
  ['Muar', 'Johor', 2.0442, 102.5689],
  ['Kluang', 'Johor', 2.033, 103.318],
  ['Segamat', 'Johor', 2.5148, 102.8158],
  ['Pontian', 'Johor', 1.486, 103.389],
  ['Kulai', 'Johor', 1.656, 103.6],
  ['Mersing', 'Johor', 2.431, 103.84],
  ['Alor Setar', 'Kedah', 6.1248, 100.3678],
  ['Sungai Petani', 'Kedah', 5.647, 100.487],
  ['Kulim', 'Kedah', 5.365, 100.562],
  ['Jitra', 'Kedah', 6.264, 100.421],
  ['Langkawi', 'Kedah', 6.32, 99.85],
  ['Kota Bharu', 'Kelantan', 6.1254, 102.2381],
  ['Pasir Mas', 'Kelantan', 6.049, 102.14],
  ['Tanah Merah', 'Kelantan', 5.8, 102.147],
  ['Gua Musang', 'Kelantan', 4.883, 101.967],
  ['Melaka', 'Melaka', 2.1896, 102.2501],
  ['Ayer Keroh', 'Melaka', 2.274, 102.286],
  ['Alor Gajah', 'Melaka', 2.38, 102.21],
  ['Jasin', 'Melaka', 2.31, 102.43],
  ['Seremban', 'Negeri Sembilan', 2.7259, 101.9378],
  ['Nilai', 'Negeri Sembilan', 2.82, 101.797],
  ['Port Dickson', 'Negeri Sembilan', 2.523, 101.796],
  ['Bahau', 'Negeri Sembilan', 2.813, 102.408],
  ['Kuantan', 'Pahang', 3.8077, 103.326],
  ['Temerloh', 'Pahang', 3.45, 102.417],
  ['Bentong', 'Pahang', 3.522, 101.909],
  ['Raub', 'Pahang', 3.793, 101.857],
  ['Jerantut', 'Pahang', 3.936, 102.363],
  ['Pekan', 'Pahang', 3.493, 103.399],
  ['Tanah Rata', 'Pahang', 4.47, 101.38],
  ['George Town', 'Penang', 5.4141, 100.3288],
  ['Gelugor', 'Penang', 5.356, 100.301],
  ['Tanjung Bungah', 'Penang', 5.463, 100.287],
  ['Bayan Lepas', 'Penang', 5.29, 100.26],
  ['Butterworth', 'Penang', 5.3991, 100.3638],
  ['Bukit Mertajam', 'Penang', 5.363, 100.467],
  ['Batu Kawan', 'Penang', 5.2467, 100.441],
  ['Nibong Tebal', 'Penang', 5.165, 100.477],
  ['Ipoh', 'Perak', 4.5975, 101.0901],
  ['Taiping', 'Perak', 4.85, 100.74],
  ['Kampar', 'Perak', 4.308, 101.152],
  ['Seri Iskandar', 'Perak', 4.37, 100.98],
  ['Teluk Intan', 'Perak', 4.025, 101.021],
  ['Sitiawan', 'Perak', 4.217, 100.7],
  ['Batu Gajah', 'Perak', 4.47, 101.04],
  ['Tanjung Malim', 'Perak', 3.68, 101.52],
  ['Kangar', 'Perlis', 6.4414, 100.1986],
  ['Arau', 'Perlis', 6.43, 100.27],
  ['Kota Kinabalu', 'Sabah', 5.9804, 116.0735],
  ['Sandakan', 'Sabah', 5.8394, 118.1172],
  ['Tawau', 'Sabah', 4.244, 117.891],
  ['Lahad Datu', 'Sabah', 5.027, 118.327],
  ['Keningau', 'Sabah', 5.338, 116.16],
  ['Kuching', 'Sarawak', 1.5535, 110.3593],
  ['Miri', 'Sarawak', 4.3995, 113.9914],
  ['Sibu', 'Sarawak', 2.287, 111.83],
  ['Bintulu', 'Sarawak', 3.17, 113.036],
  ['Sri Aman', 'Sarawak', 1.237, 111.462],
  ['Limbang', 'Sarawak', 4.75, 115.0],
  ['Petaling Jaya', 'Selangor', 3.1073, 101.6067],
  ['Shah Alam', 'Selangor', 3.0733, 101.5185],
  ['Klang', 'Selangor', 3.0449, 101.4455],
  ['Subang Jaya', 'Selangor', 3.0565, 101.5851],
  ['Subang', 'Selangor', 3.12, 101.55],
  ['Bandar Sunway', 'Selangor', 3.065, 101.602],
  ['Glenmarie', 'Selangor', 3.092, 101.59],
  ['Kota Damansara', 'Selangor', 3.15, 101.59],
  ['Kelana Jaya', 'Selangor', 3.1, 101.6],
  ['Puchong', 'Selangor', 3.033, 101.617],
  ['Seri Kembangan', 'Selangor', 3.02, 101.71],
  ['Serdang', 'Selangor', 2.993, 101.707],
  ['Kajang', 'Selangor', 2.993, 101.787],
  ['Bangi', 'Selangor', 2.925, 101.78],
  ['Semenyih', 'Selangor', 2.95, 101.84],
  ['Sungai Long', 'Selangor', 3.04, 101.79],
  ['Ampang', 'Selangor', 3.15, 101.76],
  ['Selayang', 'Selangor', 3.25, 101.65],
  ['Rawang', 'Selangor', 3.322, 101.577],
  ['Cyberjaya', 'Selangor', 2.9213, 101.6559],
  ['Sepang', 'Selangor', 2.69, 101.75],
  ['Salak Tinggi', 'Selangor', 2.81, 101.72],
  ['Banting', 'Selangor', 2.816, 101.501],
  ['Kuala Selangor', 'Selangor', 3.34, 101.25],
  ['Kuala Terengganu', 'Terengganu', 5.3296, 103.137],
  ['Kemaman', 'Terengganu', 4.233, 103.42],
  ['Dungun', 'Terengganu', 4.76, 103.415],
  ['Marang', 'Terengganu', 5.206, 103.207],
  ['Kuala Lumpur', 'Kuala Lumpur', 3.139, 101.6869],
  ['Setapak', 'Kuala Lumpur', 3.198, 101.727],
  ['Cheras', 'Kuala Lumpur', 3.09, 101.74],
  ['Bukit Jalil', 'Kuala Lumpur', 3.056, 101.7],
  ['Brickfields', 'Kuala Lumpur', 3.1285, 101.686],
  ['Damansara Heights', 'Kuala Lumpur', 3.152, 101.662],
  ['Bangsar', 'Kuala Lumpur', 3.129, 101.671],
  ['Mont Kiara', 'Kuala Lumpur', 3.17, 101.65],
  ['Kepong', 'Kuala Lumpur', 3.21, 101.64],
  ['Labuan', 'Labuan', 5.2831, 115.2308],
  ['Putrajaya', 'Putrajaya', 2.9264, 101.6964],
  ['Precinct 5', 'Putrajaya', 2.915, 101.685],
];

// Campus localities that aren't places a student would say they live in.
const NOT_A_HOME_LOCATION = new Set(['EduCity', 'Precinct 5', 'Salak Tinggi', 'Sepang']);

const UK_ROWS: readonly CityRow[] = [
  ['Aberdeen', 'Scotland', 57.1497, -2.0943],
  ['Ambleside', 'England', 54.43, -2.961],
  ['Belfast', 'Northern Ireland', 54.5973, -5.9301],
  ['Birmingham', 'England', 52.4862, -1.8904],
  ['Brighton', 'England', 50.8225, -0.1372],
  ['Bristol', 'England', 51.4545, -2.5879],
  ['Cambridge', 'England', 52.2053, 0.1218],
  ['Cardiff', 'Wales', 51.4816, -3.1791],
  ['Carlisle', 'England', 54.8925, -2.9329],
  ['Chelmsford', 'England', 51.7356, 0.4685],
  ['Coventry', 'England', 52.4068, -1.5197],
  ['Derby', 'England', 52.9225, -1.4746],
  ['Dundee', 'Scotland', 56.462, -2.9707],
  ['Durham', 'England', 54.7761, -1.5733],
  ['Edinburgh', 'Scotland', 55.9533, -3.1883],
  ['Exeter', 'England', 50.7184, -3.5339],
  ['Glasgow', 'Scotland', 55.8642, -4.2518],
  ['Hatfield', 'England', 51.763, -0.223],
  ['Hertford', 'England', 51.796, -0.078],
  ['Kingston upon Thames', 'England', 51.4085, -0.3064],
  ['Lancaster', 'England', 54.0466, -2.8007],
  ['Leeds', 'England', 53.8008, -1.5491],
  ['Liverpool', 'England', 53.4084, -2.9916],
  ['London', 'England', 51.5072, -0.1276],
  ['Manchester', 'England', 53.4808, -2.2426],
  ['Medway', 'England', 51.39, 0.53],
  ['Middlesbrough', 'England', 54.5742, -1.235],
  ['Newcastle upon Tyne', 'England', 54.9783, -1.6178],
  ['Nottingham', 'England', 52.9548, -1.1581],
  ['Oxford', 'England', 51.752, -1.2577],
  ['Peterborough', 'England', 52.5695, -0.2405],
  ['Preston', 'England', 53.7632, -2.7031],
  ['Sheffield', 'England', 53.3811, -1.4701],
  ['Southampton', 'England', 50.9097, -1.4044],
  ['Sunderland', 'England', 54.9069, -1.3838],
  ['York', 'England', 53.96, -1.0873],
];

const AU_ROWS: readonly CityRow[] = [
  ['Adelaide', 'South Australia', -34.9285, 138.6007],
  ['Albany', 'Western Australia', -35.0269, 117.8837],
  ['Albury-Wodonga', 'New South Wales', -36.0737, 146.9135],
  ['Albury-Wodonga', 'Victoria', -36.0737, 146.9135],
  ['Alice Springs', 'Northern Territory', -23.698, 133.8807],
  ['Armidale', 'New South Wales', -30.512, 151.665],
  ['Ballarat', 'Victoria', -37.5622, 143.8503],
  ['Bankstown', 'New South Wales', -33.917, 151.035],
  ['Batchelor', 'Northern Territory', -13.056, 131.02],
  ['Bathurst', 'New South Wales', -33.419, 149.5775],
  ['Bedford Park', 'South Australia', -35.02, 138.57],
  ['Bendigo', 'Victoria', -36.757, 144.2794],
  ['Berwick', 'Victoria', -38.033, 145.345],
  ['Brisbane', 'Queensland', -27.4698, 153.0251],
  ['Brunswick', 'Victoria', -37.767, 144.96],
  ['Bundaberg', 'Queensland', -24.8661, 152.3489],
  ['Bundoora', 'Victoria', -37.716, 145.045],
  ['Burnie', 'Tasmania', -41.052, 145.906],
  ['Caboolture', 'Queensland', -27.085, 152.951],
  ['Cairns', 'Queensland', -16.9186, 145.7781],
  ['Campbelltown', 'New South Wales', -34.065, 150.814],
  ['Canberra', 'Australian Capital Territory', -35.2809, 149.13],
  ['Caulfield', 'Victoria', -37.877, 145.044],
  ['Central Coast', 'New South Wales', -33.425, 151.342],
  ['Clayton', 'Victoria', -37.915, 145.13],
  ['Coffs Harbour', 'New South Wales', -30.2963, 153.1135],
  ['Cooranbong', 'New South Wales', -33.075, 151.456],
  ['Croydon', 'Victoria', -37.797, 145.281],
  ['Darwin', 'Northern Territory', -12.4634, 130.8456],
  ['Dubbo', 'New South Wales', -32.2569, 148.6011],
  ['Footscray', 'Victoria', -37.801, 144.899],
  ['Fraser Coast', 'Queensland', -25.287, 152.853],
  ['Fremantle', 'Western Australia', -32.0569, 115.7439],
  ['Gatton', 'Queensland', -27.56, 152.28],
  ['Geelong', 'Victoria', -38.1499, 144.3617],
  ['Gippsland', 'Victoria', -38.31, 146.43],
  ['Gladstone', 'Queensland', -23.8427, 151.2555],
  ['Gold Coast', 'Queensland', -28.0167, 153.4],
  ['Gympie', 'Queensland', -26.19, 152.665],
  ['Hawkesbury', 'New South Wales', -33.61, 150.75],
  ['Hawthorn', 'Victoria', -37.822, 145.036],
  ['Hobart', 'Tasmania', -42.8821, 147.3272],
  ['Ipswich', 'Queensland', -27.614, 152.761],
  ['Joondalup', 'Western Australia', -31.745, 115.766],
  ['Kalgoorlie', 'Western Australia', -30.749, 121.466],
  ['Launceston', 'Tasmania', -41.4332, 147.1441],
  ['Lismore', 'New South Wales', -28.8135, 153.277],
  ['Liverpool', 'New South Wales', -33.92, 150.923],
  ['Logan', 'Queensland', -27.639, 153.109],
  ['Mackay', 'Queensland', -21.1411, 149.1861],
  ['Mandurah', 'Western Australia', -32.5269, 115.7217],
  ['Melbourne', 'Victoria', -37.8136, 144.9631],
  ['Mildura', 'Victoria', -34.208, 142.124],
  ['Moreton Bay', 'Queensland', -27.2, 153.03],
  ['Mount Lawley', 'Western Australia', -31.937, 115.872],
  ['Nathan', 'Queensland', -27.553, 153.053],
  ['Newcastle', 'New South Wales', -32.9283, 151.7817],
  ['North Sydney', 'New South Wales', -33.839, 151.207],
  ['Orange', 'New South Wales', -33.284, 149.101],
  ['Palmerston', 'Northern Territory', -12.486, 130.983],
  ['Parkville', 'Victoria', -37.796, 144.961],
  ['Parramatta', 'New South Wales', -33.815, 151.001],
  ['Peninsula', 'Victoria', -38.15, 145.12],
  ['Penrith', 'New South Wales', -33.751, 150.694],
  ['Perth', 'Western Australia', -31.9505, 115.8605],
  ['Port Macquarie', 'New South Wales', -31.43, 152.9089],
  ['Rockhampton', 'Queensland', -23.3781, 150.5136],
  ['Roseworthy', 'South Australia', -34.523, 138.738],
  ['Shepparton', 'Victoria', -36.38, 145.4],
  ['Sippy Downs', 'Queensland', -26.716, 153.061],
  ['South Bank', 'Queensland', -27.48, 153.017],
  ['South Western Sydney', 'New South Wales', -33.95, 150.85],
  ['South West', 'Western Australia', -33.327, 115.64],
  ['Springfield', 'Queensland', -27.67, 152.91],
  ['St Albans', 'Victoria', -37.744, 144.801],
  ['Sydney', 'New South Wales', -33.8688, 151.2093],
  ['Tonsley', 'South Australia', -35.009, 138.572],
  ['Toowoomba', 'Queensland', -27.5598, 151.9507],
  ['Townsville', 'Queensland', -19.259, 146.8169],
  ['Wagga Wagga', 'New South Wales', -35.1082, 147.3598],
  ['Wantirna', 'Victoria', -37.857, 145.223],
  ['Warrnambool', 'Victoria', -38.38, 142.48],
  ['Werribee', 'Victoria', -37.9, 144.66],
  ['Wollongong', 'New South Wales', -34.4278, 150.8931],
];

const toCoordMap = (rows: readonly CityRow[]): [string, Coord][] =>
  rows.map(([city, state, lat, lng]) => [cityKey(city, state), { lat, lng }]);

/** PROTOTYPE/INDICATIVE (quality 'placeholder'): approximate town-centre coordinates keyed "<City>|<State>"; not surveyed. */
export const CITY_COORDS: Record<string, Coord> = Object.fromEntries([
  ...toCoordMap(MY_ROWS),
  ...toCoordMap(UK_ROWS),
  ...toCoordMap(AU_ROWS),
]);

/** PROTOTYPE/INDICATIVE (quality 'placeholder'): Malaysian towns for the home-location picker, sorted by state then city. */
export const HOME_CITY_OPTIONS: { city: string; state: string }[] = MY_ROWS.filter(
  ([city]) => !NOT_A_HOME_LOCATION.has(city),
)
  .map(([city, state]) => ({ city, state }))
  .sort((a, b) => a.state.localeCompare(b.state) || a.city.localeCompare(b.city));

/** PROTOTYPE/INDICATIVE (quality 'placeholder'): real main campuses of the 5 public universities that have no campuses in universities.json. */
export const PUBLIC_UNI_CAMPUSES: Record<string, { city: string; state: string }[]> = {
  um: [{ city: 'Kuala Lumpur', state: 'Kuala Lumpur' }],
  usm: [{ city: 'Gelugor', state: 'Penang' }],
  ukm: [{ city: 'Bangi', state: 'Selangor' }],
  upm: [{ city: 'Serdang', state: 'Selangor' }],
  utm: [{ city: 'Skudai', state: 'Johor' }],
};

// ---------------------------------------------------------------------------------------------
// Campus type
// ---------------------------------------------------------------------------------------------

// Localities counted as "city" for Malaysia: KL, the Klang Valley urban belt, and state/regional capitals.
const MY_CITY_LOCALITIES = new Set([
  'Kuala Lumpur', 'Setapak', 'Cheras', 'Bukit Jalil', 'Brickfields', 'Damansara Heights', 'Bangsar',
  'Mont Kiara', 'Kepong', 'Petaling Jaya', 'Shah Alam', 'Klang', 'Subang Jaya', 'Subang', 'Bandar Sunway',
  'Glenmarie', 'Kota Damansara', 'Kelana Jaya', 'Puchong', 'Seri Kembangan', 'Kajang', 'Sungai Long',
  'Ampang', 'Selayang', 'George Town', 'Gelugor', 'Tanjung Bungah', 'Bayan Lepas', 'Butterworth',
  'Johor Bahru', 'Ipoh', 'Melaka', 'Seremban', 'Kuantan', 'Alor Setar', 'Kota Bharu', 'Kuala Terengganu',
  'Kangar', 'Kota Kinabalu', 'Kuching', 'Miri', 'Sibu', 'Bintulu', 'Sandakan', 'Tawau', 'Labuan',
  'Putrajaya', 'Muar', 'Batu Pahat', 'Taiping', 'Sungai Petani',
]);

// UK cities that are small towns or rural/commuter sites rather than a city-centre university experience.
const UK_OUT_OF_TOWN = new Set(['Ambleside', 'Carlisle', 'Hatfield', 'Hertford', 'Medway']);

const AU_CITY_LOCALITIES = new Set([
  'Adelaide', 'Bedford Park', 'Tonsley', 'Brisbane', 'Nathan', 'South Bank', 'Canberra', 'Darwin', 'Hobart',
  'Melbourne', 'Parkville', 'Brunswick', 'Bundoora', 'Caulfield', 'Clayton', 'Hawthorn', 'Footscray',
  'St Albans', 'Wantirna', 'Croydon', 'Berwick', 'Werribee', 'Sydney', 'North Sydney', 'Parramatta',
  'Bankstown', 'Liverpool', 'Penrith', 'Campbelltown', 'Perth', 'Fremantle', 'Joondalup', 'Mount Lawley',
  'Newcastle', 'Wollongong', 'Gold Coast', 'Geelong', 'Cairns', 'Townsville', 'Launceston',
]);

// Hand-curated exceptions, keyed "<dest>|<uniKey>|<city>"; each is a judgement call, not a sourced fact.
const CAMPUS_TYPE_OVERRIDES: Record<string, 'city' | 'outOfTown'> = {
  'MY|utar|Kampar': 'outOfTown',
  'MY|utp|Seri Iskandar': 'outOfTown',
  'MY|nottingham|Semenyih': 'outOfTown',
  'MY|xmum|Sepang': 'outOfTown',
  'MY|xmum|Salak Tinggi': 'outOfTown',
  'MY|curtin|Miri': 'outOfTown',
  'MY|swinburne|Kuching': 'outOfTown',
  'MY|heriot|Precinct 5': 'outOfTown',
  'MY|reading|EduCity': 'outOfTown',
  'MY|southampton|EduCity': 'outOfTown',
  'MY|raffles|Iskandar Puteri': 'outOfTown',
  'MY|mmu|Cyberjaya': 'outOfTown',
  'MY|mmu|Ayer Keroh': 'outOfTown',
  'MY|ukm|Bangi': 'outOfTown',
  'MY|upm|Serdang': 'outOfTown',
  'MY|utm|Skudai': 'outOfTown',
  'MY|monash|Bandar Sunway': 'city',
};

/** PROTOTYPE/INDICATIVE (quality 'placeholder'): city vs out-of-town. Hand-curated overrides win, else
 * the city is looked up in per-destination "city" lists; anything not listed defaults to 'outOfTown'
 * for MY/AU and 'city' for UK. `uniKey` = MY uni id, or the UK/AU university name. */
export function campusTypeFor(dest: Dest, uniKey: string, city: string): 'city' | 'outOfTown' {
  const override = CAMPUS_TYPE_OVERRIDES[`${dest}|${uniKey}|${city}`];
  if (override) return override;
  if (dest === 'MY') return MY_CITY_LOCALITIES.has(city) ? 'city' : 'outOfTown';
  if (dest === 'UK') return UK_OUT_OF_TOWN.has(city) ? 'outOfTown' : 'city';
  return AU_CITY_LOCALITIES.has(city) ? 'city' : 'outOfTown';
}

// ---------------------------------------------------------------------------------------------
// On-campus housing
// ---------------------------------------------------------------------------------------------

// MY institutions assumed to have no/limited own residences (small city-centre colleges).
const MY_NO_HOUSING = new Set(['mckl', 'unitar', 'help']);
const AU_NO_HOUSING = new Set(['University of Divinity', 'Batchelor Institute (specialist public)', 'Torrens University Australia']);

/** PROTOTYPE/INDICATIVE (quality 'placeholder'): uni-level guess, not per campus. Heuristic: UK and AU
 * default true (most have halls/colleges), MY default true (public hostels, branch and out-of-town campuses
 * have residences), with small exclusion lists for city-centre colleges and specialist institutions. */
export function onCampusHousingFor(dest: Dest, uniKey: string): boolean {
  if (dest === 'MY') return !MY_NO_HOUSING.has(uniKey);
  if (dest === 'AU') return !AU_NO_HOUSING.has(uniKey);
  return true;
}

// ---------------------------------------------------------------------------------------------
// Intake months
// ---------------------------------------------------------------------------------------------

const MY_PRIVATE_INTAKE_PATTERNS: number[][] = [
  [1, 5, 9],
  [1, 4, 8],
  [2, 6, 10],
  [1, 3, 5, 7, 9],
  [1, 5, 8],
  [3, 7, 11],
  [2, 5, 9],
  [1, 9],
];

const INTAKE_OVERRIDES: Record<string, number[]> = {
  'MY|monash': [2, 7],
  'MY|curtin': [2, 7],
  'MY|swinburne': [2, 7],
  'MY|nottingham': [2, 9],
  'MY|heriot': [9],
  'MY|reading': [9],
  'MY|southampton': [9],
};

// FNV-1a, so the same uni always lands on the same pattern across runs and machines.
function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** PROTOTYPE/INDICATIVE (quality 'placeholder'): typical start months, not sourced. MY public = [9]; AU = [2, 7];
 * UK = [9], with a deterministic hash of the uni picking [1, 9] for about a quarter; MY private/unknown sector
 * picks one of a few fixed patterns by hash of the uni id (a few branch campuses are overridden). */
export function intakeMonthsFor(dest: Dest, uniKey: string, sector: 'public' | 'private' | null): number[] {
  const override = INTAKE_OVERRIDES[`${dest}|${uniKey}`];
  if (override) return [...override];
  const hash = hashString(`${dest}:${uniKey}`);
  if (dest === 'AU') return [2, 7];
  if (dest === 'UK') return hash % 4 === 0 ? [1, 9] : [9];
  if (sector === 'public') return [9];
  return [...MY_PRIVATE_INTAKE_PATTERNS[hash % MY_PRIVATE_INTAKE_PATTERNS.length]];
}

// ---------------------------------------------------------------------------------------------
// Subject QS (SIMULATED)
// ---------------------------------------------------------------------------------------------

const SIMULATED_SUBJECT_QS = rankings as unknown as Record<Dest, Record<string, Record<string, number>>>;

/** SIMULATED (quality 'simulated'): thin wrapper over demoSubjectRankings.json, whose numbers are randomly generated, not real QS. */
export function subjectQsFor(dest: Dest, uniKey: string): Record<string, number> {
  return SIMULATED_SUBJECT_QS[dest]?.[uniKey] ?? {};
}

// ---------------------------------------------------------------------------------------------
// Field-of-study groups
// ---------------------------------------------------------------------------------------------

/** PROTOTYPE/INDICATIVE (editorial grouping): every field id in fields.json appears in exactly one group. */
export const FOS_GROUPS: { id: string; name: string; fieldIds: string[] }[] = [
  { id: 'medicine-vet', name: 'Medicine, Dentistry & Veterinary', fieldIds: ['medicine', 'dentistry', 'vetmed'] },
  { id: 'allied-health', name: 'Health, Nursing & Pharmacy', fieldIds: ['health', 'nursing', 'pharmacy', 'physio', 'paramedic', 'speech_path', 'sports_sci'] },
  { id: 'life-sciences', name: 'Biomedical & Life Sciences', fieldIds: ['biomed', 'biotech', 'mls', 'neuroscience', 'genetics'] },
  { id: 'engineering', name: 'Engineering', fieldIds: ['engineering', 'mech_eng', 'ee_eng', 'civil_eng', 'aerospace', 'mining_eng'] },
  { id: 'built-environment', name: 'Architecture & Built Environment', fieldIds: ['architecture', 'qs'] },
  { id: 'computing-data', name: 'Computing & Data', fieldIds: ['compsci', 'cyber', 'ai', 'datasci'] },
  {
    id: 'business-finance',
    name: 'Business, Finance & Accounting',
    fieldIds: ['accounting', 'acca', 'business', 'actuarial', 'economics', 'logistics'],
  },
  { id: 'law-psychology', name: 'Law & Psychology', fieldIds: ['law', 'psychology'] },
  { id: 'education', name: 'Education', fieldIds: ['education', 'ece'] },
  { id: 'arts-hospitality', name: 'Arts, Design & Hospitality', fieldIds: ['arts', 'hospitality', 'culinary'] },
  // Fields taught only in the UK and Australia (no Malaysian programme), added to test how search copes with overseas-only fields.
  { id: 'animal-environment', name: 'Animal, Environmental & Agricultural Sciences', fieldIds: ['zoology', 'marine_bio', 'conservation', 'env_sci', 'agri_sci'] },
  { id: 'physical-earth', name: 'Physical & Earth Sciences', fieldIds: ['astrophysics', 'geology'] },
  { id: 'forensic-justice', name: 'Forensic Science & Criminology', fieldIds: ['forensic', 'criminology'] },
];

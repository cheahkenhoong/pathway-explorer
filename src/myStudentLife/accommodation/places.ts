// Simulated area-level rental data per campus place. For each place: a rent level (1.0 is a typical mid-priced city in that
// country) and three neighbourhoods students rent in: [name, minutes to campus, how, what kind of area]. Any campus place not
// listed here falls back to a generic small-town set built from its own name (see generate.ts), so every university resolves.

export type TravelMode = 'walk' | 'bus' | 'rail' | 'drive';
/** hub: student-heavy; township: self-contained; centre: city centre; quiet: calmer and cheaper; regional: small-town; premium: leafy and pricier. */
export type AreaKind = 'hub' | 'township' | 'centre' | 'quiet' | 'regional' | 'premium';
export type AreaSeed = [name: string, minutes: number, mode: TravelMode, kind: AreaKind];
export interface PlaceSeed {
  level: number;
  areas: [AreaSeed, AreaSeed, AreaSeed];
}

/** Malaysia, keyed by the campus city in universities.json. */
export const MY_PLACES: Record<string, PlaceSeed> = {
  'Bandar Sunway': { level: 1.15, areas: [['Sunway Mentari / Sunway Damansara', 12, 'bus', 'township'], ['USJ Subang Jaya', 15, 'bus', 'hub'], ['Kelana Jaya', 20, 'rail', 'quiet']] },
  'Subang Jaya': { level: 1.1, areas: [['SS15 Subang Jaya', 10, 'walk', 'hub'], ['USJ 1', 15, 'bus', 'township'], ['Bandar Sunway', 15, 'bus', 'township']] },
  Subang: { level: 1.05, areas: [['Subang Bestari', 15, 'drive', 'quiet'], ['SS15 Subang Jaya', 12, 'drive', 'hub'], ['USJ', 18, 'rail', 'township']] },
  Glenmarie: { level: 1.05, areas: [['Glenmarie', 8, 'walk', 'township'], ['Seksyen 13 Shah Alam', 15, 'drive', 'hub'], ['Subang Jaya SS15', 18, 'drive', 'hub']] },
  'Shah Alam': { level: 0.9, areas: [['Seksyen 7', 10, 'bus', 'hub'], ['Seksyen 9', 12, 'bus', 'township'], ['Bukit Jelutong', 20, 'drive', 'quiet']] },
  'Kelana Jaya': { level: 1.05, areas: [['Kelana Jaya', 8, 'walk', 'township'], ['SS2 Petaling Jaya', 15, 'rail', 'hub'], ['Damansara Utama', 18, 'drive', 'premium']] },
  'Kota Damansara': { level: 1.0, areas: [['Kota Damansara', 8, 'walk', 'township'], ['Sunway Damansara', 12, 'drive', 'township'], ['Mutiara Damansara', 15, 'drive', 'premium']] },
  'Damansara Heights': { level: 1.3, areas: [['Pusat Bandar Damansara', 10, 'walk', 'centre'], ['Bangsar', 15, 'drive', 'premium'], ['Segambut', 18, 'drive', 'quiet']] },
  'Kuala Lumpur': { level: 1.1, areas: [['Bangsar South / Pantai', 15, 'rail', 'hub'], ['Mid Valley / Taman Desa', 20, 'rail', 'township'], ['Brickfields', 20, 'rail', 'centre']] },
  Brickfields: { level: 1.0, areas: [['Brickfields / KL Sentral', 8, 'walk', 'centre'], ['Bangsar South', 12, 'rail', 'hub'], ['Mid Valley', 15, 'rail', 'township']] },
  'Bukit Jalil': { level: 1.0, areas: [['Sri Petaling', 10, 'bus', 'hub'], ['Bukit Jalil', 5, 'walk', 'township'], ['Taman Desa', 18, 'rail', 'quiet']] },
  Setapak: { level: 1.0, areas: [['Setapak', 10, 'walk', 'hub'], ['Wangsa Maju', 12, 'bus', 'township'], ['Taman Melati', 15, 'rail', 'quiet']] },
  Cyberjaya: { level: 0.9, areas: [['Cyberjaya Shaftsbury', 8, 'walk', 'township'], ['Putrajaya Presint 9', 15, 'drive', 'quiet'], ['Salak Tinggi', 20, 'drive', 'regional']] },
  'Precinct 5': { level: 0.9, areas: [['Presint 5 / 9', 8, 'walk', 'township'], ['Presint 16', 12, 'bus', 'quiet'], ['Cyberjaya', 18, 'drive', 'township']] },
  'Salak Tinggi': { level: 0.8, areas: [['Salak Tinggi', 6, 'walk', 'regional'], ['Bandar Baru Salak Tinggi', 10, 'drive', 'township'], ['Dengkil', 15, 'drive', 'regional']] },
  Sepang: { level: 0.85, areas: [['Sepang town', 8, 'drive', 'regional'], ['Salak Tinggi', 15, 'drive', 'township'], ['Cyberjaya', 25, 'drive', 'township']] },
  Nilai: { level: 0.75, areas: [['Nilai town', 10, 'bus', 'hub'], ['Bandar Baru Nilai', 8, 'walk', 'township'], ['Putra Nilai', 15, 'drive', 'quiet']] },
  Kajang: { level: 0.8, areas: [['Kajang town', 10, 'bus', 'hub'], ['Bangi', 18, 'drive', 'township'], ['Semenyih', 20, 'drive', 'quiet']] },
  Semenyih: { level: 0.75, areas: [['Semenyih town', 8, 'walk', 'regional'], ['Taman Semenyih Indah', 10, 'drive', 'township'], ['Kajang', 25, 'drive', 'hub']] },
  'Sungai Long': { level: 0.85, areas: [['Bandar Sungai Long', 6, 'walk', 'township'], ['Cheras Selatan', 15, 'drive', 'hub'], ['Kajang', 15, 'drive', 'hub']] },
  'Ayer Keroh': { level: 0.8, areas: [['Ayer Keroh town', 8, 'bus', 'township'], ['Bukit Beruang', 12, 'drive', 'hub'], ['Melaka Raya', 20, 'drive', 'centre']] },
  'George Town': { level: 1.0, areas: [['Gelugor', 10, 'bus', 'hub'], ['Pulau Tikus', 20, 'bus', 'centre'], ['Air Itam', 25, 'bus', 'quiet']] },
  'Batu Kawan': { level: 0.85, areas: [['Batu Kawan', 6, 'walk', 'township'], ['Bukit Mertajam', 18, 'drive', 'hub'], ['Seberang Jaya', 20, 'drive', 'quiet']] },
  'Tanjung Bungah': { level: 1.0, areas: [['Tanjung Tokong', 10, 'bus', 'township'], ['Gurney Drive', 18, 'bus', 'centre'], ['Batu Ferringhi', 20, 'bus', 'quiet']] },
  Kampar: { level: 0.6, areas: [['Kampar Baru', 6, 'walk', 'hub'], ['Bandar Baru Kampar', 8, 'walk', 'township'], ['Gopeng', 20, 'drive', 'regional']] },
  'Seri Iskandar': { level: 0.55, areas: [['Seri Iskandar', 6, 'walk', 'regional'], ['Bota', 12, 'drive', 'regional'], ['Tronoh', 15, 'drive', 'quiet']] },
  'Iskandar Puteri': { level: 0.8, areas: [['Medini / EduCity', 8, 'walk', 'township'], ['Gelang Patah', 12, 'drive', 'hub'], ['Skudai', 20, 'drive', 'hub']] },
  EduCity: { level: 0.8, areas: [['EduCity Iskandar', 5, 'walk', 'township'], ['Nusajaya', 10, 'drive', 'quiet'], ['Gelang Patah', 15, 'drive', 'hub']] },
  'Batu Pahat': { level: 0.65, areas: [['Batu Pahat town', 8, 'bus', 'hub'], ['Taman Bukit Perdana', 12, 'drive', 'township'], ['Parit Raja', 15, 'drive', 'quiet']] },
  'Kota Kinabalu': { level: 0.85, areas: [['KK city centre', 12, 'bus', 'centre'], ['Likas', 12, 'bus', 'hub'], ['Inanam', 18, 'drive', 'quiet']] },
  Kuching: { level: 0.75, areas: [['Samarahan town', 8, 'bus', 'hub'], ['Petra Jaya', 15, 'drive', 'quiet'], ['Kuching city (Padungan)', 20, 'drive', 'centre']] },
  Miri: { level: 0.7, areas: [['Miri Bypass', 8, 'drive', 'township'], ['Pujut', 12, 'drive', 'hub'], ['Miri city centre', 15, 'drive', 'centre']] },
};

/** United Kingdom, keyed by campus city. */
export const UK_PLACES: Record<string, PlaceSeed> = {
  London: { level: 1.75, areas: [["Camden / King's Cross", 25, 'rail', 'centre'], ['Stratford', 35, 'rail', 'township'], ['Walthamstow', 45, 'rail', 'quiet']] },
  Manchester: { level: 1.05, areas: [['Fallowfield', 15, 'bus', 'hub'], ['Withington', 20, 'bus', 'township'], ['Ancoats / Northern Quarter', 15, 'walk', 'centre']] },
  Birmingham: { level: 1.0, areas: [['Selly Oak', 10, 'walk', 'hub'], ['Edgbaston', 12, 'bus', 'premium'], ['Digbeth', 15, 'bus', 'centre']] },
  Leeds: { level: 1.0, areas: [['Hyde Park', 12, 'walk', 'hub'], ['Headingley', 20, 'bus', 'township'], ['Woodhouse', 10, 'walk', 'hub']] },
  Liverpool: { level: 0.95, areas: [['Kensington / Edge Hill', 12, 'walk', 'hub'], ['Wavertree', 20, 'bus', 'township'], ['Smithdown Road', 15, 'bus', 'hub']] },
  Sheffield: { level: 0.9, areas: [['Broomhill', 12, 'walk', 'hub'], ['Crookes', 18, 'bus', 'township'], ['Ecclesall Road', 15, 'bus', 'premium']] },
  'Newcastle upon Tyne': { level: 0.95, areas: [['Jesmond', 15, 'rail', 'hub'], ['Heaton', 20, 'bus', 'township'], ['Sandyford', 15, 'rail', 'quiet']] },
  Nottingham: { level: 0.95, areas: [['Lenton', 10, 'walk', 'hub'], ['Beeston', 20, 'bus', 'township'], ['West Bridgford', 25, 'bus', 'premium']] },
  Bristol: { level: 1.2, areas: [['Clifton', 15, 'walk', 'premium'], ['Redland', 20, 'bus', 'township'], ['Stokes Croft', 15, 'walk', 'centre']] },
  Edinburgh: { level: 1.3, areas: [['Marchmont', 15, 'walk', 'hub'], ['Newington', 12, 'walk', 'township'], ['Leith', 25, 'bus', 'quiet']] },
  Glasgow: { level: 1.0, areas: [['West End (Hillhead)', 10, 'walk', 'hub'], ['Finnieston', 15, 'walk', 'centre'], ['Partick', 15, 'rail', 'township']] },
  Cardiff: { level: 0.95, areas: [['Cathays', 10, 'walk', 'hub'], ['Roath', 20, 'bus', 'township'], ['Pontcanna', 15, 'walk', 'premium']] },
  Oxford: { level: 1.5, areas: [['Cowley Road', 15, 'bus', 'hub'], ['Jericho', 15, 'walk', 'premium'], ['Headington', 25, 'bus', 'quiet']] },
  Cambridge: { level: 1.5, areas: [['Mill Road', 15, 'walk', 'hub'], ['Chesterton', 20, 'bus', 'township'], ['Cherry Hinton', 25, 'bus', 'quiet']] },
  Coventry: { level: 0.9, areas: [['Earlsdon', 15, 'bus', 'township'], ['Cheylesmore', 20, 'bus', 'quiet'], ['City centre', 10, 'walk', 'centre']] },
  Southampton: { level: 1.0, areas: [['Portswood', 12, 'walk', 'hub'], ['Highfield', 10, 'walk', 'township'], ['Bevois Valley', 15, 'walk', 'hub']] },
  Brighton: { level: 1.3, areas: [['Hanover', 15, 'bus', 'hub'], ['Lewes Road', 10, 'walk', 'hub'], ['Kemptown', 20, 'bus', 'centre']] },
  Exeter: { level: 1.1, areas: [['St James / Pennsylvania', 12, 'walk', 'hub'], ['Heavitree', 20, 'bus', 'township'], ['Newtown', 15, 'walk', 'hub']] },
  York: { level: 1.05, areas: [['Fulford Road', 15, 'bus', 'township'], ['Heslington', 8, 'walk', 'hub'], ['Hull Road', 15, 'bus', 'quiet']] },
  Durham: { level: 0.95, areas: [['Viaduct / Gilesgate', 12, 'walk', 'hub'], ["Neville's Cross", 15, 'walk', 'quiet'], ['Elvet', 10, 'walk', 'premium']] },
  Lancaster: { level: 0.85, areas: [['Bowerham', 15, 'bus', 'township'], ['Scotforth', 20, 'bus', 'quiet'], ['City centre', 12, 'bus', 'centre']] },
  Aberdeen: { level: 0.85, areas: [['Old Aberdeen', 8, 'walk', 'hub'], ['Rosemount', 15, 'walk', 'township'], ['Torry', 25, 'bus', 'quiet']] },
  Dundee: { level: 0.8, areas: [['West End', 8, 'walk', 'hub'], ['Perth Road', 12, 'walk', 'township'], ['Hilltown', 15, 'bus', 'quiet']] },
  Belfast: { level: 0.9, areas: [['Holylands', 10, 'walk', 'hub'], ['Stranmillis', 15, 'walk', 'premium'], ['Botanic', 12, 'walk', 'township']] },
  Ambleside: { level: 0.85, areas: [['Ambleside town', 8, 'walk', 'regional'], ['Windermere', 25, 'bus', 'quiet'], ['Kendal', 40, 'bus', 'regional']] },
  Carlisle: { level: 0.75, areas: [['Botchergate', 12, 'walk', 'centre'], ['Stanwix', 15, 'bus', 'quiet'], ['Harraby', 20, 'bus', 'regional']] },
  Chelmsford: { level: 1.1, areas: [['Springfield', 15, 'bus', 'township'], ['Moulsham', 12, 'walk', 'hub'], ['Widford', 20, 'bus', 'quiet']] },
  Derby: { level: 0.8, areas: [['Normanton', 12, 'bus', 'hub'], ['Allestree', 20, 'bus', 'quiet'], ['City centre', 10, 'walk', 'centre']] },
  Hatfield: { level: 1.15, areas: [['Hatfield town', 10, 'walk', 'hub'], ['Welwyn Garden City', 15, 'rail', 'township'], ['St Albans', 25, 'rail', 'premium']] },
  Hertford: { level: 1.15, areas: [['Hertford town', 10, 'walk', 'hub'], ['Ware', 15, 'bus', 'township'], ['Hoddesdon', 25, 'bus', 'quiet']] },
  'Kingston upon Thames': { level: 1.45, areas: [['Kingston town', 10, 'walk', 'centre'], ['Surbiton', 15, 'rail', 'township'], ['New Malden', 20, 'rail', 'quiet']] },
  Medway: { level: 1.0, areas: [['Chatham', 12, 'bus', 'hub'], ['Gillingham', 18, 'bus', 'township'], ['Rochester', 15, 'bus', 'premium']] },
  Middlesbrough: { level: 0.75, areas: [['Linthorpe', 12, 'bus', 'hub'], ['Albert Park', 10, 'walk', 'township'], ['Acklam', 20, 'bus', 'quiet']] },
  Peterborough: { level: 0.9, areas: [['Millfield', 12, 'walk', 'hub'], ['Westgate', 10, 'walk', 'centre'], ['Werrington', 25, 'bus', 'quiet']] },
  Preston: { level: 0.8, areas: [['Fulwood', 15, 'bus', 'township'], ['Avenham', 10, 'walk', 'hub'], ['Ribbleton', 20, 'bus', 'quiet']] },
  Sunderland: { level: 0.8, areas: [['Chester Road', 10, 'walk', 'hub'], ['Hendon', 15, 'bus', 'township'], ['Roker', 25, 'bus', 'quiet']] },
};

/** Australia, keyed by metro. AU_METRO_OF maps each campus city to its metro; a campus city not listed there is treated as a
 * regional town (see generate.ts). */
export const AU_METROS: Record<string, PlaceSeed> = {
  Sydney: { level: 1.5, areas: [['Newtown / Camperdown', 20, 'rail', 'hub'], ['Kensington / Randwick', 25, 'bus', 'township'], ['Strathfield', 35, 'rail', 'quiet']] },
  Melbourne: { level: 1.2, areas: [['Carlton / Parkville', 15, 'rail', 'hub'], ['Clayton', 25, 'rail', 'township'], ['Footscray', 30, 'rail', 'quiet']] },
  Brisbane: { level: 1.0, areas: [['St Lucia', 15, 'bus', 'hub'], ['Toowong', 20, 'bus', 'township'], ['Woolloongabba', 25, 'bus', 'centre']] },
  Perth: { level: 1.05, areas: [['Crawley / Nedlands', 12, 'bus', 'premium'], ['Northbridge', 20, 'bus', 'centre'], ['Bentley', 30, 'bus', 'quiet']] },
  Adelaide: { level: 0.9, areas: [['North Adelaide', 15, 'bus', 'premium'], ['Mawson Lakes', 25, 'rail', 'township'], ['Glenelg', 35, 'rail', 'quiet']] },
  Canberra: { level: 1.1, areas: [['Acton / Turner', 10, 'walk', 'hub'], ['Braddon', 20, 'bus', 'centre'], ['Belconnen', 25, 'bus', 'township']] },
  Hobart: { level: 0.95, areas: [['Sandy Bay', 12, 'bus', 'hub'], ['North Hobart', 15, 'bus', 'centre'], ['Battery Point', 15, 'walk', 'premium']] },
  Darwin: { level: 1.0, areas: [['Casuarina', 10, 'bus', 'hub'], ['Nightcliff', 20, 'bus', 'township'], ['Darwin city', 25, 'bus', 'centre']] },
  'Gold Coast': { level: 1.05, areas: [['Southport', 10, 'bus', 'hub'], ['Robina', 20, 'drive', 'township'], ['Burleigh Heads', 25, 'drive', 'premium']] },
  Newcastle: { level: 0.95, areas: [['Callaghan', 6, 'walk', 'hub'], ['Jesmond', 12, 'bus', 'township'], ['Newcastle West', 25, 'bus', 'centre']] },
  Wollongong: { level: 0.95, areas: [['Keiraville', 10, 'walk', 'hub'], ['Fairy Meadow', 15, 'bus', 'township'], ['Wollongong city', 20, 'bus', 'centre']] },
  Geelong: { level: 0.85, areas: [['Waurn Ponds', 8, 'walk', 'hub'], ['Newtown', 20, 'bus', 'township'], ['Geelong city', 25, 'bus', 'centre']] },
  Toowoomba: { level: 0.75, areas: [['Darling Heights', 8, 'bus', 'hub'], ['Harlaxton', 12, 'bus', 'township'], ['Toowoomba city', 15, 'bus', 'centre']] },
  Townsville: { level: 0.75, areas: [['Douglas', 8, 'bus', 'hub'], ['Pimlico', 15, 'bus', 'township'], ['Townsville city', 20, 'bus', 'centre']] },
  Cairns: { level: 0.85, areas: [['Smithfield', 8, 'bus', 'hub'], ['Edge Hill', 15, 'bus', 'quiet'], ['Cairns North', 20, 'bus', 'centre']] },
};

export const AU_METRO_OF: Record<string, string> = {
  Sydney: 'Sydney', 'North Sydney': 'Sydney', Parramatta: 'Sydney', Bankstown: 'Sydney', Campbelltown: 'Sydney', Penrith: 'Sydney',
  Liverpool: 'Sydney', Hawkesbury: 'Sydney', 'South Western Sydney': 'Sydney',
  Melbourne: 'Melbourne', Parkville: 'Melbourne', Clayton: 'Melbourne', Caulfield: 'Melbourne', Hawthorn: 'Melbourne', Brunswick: 'Melbourne',
  Footscray: 'Melbourne', Bundoora: 'Melbourne', Berwick: 'Melbourne', Croydon: 'Melbourne', Wantirna: 'Melbourne', Werribee: 'Melbourne',
  'St Albans': 'Melbourne', Peninsula: 'Melbourne',
  Brisbane: 'Brisbane', 'South Bank': 'Brisbane', Nathan: 'Brisbane', Springfield: 'Brisbane', Ipswich: 'Brisbane', Logan: 'Brisbane',
  'Moreton Bay': 'Brisbane', Caboolture: 'Brisbane',
  Perth: 'Perth', Joondalup: 'Perth', 'Mount Lawley': 'Perth', Fremantle: 'Perth',
  Adelaide: 'Adelaide', 'Bedford Park': 'Adelaide', Tonsley: 'Adelaide',
  Canberra: 'Canberra', Hobart: 'Hobart', Darwin: 'Darwin', Palmerston: 'Darwin', 'Gold Coast': 'Gold Coast', Newcastle: 'Newcastle',
  Wollongong: 'Wollongong', Geelong: 'Geelong', Toowoomba: 'Toowoomba', Townsville: 'Townsville', Cairns: 'Cairns',
};

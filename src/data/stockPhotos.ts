// Free stock photos for the My Student Life image placeholders (Student Life and Student Accommodation). The files live in
// public/stock/ (resized to about 960px wide) and come from Unsplash, which licenses them for free use (the Unsplash License
// needs no credit; the photographer is credited anyway). They are generic pictures of a kind of place, not photos of any
// particular university.
//
// Each theme has a few photos to choose from, so different universities (and different slides) do not all show the same one.
// A photo can be tagged with the places it actually shows; a slot that knows its place prefers a photo tagged for it.
import type { StockTheme } from '../myStudentLife/stockTheme';

export interface StockPhoto {
  /** Served URL of the local copy. */
  url: string;
  credit: string;
  license: string;
  /** The photo's page on Unsplash. */
  page: string;
  /** CSS object-position used when the photo is cropped to the placeholder frame (default: centred). */
  position?: string;
  /** Places this photo actually shows (a Malaysian state, a UK city or an Australian metro). Untagged photos are generic. */
  tags?: string[];
}

const BASE = `${import.meta.env.BASE_URL}stock/`;
const photo = (file: string, credit: string, page: string, tags: string[] = [], position?: string): StockPhoto => ({
  url: `${BASE}${file}.jpg`,
  credit,
  license: 'Unsplash License',
  page,
  ...(tags.length > 0 ? { tags } : {}),
  ...(position ? { position } : {}),
});

const PHOTOS = {
  'campus-c': photo("campus-c", "Wonderlane", "https://unsplash.com/photos/6zlgM-GUd6I"),
  'campus-bikes': photo("campus-bikes", "Jerome Cha", "https://unsplash.com/photos/iEFWwGDGnko"),
  'campus-grand': photo("campus-grand", "Gary Brewer", "https://unsplash.com/photos/JJSsYBO1aEs"),
  'campus-sunset': photo("campus-sunset", "Camilo Botia", "https://unsplash.com/photos/k4vFDPJoDZk"),
  'library-a': photo("library-a", "Zoshua Colah", "https://unsplash.com/photos/student-studies-at-a-library-with-books-klbApl9mxr0"),
  'library-lights': photo("library-lights", "Janko Ferli\u010d", "https://unsplash.com/photos/photo-of-library-with-turned-on-lights-sfL_QOnmy00"),
  'library-busy': photo("library-busy", "Johan Mouchet", "https://unsplash.com/photos/PjpRF0LhBB8", [], "center 40%"),
  'lecture-hands': photo("lecture-hands", "Vitaly Gariev", "https://unsplash.com/photos/students-raising-hands-in-a-lecture-hall-Z_Z_2-GMD9E"),
  'lecture-talk': photo("lecture-talk", "Vitaly Gariev", "https://unsplash.com/photos/T9yehHSvLL4"),
  'lecture-empty': photo("lecture-empty", "Changbok Ko", "https://unsplash.com/photos/empty-university-lecture-hall-desks-F8t2VGnI47I"),
  'group-a': photo("group-a", "Annie Spratt", "https://unsplash.com/photos/sittin-people-beside-table-inside-room-hCb3lIB8L8E"),
  'group-b': photo("group-b", "Brooke Cagle", "https://unsplash.com/photos/three-people-sitting-in-front-of-table-laughing-together-g1Kr4Ozfoac"),
  'group-c': photo("group-c", "Marvin Meyer", "https://unsplash.com/photos/people-sitting-down-near-table-with-assorted-laptop-computers-SYTO3xs06fU"),
  'coding-a': photo("coding-a", "Christin Hume", "https://unsplash.com/photos/person-sitting-front-of-laptop-mfB1B1s4sMc"),
  'lab-a': photo("lab-a", "Julia Koblitz", "https://unsplash.com/photos/scientist-using-pipette-with-test-tubes-in-lab-RlOAwXt2fEA"),
  'kitchen-b': photo("kitchen-b", "Sweet Life", "https://unsplash.com/photos/a-group-of-people-preparing-food-in-a-kitchen-ANY9TweFHNI"),
  'food-a': photo("food-a", "Kelvin Zyteng", "https://unsplash.com/photos/a-hawker-is-serving-plates-of-rice-dx1P3julnnw"),
  'food-b': photo("food-b", "Kelvin Zyteng", "https://unsplash.com/photos/a-vendor-prepares-food-at-a-busy-street-stall-fCAlGuio2_o"),
  'food-c': photo("food-c", "Kelvin Zyteng", "https://unsplash.com/photos/street-food-stalls-are-bustling-at-night-Qid_DpuV6LU"),
  'nature-a': photo("nature-a", "Polina Koroleva", "https://unsplash.com/photos/a-river-running-through-a-lush-green-forest-kuKJ4tkoyCo"),
  'commute-a': photo("commute-a", "Polina Kuzovkova", "https://unsplash.com/photos/jyCPkC2xSQU", ["Kuala Lumpur", "Selangor", "Putrajaya"]),
  'city-a': photo("city-a", "Daniel Pelaez Duque", "https://unsplash.com/photos/green-and-yellow-tram-on-road-during-daytime-xM9KZlD7dro", ["Melbourne"]),
  'city-b': photo("city-b", "XY YEW", "https://unsplash.com/photos/people-crossing-road-near-yellow-train-PCbpcMAY_ew", ["Melbourne"]),
  'winter-a': photo("winter-a", "Om Kamath", "https://unsplash.com/photos/bare-trees-line-a-snowy-path-towards-brick-building-PgnzWTfnuEI", [], "center 58%"),
  'graduation-a': photo("graduation-a", "Joshua Hoehne", "https://unsplash.com/photos/graduates-in-light-blue-gowns-iggWDxHTAUQ"),
  'uk-terrace': photo("uk-terrace", "Samuel Regan-Asante", "https://unsplash.com/photos/JJSWWpfkkkk"),
  'uk-red-brick': photo("uk-red-brick", "Ben Hadfield", "https://unsplash.com/photos/row-of-brick-houses-with-parked-cars-on-street--AFHeB_vF_g"),
  'uk-mews': photo("uk-mews", "Bruno Martins", "https://unsplash.com/photos/cobblestone-street-in-kynance-mews-london-GkZvxVsHYWw", ["London"], "center 60%"),
  'uk-edinburgh': photo("uk-edinburgh", "Bruno BD", "https://unsplash.com/photos/edinburghs-colorful-victoria-street-with-people-and-historic-architecture-sDDF7C7Uols", ["Edinburgh"], "center 55%"),
  'au-opera': photo("au-opera", "Trace Du monde", "https://unsplash.com/photos/a-city-street-with-cars-parked-on-both-sides-FRpIISYzZOU", ["Sydney"], "center 62%"),
  'au-george': photo("au-george", "Laura Cros", "https://unsplash.com/photos/cyclist-on-pedestrian-street-in-sydney-KtJy7cZV5OQ", ["Sydney"], "center 55%"),
  'au-brisbane': photo("au-brisbane", "Brisbane Local Marketing", "https://unsplash.com/photos/city-skyline-under-clear-blue-sky-during-daytime-RJII3O7CTeo", ["Brisbane"]),
  'au-brisbane-river': photo("au-brisbane-river", "jimmy LIANG", "https://unsplash.com/photos/modern-city-skyline-with-a-river-bridge-and-clear-sky-i_nhFN0OhlQ", ["Brisbane"]),
  'my-jetty': photo("my-jetty", "Steve Douglas", "https://unsplash.com/photos/XoGy_ye1bF8", ["Penang"]),
  'my-kl-tower': photo("my-kl-tower", "Jeffrey Zhang", "https://unsplash.com/photos/a-city-street-with-cars-and-a-tower-in-the-background-OBffTjXlQFU", ["Kuala Lumpur", "Selangor", "Putrajaya"], "center 55%"),
  'my-petaling': photo("my-petaling", "You Le", "https://unsplash.com/photos/a-group-of-people-walking-down-a-street-next-to-tall-buildings-ZUDzjJstqnM", ["Kuala Lumpur", "Selangor", "Putrajaya"]),
  'my-lanterns': photo("my-lanterns", "Marcus Loke", "https://unsplash.com/photos/several-vehicles-park-near-building-jdh5rGkGTXY"),
  'halls-my-hostel': photo("halls-my-hostel", "Loyd Benedict Benedicto", "https://unsplash.com/photos/0xJJ2k72AQs"),
  'halls-my-wood': photo("halls-my-wood", "Nicate Lee", "https://unsplash.com/photos/brown-wooden-bunk-beds-kT-ZyaiwBe0"),
  'halls-my-bunk': photo("halls-my-bunk", "Marcus Loke", "https://unsplash.com/photos/black-metal-bunk-bed-WQJvWU_HZFo"),
  'halls-uk-modern': photo("halls-uk-modern", "Sebastien Devocelle", "https://unsplash.com/photos/brick-building-with-large-windows-against-the-sky-vDMfho22IHA"),
  'halls-uk-lawn': photo("halls-uk-lawn", "Angelica Hasbon", "https://unsplash.com/photos/sunset-over-a-large-brick-building-and-a-grassy-lawn--yUUkGZeiwI"),
  'room-a': photo("room-a", "Gabriel Beaudry", "https://unsplash.com/photos/WuQME0I_oZA"),
  'room-lights': photo("room-lights", "Jonathan Borba", "https://unsplash.com/photos/well-lit-room-wD3dur3v9aE", [], "center 55%"),
  'room-bright': photo("room-bright", "manny PANTOJA", "https://unsplash.com/photos/four-pillows-on-quilted-white-bed-near-blue-door-and-window-with-white-curtain-inside-well-lighted-room-iK3myuWjos4"),
  'room-blue': photo("room-blue", "CHUTTERSNAP", "https://unsplash.com/photos/blue-and-white-bed-sheet-and-black-bed-frame-in-room-ftG8WcHwg7o"),
} as const;

type PhotoKey = keyof typeof PHOTOS;

/** The photos that can stand in for each theme. */
const POOLS: Record<StockTheme, PhotoKey[]> = {
  campus: ['campus-c', 'campus-bikes', 'campus-grand'],
  'campus-street': ['campus-sunset', 'campus-bikes', 'my-lanterns'],
  library: ['library-a', 'library-lights', 'library-busy'],
  'group-study': ['group-a', 'lecture-talk', 'group-b'],
  lecture: ['lecture-hands', 'lecture-talk', 'lecture-empty'],
  lab: ['lab-a'],
  workshop: ['lab-a', 'coding-a'],
  kitchen: ['kitchen-b'],
  studio: ['group-c', 'group-a'],
  society: ['group-b', 'lecture-talk'],
  food: ['food-a', 'food-b', 'food-c'],
  nature: ['nature-a'],
  graduation: ['graduation-a', 'campus-grand'],
  coding: ['coding-a', 'group-c'],
  clinical: ['lab-a'],
  winter: ['winter-a'],
  city: ['city-a', 'city-b', 'commute-a'],
  moving: ['room-bright', 'room-blue', 'room-a'],
  commute: ['commute-a', 'city-b'],
  room: ['room-a', 'room-lights', 'room-bright', 'room-blue'],
  'street-my': ['my-jetty', 'my-kl-tower', 'my-petaling', 'commute-a', 'my-lanterns'],
  'street-uk': ['uk-terrace', 'uk-red-brick', 'uk-mews', 'uk-edinburgh'],
  'street-au': ['au-opera', 'au-george', 'au-brisbane', 'au-brisbane-river', 'city-a', 'city-b'],
  'halls-my': ['halls-my-hostel', 'halls-my-wood', 'halls-my-bunk'],
  'halls-uk': ['halls-uk-modern', 'halls-uk-lawn'],
  'halls-au': ['halls-uk-lawn', 'halls-uk-modern', 'campus-grand'],
};

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * A photo for `theme`, chosen from its pool by `seed` (the same seed always gives the same photo; different seeds spread over the
 * pool). With a `place`, a photo tagged for that place wins; otherwise the generic (untagged) photos are used, so a photo of
 * Sydney is not shown for Perth unless the pool has too few generic ones.
 */
export function stockPhotoFor(theme: StockTheme, seed = '', place?: string): StockPhoto {
  const pool = POOLS[theme].map((key) => PHOTOS[key] as StockPhoto);
  const tagged = place ? pool.filter((p) => p.tags?.includes(place)) : [];
  const generic = pool.filter((p) => !p.tags);
  // A place with no photo of its own gets a generic one, or, when the pool has fewer than two of those, any photo in the pool.
  const candidates = tagged.length > 0 ? tagged : generic.length >= 2 ? generic : pool;
  return candidates[hash(seed) % candidates.length];
}

/**
 * Campus photos shown on a programme card once the student has chosen a university. Keyed by the
 * university's name (the graph institution node name). The files live in public/campus/ and were taken
 * from Wikimedia Commons. `credit` is null for public-domain photos, which need no attribution; the
 * CC BY and CC BY-SA photos keep their photographer credit and licence because those licences require
 * it. Universities with no entry simply show no image.
 */
export interface CampusImage {
  /** Served URL of the local copy. */
  url: string;
  /** Photographer as credited on the source page; null when the photo is public domain (no credit needed). */
  credit: string | null;
  /** Short licence name, e.g. "CC BY-SA 4.0"; null alongside a null credit. */
  license: string | null;
  /** The file's page on Wikimedia Commons; null for photos supplied by Uni Enrol. */
  page: string | null;
  /** CSS object-position used when the photo is cropped to the card banner (default: centred). */
  position?: string;
}

interface CampusImageSource {
  file: string;
  credit: string | null;
  license: string | null;
  page: string | null;
  position?: string;
}

const SOURCES: Record<string, CampusImageSource> = {
  'IMU University': { file: 'campus/imu-university.jpg', credit: null, license: null, page: null, position: 'center 60%' },
  'INTI International University': { file: 'campus/inti-international-university.jpg', credit: null, license: null, page: null, position: 'center 55%' },
  'UNITAR International University': { file: 'campus/unitar-international-university.webp', credit: null, license: null, page: null, position: 'center 35%' },
  'UOW Malaysia (KDU)': { file: 'campus/uow-malaysia-kdu.jpg', credit: null, license: null, page: null },
  'HELP University': { file: 'campus/help-university.jpg', credit: null, license: null, page: null },
  'APU (Asia Pacific University)': { file: 'campus/apu-asia-pacific-university.webp', credit: null, license: null, page: null },
  'Abertay University': { file: 'campus/abertay-university.jpg', credit: 'Bill Harrison', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Abertay_University,_Dundee_-_geograph.org.uk_-_7146467.jpg' },
  'Adelaide University': { file: 'campus/adelaide-university.jpg', credit: 'Yu Chu Chin', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Adelaide_University_Roseworthy_campus_in_May_2026_(DSCF6846).jpg' },
  'Anglia Ruskin University': { file: 'campus/anglia-ruskin-university.jpg', credit: 'BigLew99', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Helmore_Building,_Anglia_Ruskin_University,_Cambridge_Campus.jpg' },
  'Australian Catholic University (ACU)': { file: 'campus/australian-catholic-university-acu.jpg', credit: 'John Robert McPherson', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Australian_Catholic_University_Nudgee_Rd_Banyo_P1010241.jpg' },
  'Birmingham City University': { file: 'campus/birmingham-city-university.jpg', credit: 'Elliott Brown from Birmingham, United Kingdom', license: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Birmingham_City_University_-_Westbourne_Road,_Edgbaston_-_City_South_Campus_-_Lodge_(7817027524).jpg' },
  'CQUniversity': { file: 'campus/cquniversity.jpg', credit: 'RegionalQueenslander', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Building_34_at_CQU.jpg' },
  'Charles Sturt University': { file: 'campus/charles-sturt-university.jpg', credit: 'Content Charles Sturt', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Charles_Sturt_University_Albury-Wodonga_campus.jpg' },
  'Coventry University': { file: 'campus/coventry-university.jpg', credit: 'Oscar Taylor', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Coventry_University_campus_from_HDTI_Building_-_geograph.org.uk_-_8160652.jpg' },
  'Curtin University': { file: 'campus/curtin-university.jpg', credit: 'Orderinchaos', license: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:Curtin_building_208_path.jpg' },
  'Deakin University': { file: 'campus/deakin-university.jpg', credit: 'Bob T', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Deakin_University_Burwood_Campus_Aerial_Panorama.jpg' },
  'Edith Cowan University (ECU)': { file: 'campus/edith-cowan-university-ecu.jpg', credit: 'Orderinchaos', license: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:ECU_City_Campus_2023-11-23.jpg' },
  'Griffith University': { file: 'campus/griffith-university.jpg', credit: 'Kgbo', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Central_Court,_Griffith_University_Logan_Campus_05.jpg' },
  'King\'s College London': { file: 'campus/king-s-college-london.jpg', credit: 'Robert Lamb', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:View_inside_the_King%27s_College_London_Guy%27s_Campus_-_geograph.org.uk_-_6034462.jpg' },
  'Kingston University': { file: 'campus/kingston-university.jpg', credit: 'Dr Neil Clifton', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Kingston_University,_Kingston_Hill_Campus_-_geograph.org.uk_-_3532814.jpg' },
  'La Trobe University': { file: 'campus/la-trobe-university.jpg', credit: 'Nadia.saadatmand', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:La_Trobe_University_-_Melbourne_campus,_Bundoora,_Australia_Oct_2018.jpeg' },
  'Liverpool John Moores University': { file: 'campus/liverpool-john-moores-university.jpg', credit: 'Rept0n1x', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:I_M_Marsh_Campus,_Liverpool_(11).JPG' },
  'London Metropolitan University': { file: 'campus/london-metropolitan-university.jpg', credit: 'Bikeboy', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:London_Metropolitan_University_-_geograph.org.uk_-_7893414.jpg' },
  'London School of Economics': { file: 'campus/london-school-of-economics.jpg', credit: 'Acumen Images', license: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:The_Marshall_Building_Campus,_London_School_of_Economics.jpg' },
  'Macquarie University': { file: 'campus/macquarie-university.jpg', credit: 'Gronk', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Macquarie_University_observatory_2014-04-29.JPG' },
  'Methodist College KL (MCKL)': { file: 'campus/methodist-college-kl-mckl.jpg', credit: '*angys*', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Methodist_College_Kuala_Lumpur_(220116).jpg' },
  'Middlesex University': { file: 'campus/middlesex-university.jpg', credit: 'Editor5807', license: 'CC BY 3.0', page: 'https://commons.wikimedia.org/wiki/File:Middlesex_University_Hendon_Campus_Burroughs_entrance.JPG' },
  'Monash University': { file: 'campus/monash-university.jpg', credit: 'Michael_Rowe', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Monash_University,_Clayton_campus_-_5.jpg' },
  'Monash University Malaysia': { file: 'campus/monash-university-malaysia.webp', credit: null, license: null, page: null },
  'Multimedia University (MMU)': { file: 'campus/multimedia-university-mmu.jpg', credit: '*angys*', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Outdoor_student_terrace_and_branding_wall_at_Multimedia_University_Cyberjaya_(250423).jpg' },
  'Oxford Brookes University': { file: 'campus/oxford-brookes-university.jpg', credit: '-wuppertaler', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:ENG_Oxford_Brookes_Campus_072.jpg' },
  'Queen Mary University of London': { file: 'campus/queen-mary-university-of-london.jpg', credit: 'The wub', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:G.E._Fogg_Building,_Queen_Mary_University_of_London.jpg' },
  'Queen\'s University Belfast': { file: 'campus/queen-s-university-belfast.jpg', credit: 'Eric Jones', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:The_Old_Library_Building_on_the_main_campus_of_Queen%27s_University_-_geograph.org.uk_-_3209344.jpg' },
  'Queensland University of Technology (QUT)': { file: 'campus/queensland-university-of-technology-qut.jpg', credit: 'Kgbo', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Queensland_University_of_Technology,_Kelvin_Grove_campus_03.jpg' },
  'RMIT University': { file: 'campus/rmit-university.jpg', credit: 'Donaldytong', license: 'CC BY 3.0', page: 'https://commons.wikimedia.org/wiki/File:RMIT_University_City_Campus_(Building_4).jpg' },
  'Robert Gordon University': { file: 'campus/robert-gordon-university.jpg', credit: 'Jackofhearts101', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Plaza_at_The_Robert_Gordon_University_1.jpg' },
  'SEGi University': { file: 'campus/segi-university.jpg', credit: null, license: null, page: null },
  'Sunway University': { file: 'campus/sunway-university.jpg', credit: null, license: null, page: null },
  'Swinburne University Sarawak': { file: 'campus/swinburne-university-sarawak.jpg', credit: 'Medelam', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Building_A_of_Swinburne_University_of_Technology_Sarawak_Campus.jpg' },
  'Swinburne University of Technology': { file: 'campus/swinburne-university-of-technology.jpg', credit: 'Aliceinthealice', license: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Swinburne_University_of_Technology_campus_in_Hawthorn,_Victoria,_December_2024_01.jpg' },
  'TAR UMT': { file: 'campus/tar-umt.jpg', credit: 'Aiweny', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:TAR_UMT_Arena_Aerial.jpg' },
  'Taylor\'s University': { file: 'campus/taylor-s-university.jpg', credit: null, license: null, page: null },
  'Torrens University Australia': { file: 'campus/torrens-university-australia.jpg', credit: 'Yu Chu Chin', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Torrens_University_Australia_campus_in_Adelaide,_May_2026_(028A4515).jpg' },
  'UTAR': { file: 'campus/utar/dewan-tun-ling-liong-sik.jpg', credit: null, license: null, page: null },
  'UWE Bristol': { file: 'campus/uwe-bristol.jpg', credit: 'Eirian Evans', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Bower_Ashton_Campus,_UWE_Bristol_-_geograph.org.uk_-_5911294.jpg' },
  'Universiti Kebangsaan Malaysia (UKM)': { file: 'campus/universiti-kebangsaan-malaysia-ukm.jpg', credit: 'CEphoto, Uwe Aranas', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Langkawi_Malaysia_Universiti-Kebangsaan-Malaysia-01.jpg' },
  'Universiti Malaya (UM)': { file: 'campus/universiti-malaya-um.jpg', credit: null, license: null, page: null, position: 'center 55%' },
  'Universiti Putra Malaysia (UPM)': { file: 'campus/universiti-putra-malaysia-upm.jpg', credit: 'Wee Hong', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Anjung_Putra,_UPM.jpg' },
  'Universiti Sains Malaysia (USM)': { file: 'campus/universiti-sains-malaysia-usm.webp', credit: null, license: null, page: null, position: 'center top' },
  'Universiti Teknologi Malaysia (UTM)': { file: 'campus/universiti-teknologi-malaysia-utm.jpg', credit: 'CEphoto, Uwe Aranas', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Kuala_Lumpur_Malaysia_UTM-Campus-Kuala-Lumpur-02.jpg' },
  'Universiti Teknologi PETRONAS': { file: 'campus/utp/campus-at-dusk.jpg', credit: null, license: null, page: null },
  'Universiti Tenaga Nasional (UNITEN)': { file: 'campus/universiti-tenaga-nasional-uniten.jpg', credit: 'Mdzafri', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:UNITEN_Administration_Building.JPG' },
  'University College London': { file: 'campus/university-college-london.jpg', credit: 'Images George Rex', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Marshgate_UCL_East.jpg' },
  'University of Birmingham': { file: 'campus/university-of-birmingham.jpg', credit: 'Rcsprinter123', license: 'CC BY 3.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_Birmingham_campus_from_the_north.jpg' },
  'University of Brighton': { file: 'campus/university-of-brighton.jpg', credit: 'PAUL FARMER', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_Brighton,_Eastbourne_campus,_Hillbrow_-_geograph.org.uk_-_4813665.jpg' },
  'University of Cumbria': { file: 'campus/university-of-cumbria.jpg', credit: 'Mtaylor848', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Ambleside_Campus,_University_of_Cumbria_(28th_April_2019)_001.jpg' },
  'University of Derby': { file: 'campus/university-of-derby.jpg', credit: 'Katelyn Smith', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_Derby,_Campus.jpg' },
  'University of Exeter': { file: 'campus/university-of-exeter.jpg', credit: 'Mr Ignavy', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_Exeter_-_St_Luke%27s_Campus_-_geograph.org.uk_-_7018006.jpg' },
  'University of Greenwich': { file: 'campus/university-of-greenwich.jpg', credit: 'David Anstiss', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Avery_Hill_Campus,_University_of_Greenwich_-_geograph.org.uk_-_2559014.jpg' },
  'University of Hertfordshire': { file: 'campus/university-of-hertfordshire.jpg', credit: 'GualdimG', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_Hertfordshire_de_Havilland_Campus,_Hatfield_01.jpg' },
  'University of Melbourne': { file: 'campus/university-of-melbourne.jpg', credit: 'Canley', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Gatekeeper%27s_Cottage,_University_of_Melbourne.jpg' },
  'University of Notre Dame Australia': { file: 'campus/university-of-notre-dame-australia.jpg', credit: 'Ridiculopathy', license: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:The_University_of_Notre_Dame_Australia,_Broome_Campus_01.jpg' },
  'University of Nottingham Malaysia': { file: 'campus/university-of-nottingham-malaysia.webp', credit: null, license: null, page: null },
  'University of Southampton': { file: 'campus/university-of-southampton.jpg', credit: 'Roger Davies', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Highfield_Campus_at_the_University_of_Southampton_-_geograph.org.uk_-_3168891.jpg' },
  'University of Southern Queensland (UniSQ)': { file: 'campus/university-of-southern-queensland-unisq.jpg', credit: 'Kgbo', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_Southern_Queensland,_Toowoomba_campus,_2024,_04.jpg' },
  'University of Sunderland': { file: 'campus/university-of-sunderland.jpg', credit: 'Komusar', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Living_Lab_at_the_University_of_Sunderland,_City_Campus.jpg' },
  'University of Tasmania (UTAS)': { file: 'campus/university-of-tasmania-utas.jpg', credit: 'TaswegianSchnapps', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Hedberg_Building_Campbell_Street_Hobart_Tasmania_Australia.jpg' },
  'University of the Sunshine Coast (UniSC)': { file: 'campus/university-of-the-sunshine-coast-unisc.jpg', credit: 'Bob Tan', license: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:Aerial_panorama_of_the_Sunshine_Coast_University_campus._2023.jpg' },
  'Western Sydney University': { file: 'campus/western-sydney-university.jpg', credit: 'MDRX', license: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Western_Sydney_University_Milperra_Campus_2020_06.jpg' },
  'Xiamen University Malaysia (XMUM)': { file: 'campus/xiamen-university-malaysia-xmum.jpg', credit: null, license: null, page: null, position: 'center 60%' },
  'University of Cambridge': { file: 'campus/university-of-cambridge.jpg', credit: 'Sandra Humphrey', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:King%27s_College_Chapel,_Cambridge_-_Over_the_Backs_-_geograph.org.uk_-_3999954.jpg' },
  'Durham University': { file: 'campus/durham-university.jpg', credit: 'Benjamin Smith', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Durham_-_Palace_Green.jpg' },
  'University of Edinburgh': { file: 'campus/university-of-edinburgh.jpg', credit: 'Chrysi Chrysochou', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Old_College,_Edinburgh_University.jpg' },
  'University of Manchester': { file: 'campus/university-of-manchester.jpg', credit: 'FJones2123', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:UniversityofManchesterSkyline.jpg' },
  'Newcastle University': { file: 'campus/newcastle-university.jpg', credit: 'Andrew Curtis', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Armstrong_Building,_Newcastle_University_-_geograph.org.uk_-_1761955.jpg' },
  'University of Nottingham': { file: 'campus/university-of-nottingham.jpg', credit: 'mattbuck', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:University_Park_MMB_%C2%AB76_Trent_Building.jpg' },
  'University of Glasgow': { file: 'campus/university-of-glasgow.jpg', credit: 'Diliff', license: 'CC BY 3.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_Glasgow_Gilbert_Scott_Building_-_Feb_2008-2.jpg' },
  'University of Leeds': { file: 'campus/university-of-leeds.jpg', credit: 'Tim Green from Bradford', license: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Parkinson_Building,_Leeds_University,_England-12Sept2010.jpg' },
  'University of Warwick': { file: 'campus/university-of-warwick.jpg', credit: 'Rwendland', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Amphitheatre,_Warwick_University.JPG' },
  'University of York': { file: 'campus/university-of-york.jpg', credit: 'Arian Kriesch', license: 'CC BY 2.5', page: 'https://commons.wikimedia.org/wiki/File:University-of-york_heslington-hall.jpg' },
  'University of Liverpool': { file: 'campus/university-of-liverpool.jpg', credit: 'Rodhullandemu', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Victoria_Building,_University_of_Liverpool_2019.jpg' },
  'University of Sheffield': { file: 'campus/university-of-sheffield.jpg', credit: 'PookieFugglestein', license: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Firth_Court,_Sheffield_Uni.JPG' },
  'University of New England (UNE)': { file: 'campus/university-of-new-england.jpg', credit: null, license: null, page: null },
  'University of Bristol': { file: 'campus/university-of-bristol.jpg', credit: 'Hyspaosines', license: 'CC BY-SA 2.0', page: 'https://commons.wikimedia.org/wiki/File:Wills_Memorial_Building_from_Park_Street,_Bristol_-_April_2025.jpg' },
  'Imperial College London': { file: 'campus/imperial-college-london.jpg', credit: 'Shadowssettle', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:Sherfield_Building,_Queen%27s_Lawn.jpg' },
  'University of West London': { file: 'campus/university-of-west-london.jpg', credit: 'Ethan Doyle White', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:University_of_West_London_Building_in_Ealing.jpg' },
  'Federation University Australia': { file: 'campus/federation-university-australia.jpg', credit: 'Mattinbgn', license: 'CC BY 3.0', page: 'https://commons.wikimedia.org/wiki/File:Ballarat_School_of_Mines_002.JPG' },
};

export const CAMPUS_IMAGES: Record<string, CampusImage> = Object.fromEntries(
  Object.entries(SOURCES).map(([name, s]) => [name, { url: `${import.meta.env.BASE_URL}${s.file}`, credit: s.credit, license: s.license, page: s.page, position: s.position }]),
);

export function campusImageFor(universityName: string | null | undefined): CampusImage | null {
  if (!universityName) return null;
  return CAMPUS_IMAGES[universityName] ?? null;
}

// ---- extra photos for a university -------------------------------------------------------------------------------------------
// Photos supplied by Uni Enrol for a university (no credit needed). The programme card cycles through its main campus photo
// (above) and the photos flagged `card`; the Campus Gallery in Uni + Course Info lists the main photo and all of them.

export interface CampusGalleryPhoto extends CampusImage {
  caption: string;
}

interface GallerySource {
  file: string;
  caption: string;
  /** Also shown on the programme card (up to {@link MAX_CARD_EXTRAS}). */
  card?: boolean;
  /** Shown before the university's older main campus photo, on the card, in the gallery and on My Student Life's first page. */
  first?: boolean;
  position?: string;
  /** For a photo that needs a credit (the default is a Uni Enrol photo, which needs none). */
  credit?: string;
  license?: string;
  page?: string;
}

/** How many of the extra photos the programme card cycles through, after the main campus photo. */
export const MAX_CARD_EXTRAS = 5;

const GALLERY_SOURCES: Record<string, GallerySource[]> = {
  'Anglia Ruskin University': [{ file: 'campus/anglia-ruskin/campus-photo.jpg', caption: 'Campus buildings', card: true, first: true }],
  'Birmingham City University': [{ file: 'campus/bcu/campus-photo.jpg', caption: 'City Centre campus', card: true, first: true }],
  'Coventry University': [{ file: 'campus/coventry/campus-photo.jpg', caption: 'Entrance building', card: true, first: true }],
  'Middlesex University': [{ file: 'campus/middlesex/campus-photo.jpg', caption: 'The Burroughs entrance', card: true, first: true }],
  "Queen's University Belfast": [{ file: 'campus/qub/campus-photo.jpg', caption: 'Lanyon Building', card: true, first: true }],
  'Robert Gordon University': [{ file: 'campus/rgu/campus-photo.jpg', caption: 'Garthdee campus', card: true, first: true }],
  'Teesside University': [{ file: 'campus/teesside/campus-photo.jpg', caption: 'Student Centre', card: true, first: true }],
  'University of Brighton': [{ file: 'campus/brighton/campus-photo.jpg', caption: 'Campus building', card: true, first: true }],
  'Cardiff University': [{ file: 'campus/cardiff/campus-photo.jpg', caption: 'Main Building', card: true, first: true }],
  'University of Lancashire': [{ file: 'campus/uclan/campus-photo.jpg', caption: 'Campus building', card: true, first: true }],
  'University of Oxford': [{ file: 'campus/oxford/campus-photo.jpg', caption: 'The city’s university buildings', card: true, first: true }],
  'Western Sydney University': [
    { file: 'campus/wsu/campus-photo.jpg', caption: 'Parramatta city campus', card: true, first: true },
  ],
  'Victoria University': [
    { file: 'campus/vu/campus-photo.jpg', caption: 'Campus building', card: true, first: true },
  ],
  'University of Wollongong': [
    { file: 'campus/wollongong/campus-photo.jpg', caption: 'Library and campus square', card: true, first: true },
  ],
  'University of Western Australia (UWA)': [
    { file: 'campus/uwa/campus-photo.jpg', caption: 'Winthrop Hall', card: true, first: true },
  ],
  'University of Technology Sydney (UTS)': [
    { file: 'campus/uts/campus-photo.jpg', caption: 'Campus buildings and green', card: true, first: true },
  ],
  'University of Tasmania (UTAS)': [
    { file: 'campus/utas/campus-photo.jpg', caption: 'Marine and Antarctic Studies building', card: true, first: true },
  ],
  'University of Southern Queensland (UniSQ)': [
    { file: 'campus/unisq/campus-photo.jpg', caption: 'Toowoomba campus', card: true, first: true },
  ],
  'Adelaide University': [
    { file: 'campus/adelaide/campus-lawn.jpg', caption: 'Campus lawn', card: true, first: true },
    { file: 'campus/adelaide/mitchell-building.jpg', caption: 'Red-brick campus building', card: true, first: true },
  ],
  'UNSW Sydney': [
    { file: 'campus/unsw/campus-photo.jpg', caption: 'Campus steps and tower', card: true, first: true },
  ],
  'University of Canberra': [
    { file: 'campus/canberra/campus-photo.jpg', caption: 'Campus sign', card: true, first: true },
  ],
  'University of Sydney': [
    { file: 'campus/sydney/campus-photo.jpg', caption: 'The Quadrangle', card: true, first: true },
  ],
  'University of Queensland (UQ)': [
    { file: 'campus/uq/campus-photo.jpg', caption: 'Forgan Smith Building', card: true, first: true },
  ],
  'University of Newcastle': [
    { file: 'campus/newcastle-au/campus-photo.jpg', caption: 'Campus courtyard', card: true, first: true },
  ],
  'University of Melbourne': [
    { file: 'campus/melbourne/campus-photo.jpg', caption: 'Clock tower', card: true, first: true },
  ],
  'Swinburne University of Technology': [
    { file: 'campus/swinburne/campus-photo.jpg', caption: 'City campus', card: true, first: true },
  ],
  'RMIT University': [
    { file: 'campus/rmit/campus-photo.jpg', caption: 'Swanston Street building', card: true, first: true },
  ],
  'Queensland University of Technology (QUT)': [{ file: 'campus/qut/campus-photo.jpg', caption: 'Gardens Theatre at dusk', card: true, first: true }],
  'Murdoch University': [{ file: 'campus/murdoch/campus-photo.jpg', caption: 'Student centre building', card: true, first: true }],
  'Monash University': [{ file: 'campus/monash/campus-photo.jpg', caption: 'Learning and Teaching building', card: true, first: true }],
  'Macquarie University': [{ file: 'campus/macquarie/campus-photo.jpg', caption: 'Campus buildings', card: true, first: true }],
  'La Trobe University': [{ file: 'campus/latrobe/campus-photo.jpg', caption: 'Shepparton campus', card: true, first: true }],
  'James Cook University (JCU)': [{ file: 'campus/jcu/campus-photo.jpg', caption: 'Townsville City campus', card: true, first: true }],
  'Griffith University': [{ file: 'campus/griffith/campus-photo.jpg', caption: 'Campus lawn and building', card: true, first: true }],
  'Flinders University': [{ file: 'campus/flinders/campus-photo.jpg', caption: 'Student hub at dusk', card: true, first: true }],
  'Edith Cowan University (ECU)': [{ file: 'campus/ecu/campus-photo.jpg', caption: 'ECU City (artist’s impression)', card: true, first: true }],
  'Deakin University': [{ file: 'campus/deakin/campus-photo.jpg', caption: 'Deakin building', card: true, first: true }],
  'Charles Darwin University (CDU)': [{ file: 'campus/cdu/campus-photo.jpg', caption: 'Campus tower', card: true, first: true }],
  'CQUniversity': [{ file: 'campus/cqu/campus-photo.jpg', caption: 'Bundaberg campus', card: true, first: true }],
  'Bond University': [{ file: 'campus/bond/campus-photo.jpg', caption: 'Campus courtyard', card: true, first: true }],
  'Australian National University (ANU)': [{ file: 'campus/anu/campus-photo.jpg', caption: 'John Curtin School of Medical Research', card: true, first: true }],
  'Australian Catholic University (ACU)': [{ file: 'campus/acu/campus-photo.jpg', caption: 'Campus tower and cloisters', card: true, first: true }],
  'Swinburne University Sarawak': [
    { file: 'campus/swinburne-sarawak/campus-towers.jpg', caption: 'Campus towers', card: true },
    { file: 'campus/swinburne-sarawak/campus-from-field.jpg', caption: 'Campus from the field', card: true },
  ],
  'UTAR': [
    {
      file: 'campus/utar.jpg',
      caption: 'Grand Hall',
      card: true,
      credit: 'Jason Thien from Kota Kinabalu, Malaysia',
      license: 'CC BY 2.0',
      page: 'https://commons.wikimedia.org/wiki/File:Tun_Dr._Ling_Liong_Sik_Hall_(UTAR%27s_Grand_Hall).jpg',
    },
  ],
  'Universiti Teknologi PETRONAS': [
    {
      file: 'campus/universiti-teknologi-petronas.jpg',
      caption: 'Campus view',
      card: true,
      credit: 'Hudaradz',
      license: 'CC BY-SA 4.0',
      page: 'https://commons.wikimedia.org/wiki/File:Utp.jpg',
    },
  ],
  'TAR UMT': [
    { file: 'campus/tarumt/bangunan-tun-tan-siew-sin.jpg', caption: 'Bangunan Tun Tan Siew Sin', card: true },
    { file: 'campus/tarumt/arena.jpg', caption: 'Arena', card: true },
    { file: 'campus/tarumt/campus-gate.jpg', caption: 'Campus gate', card: true },
    { file: 'campus/tarumt/students-under-trees.jpg', caption: 'Students on the Kuala Lumpur campus', card: true },
  ],
  'UOW Malaysia (KDU)': [
    { file: 'campus/uow/campus-entrance.jpg', caption: 'Campus entrance', card: true },
    { file: 'campus/uow/aerial-view.jpg', caption: 'Aerial view', card: true },
    { file: 'campus/uow/campus-and-sports-court.jpg', caption: 'Campus and sports court', card: true },
  ],
  'University of Southampton Malaysia': [
    { file: 'campus/southampton/campus-building.jpg', caption: 'Campus building', card: true },
    { file: 'campus/southampton/campus-at-sunrise.jpg', caption: 'Campus at sunrise', card: true },
    { file: 'campus/southampton/electronics-lab.jpg', caption: 'Electronics lab' },
    { file: 'campus/southampton/wind-tunnel-lab.jpg', caption: 'Wind tunnel lab' },
  ],
  'University of Reading Malaysia': [
    { file: 'campus/reading/campus-aerial.jpg', caption: 'Campus from above', card: true },
    { file: 'campus/reading/campus-building.jpg', caption: 'Campus building', card: true },
  ],
  'Universiti Tenaga Nasional (UNITEN)': [
    { file: 'campus/uniten/main-gate.jpg', caption: 'Main gate', card: true },
    { file: 'campus/uniten/wisma-sultan-ahmad-shah.jpg', caption: 'Wisma Sultan Ahmad Shah', card: true },
  ],
  'University of Nottingham Malaysia': [
    { file: 'campus/nottingham/trent-building.jpg', caption: 'Trent Building', card: true },
    { file: 'campus/nottingham/campus-sign.jpg', caption: 'Campus sign', card: true },
  ],
  'Xiamen University Malaysia (XMUM)': [
    { file: 'campus/xmum/lake-and-bridge.jpg', caption: 'Lake and bridge', card: true },
    { file: 'campus/xmum/academic-atrium.jpg', caption: 'Academic building atrium', card: true },
    { file: 'campus/xmum/lecture-hall.jpg', caption: 'Lecture hall', card: true },
    { file: 'campus/xmum/library-study-area.jpg', caption: 'Library study area', card: true },
    { file: 'campus/xmum/swimming-pool.jpg', caption: 'Swimming pool', card: true },
    { file: 'campus/xmum/gym.jpg', caption: 'Gym' },
    { file: 'campus/xmum/sports-hall.jpg', caption: 'Sports hall' },
    { file: 'campus/xmum/campus-supermarket.jpg', caption: 'Campus supermarket' },
  ],
  'UNITAR International University': [
    { file: 'campus/unitar/tower-aerial.jpg', caption: 'UNITAR tower', card: true },
    { file: 'campus/unitar/tower-render.jpg', caption: 'Campus tower (artist’s impression)', card: true },
  ],
  'Universiti Malaya (UM)': [
    { file: 'campus/um/dewan-tunku-canselor.jpg', caption: 'Dewan Tunku Canselor', card: true },
    { file: 'campus/um/malaya-business-building.jpg', caption: 'Malaya Business building', card: true },
  ],
  'Sunway University': [
    { file: 'campus/sunway/campus-sunset.jpg', caption: 'Campus at sunset', card: true },
    { file: 'campus/sunway/students-at-entrance.jpg', caption: 'Students at the entrance', card: true },
  ],
  "Taylor's University": [
    { file: 'campus/taylors/taylors-sign.jpg', caption: "Taylor's sign", card: true },
    { file: 'campus/taylors/campus-buildings.jpg', caption: 'Campus buildings', card: true },
    { file: 'campus/taylors/campus-steps.jpg', caption: 'Campus steps', card: true },
    { file: 'campus/taylors/library.jpg', caption: 'Library', card: true },
    { file: 'campus/taylors/computer-lab.jpg', caption: 'Computer lab', card: true },
    { file: 'campus/taylors/moot-court.jpg', caption: 'Moot court' },
    { file: 'campus/taylors/food-science-lab.jpg', caption: 'Food science lab' },
    { file: 'campus/taylors/seminar-room.jpg', caption: 'Seminar room' },
    { file: 'campus/taylors/art-studio.jpg', caption: 'Art studio' },
    { file: 'campus/taylors/basketball-court.jpg', caption: 'Basketball court' },
    { file: 'campus/taylors/photography-gallery.jpg', caption: 'Photography gallery' },
    { file: 'campus/taylors/culinary-kitchen.jpg', caption: 'Culinary kitchen' },
    { file: 'campus/taylors/design-workshop.jpg', caption: 'Design workshop' },
    { file: 'campus/taylors/audio-studio.jpg', caption: 'Audio studio' },
    { file: 'campus/taylors/anatomy-lab.jpg', caption: 'Anatomy lab' },
    { file: 'campus/taylors/online-learning.jpg', caption: 'Online learning' },
  ],
  'INTI International University': [
    { file: 'campus/inti/campus-at-dusk.jpg', caption: 'Campus at dusk', card: true },
    { file: 'campus/inti/college-subang-building.jpg', caption: 'INTI International College Subang', card: true },
  ],
  'Raffles University': [
    { file: 'campus/raffles/campus-building.jpg', caption: 'Campus building', card: true },
    { file: 'campus/raffles/medini-building.jpg', caption: 'Raffles University building', card: true },
    { file: 'campus/raffles/block-a.jpg', caption: 'Block A', card: true },
    { file: 'campus/raffles/students.jpg', caption: 'Students at Raffles University', card: true },
    { file: 'campus/raffles/reception.jpg', caption: 'Student reception' },
    { file: 'campus/raffles/convocation.jpg', caption: 'Convocation' },
  ],
  'Monash University Malaysia': [
    { file: 'campus/monash-malaysia/campus-at-dusk.jpg', caption: 'Campus at dusk', card: true },
    { file: 'campus/monash-malaysia/campus-building.jpg', caption: 'Campus building', card: true },
    { file: 'campus/monash-malaysia/library.jpg', caption: 'Library and study space', card: true },
    { file: 'campus/monash-malaysia/classroom.jpg', caption: 'Classroom', card: true },
    { file: 'campus/monash-malaysia/immersive-learning.jpg', caption: 'Immersive learning', card: true },
    { file: 'campus/monash-malaysia/study-area.jpg', caption: 'Study area' },
  ],
  'Multimedia University (MMU)': [
    { file: 'campus/mmu/campus-aerial.jpg', caption: 'Campus from above', card: true },
    { file: 'campus/mmu/campus-event.jpg', caption: 'Campus event', card: true },
  ],
  'Methodist College KL (MCKL)': [{ file: 'campus/mckl/campus-building.jpg', caption: 'College building', card: true }],
  'SEGi University': [
    { file: 'campus/segi/students-on-lawn.jpg', caption: 'Students on the lawn', card: true },
    { file: 'campus/segi/segi-college-building.jpg', caption: 'SEGi College building', card: true },
    { file: 'campus/segi/segi-college-artist-impression.webp', caption: 'SEGi College (artist\'s impression)', card: true },
  ],
  'IMU University': [
    { file: 'campus/imu/students-at-imu.jpg', caption: 'Students at IMU', card: true },
    { file: 'campus/imu/campus-blue-sky.jpg', caption: 'Campus building', card: true },
    { file: 'campus/imu/campus-facade.jpg', caption: 'Campus façade', card: true },
  ],
  'Heriot-Watt University Malaysia': [
    { file: 'campus/heriot-watt/aerial-view.jpg', caption: 'Aerial view', card: true },
    { file: 'campus/heriot-watt/lakeside-campus.jpg', caption: 'Lakeside campus', card: true },
    { file: 'campus/heriot-watt/campus-building.jpg', caption: 'Campus building', card: true },
    { file: 'campus/heriot-watt/students.jpg', caption: 'Students on campus', card: true },
  ],
  'HELP University': [
    { file: 'campus/help/aerial-view.jpg', caption: 'Aerial view', card: true },
    { file: 'campus/help/campus-at-dusk.jpg', caption: 'Campus at dusk', card: true },
  ],
  'Curtin University Malaysia': [
    { file: 'campus/curtin-malaysia/campus-entrance.jpg', caption: 'Campus entrance', card: true },
    { file: 'campus/curtin-malaysia/entrance-sign.jpg', caption: 'Entrance sign', card: true },
  ],
  'APU (Asia Pacific University)': [
    { file: 'campus/apu/aerial-view.jpg', caption: 'Aerial view', card: true },
    { file: 'campus/apu/centre-point-atrium.jpg', caption: 'Centre Point atrium', card: true },
    { file: 'campus/apu/atrium-walkway.jpg', caption: 'Atrium walkways', card: true },
    { file: 'campus/apu/building-exterior.jpg', caption: 'Campus building', card: true },
    { file: 'campus/apu/student-lounge.jpg', caption: 'Student lounge', card: true },
    { file: 'campus/apu/student-steps.jpg', caption: 'Student steps' },
    { file: 'campus/apu/lecture-theatre.jpg', caption: 'Lecture theatre' },
    { file: 'campus/apu/computer-lab.jpg', caption: 'Computer lab' },
    { file: 'campus/apu/food-court.jpg', caption: 'Food court' },
  ],
};

const toPhoto = (s: GallerySource): CampusGalleryPhoto => ({
  url: `${import.meta.env.BASE_URL}${s.file}`,
  credit: s.credit ?? null,
  license: s.license ?? null,
  page: s.page ?? null,
  caption: s.caption,
  ...(s.position ? { position: s.position } : {}),
});

/** The photos in showing order: any flagged `first`, then the main campus photo (when there is one), then the rest. */
function orderedPhotos(universityName: string): { main: CampusImage | null; leading: CampusGalleryPhoto[]; rest: GallerySource[] } {
  const extras = GALLERY_SOURCES[universityName] ?? [];
  return {
    main: campusImageFor(universityName),
    leading: extras.filter((e) => e.first).map(toPhoto),
    rest: extras.filter((e) => !e.first),
  };
}

/** Every photo for the Campus Gallery, in showing order. A photo that leads pushes the older main photo to second place. Empty when
 * the university has no extras. */
export function campusGalleryFor(universityName: string | null | undefined): CampusGalleryPhoto[] {
  if (!universityName || !GALLERY_SOURCES[universityName]) return [];
  const { main, leading, rest } = orderedPhotos(universityName);
  const mainPhoto = main ? [{ ...main, caption: leading.length > 0 ? 'Campus view' : 'Main campus' }] : [];
  return [...leading, ...mainPhoto, ...rest.map(toPhoto)];
}

/** The photos the programme card cycles through, in showing order: leading photos, the main campus photo (when there is one), then
 * up to five of the other extras flagged for the card. Empty when the university has none. */
export function campusCardImagesFor(universityName: string | null | undefined): CampusImage[] {
  if (!universityName) return [];
  const { main, leading, rest } = orderedPhotos(universityName);
  return [...leading, ...(main ? [main] : []), ...rest.filter((e) => e.card).slice(0, MAX_CARD_EXTRAS).map(toPhoto)];
}

/** The one photo that stands for a university where only a single picture fits (the first page of My Student Life). */
export function campusHeroImageFor(universityName: string | null | undefined): CampusImage | null {
  return campusCardImagesFor(universityName)[0] ?? null;
}

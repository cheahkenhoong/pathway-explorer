import { describe, expect, it } from 'vitest';
import { MAX_CARD_EXTRAS, campusCardImagesFor, campusGalleryFor, campusHeroImageFor, campusImageFor } from './campusImages';

// The saved files, found by Vite at build/test time.
const SAVED = new Set(Object.keys(import.meta.glob('../../public/campus/**/*.{jpg,webp}')).map((p) => p.replace('../../public/', '')));

describe('campus photos', () => {
  it('gives a university with extras a card set (main photo plus up to five) and a fuller gallery', () => {
    const name = 'APU (Asia Pacific University)';
    const card = campusCardImagesFor(name);
    const gallery = campusGalleryFor(name);
    expect(card[0]).toEqual(campusImageFor(name));
    expect(card).toHaveLength(1 + MAX_CARD_EXTRAS);
    expect(gallery.length).toBeGreaterThan(card.length);
    expect(gallery[0].caption).toBe('Main campus');
    expect(new Set(gallery.map((p) => p.url)).size).toBe(gallery.length);
  });

  it('points every extra photo at a saved file', () => {
    for (const photo of campusGalleryFor('APU (Asia Pacific University)')) {
      const file = photo.url.replace(import.meta.env.BASE_URL, '');
      expect(SAVED.has(file), file).toBe(true);
    }
  });

  it('shows a university that has extras but no main photo, from its extras alone', () => {
    for (const name of ['Heriot-Watt University Malaysia', 'Curtin University Malaysia', 'Raffles University', 'University of Reading Malaysia']) {
      expect(campusImageFor(name), name).toBeNull();
      expect(campusCardImagesFor(name).length, name).toBeGreaterThan(0);
      expect(campusGalleryFor(name)[0].caption, name).not.toBe('Main campus');
      expect(campusHeroImageFor(name), name).toEqual(campusCardImagesFor(name)[0]);
    }
  });

  it('points every extra photo of every university at a saved file', () => {
    for (const name of ['IMU University', 'Heriot-Watt University Malaysia', 'HELP University', 'Curtin University Malaysia', 'INTI International University', 'Raffles University', 'Monash University Malaysia', 'Multimedia University (MMU)', 'Methodist College KL (MCKL)', "Taylor's University", 'UNITAR International University', 'Universiti Malaya (UM)', 'Sunway University', 'Xiamen University Malaysia (XMUM)', 'UOW Malaysia (KDU)', 'University of Southampton Malaysia', 'University of Reading Malaysia', 'Universiti Tenaga Nasional (UNITEN)', 'University of Nottingham Malaysia', 'Swinburne University Sarawak', 'UTAR', 'Universiti Teknologi PETRONAS', 'TAR UMT', 'Queensland University of Technology (QUT)', 'Murdoch University', 'Monash University', 'Macquarie University', 'La Trobe University', 'James Cook University (JCU)', 'Griffith University', 'Flinders University', 'Edith Cowan University (ECU)', 'Deakin University', 'Charles Darwin University (CDU)', 'CQUniversity', 'Bond University', 'Australian National University (ANU)', 'Australian Catholic University (ACU)', 'Anglia Ruskin University', 'Birmingham City University', 'Coventry University', 'Middlesex University', "Queen's University Belfast", 'Robert Gordon University', 'Teesside University', 'University of Brighton', 'Cardiff University', 'University of Lancashire', 'University of Oxford', 'Western Sydney University', 'Victoria University', 'University of Wollongong', 'University of Western Australia (UWA)', 'University of Technology Sydney (UTS)', 'University of Tasmania (UTAS)', 'University of Southern Queensland (UniSQ)', 'Adelaide University', 'UNSW Sydney', 'University of Canberra', 'University of Sydney', 'University of Queensland (UQ)', 'University of Newcastle', 'University of Melbourne', 'Swinburne University of Technology', 'RMIT University']) {
      for (const photo of campusGalleryFor(name)) {
        const file = photo.url.replace(import.meta.env.BASE_URL, '');
        expect(SAVED.has(file), file).toBe(true);
      }
    }
  });

  it('puts a photo flagged first ahead of the older main photo, which moves to second', () => {
    const name = 'Deakin University';
    const main = campusImageFor(name)!;
    const card = campusCardImagesFor(name);
    expect(card[0].url).toMatch(/campus\/deakin\/campus-photo\.jpg$/);
    expect(card[1]).toEqual(main);
    const gallery = campusGalleryFor(name);
    expect(gallery.map((p) => p.url)).toEqual(card.map((p) => p.url));
    expect(gallery[1].caption).toBe('Campus view');
    expect(campusHeroImageFor(name)).toEqual(card[0]);
  });

  it('keeps a single-photo university to one card photo and no gallery, and handles no name', () => {
    expect(campusCardImagesFor('Abertay University')).toHaveLength(1);
    expect(campusGalleryFor('Abertay University')).toEqual([]);
    expect(campusCardImagesFor(null)).toEqual([]);
    expect(campusCardImagesFor('Some Unlisted University')).toEqual([]);
  });
});

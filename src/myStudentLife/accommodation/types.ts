// =============================================================================
// STUDENT ACCOMMODATION — SIMULATED
// =============================================================================
// Every figure and description in this folder is invented for the prototype: plausible, area-level and internally consistent,
// but not real listings, prices or university housing facts. The screens say so.
// =============================================================================

export type AccommodationCountry = 'MY' | 'UK' | 'AU';

export interface RentRange {
  min: number;
  max: number;
}

export interface RentalArea {
  name: string;
  /** e.g. "12 min by train" */
  travel: string;
  vibe: string;
  /** Per month, in the destination's currency. */
  sharedRoom: RentRange;
  privateRoom: RentRange;
  studio: RentRange;
}

export interface RoomOption {
  type: string;
  monthly: RentRange;
  note: string;
}

export interface UniAccommodation {
  universityName: string;
  country: AccommodationCountry;
  city: string;
  region: string;
  /** What a stock photo of this place is tagged with: the state (Malaysia), city (UK) or metro (Australia). */
  photoPlace: string;
  currency: 'MYR' | 'GBP' | 'AUD';
  symbol: string;
  /** Local currency -> MYR, for the "about RM…" figures. */
  toMyr: number;
  headline: string;
  /** All-in monthly living cost (a room on campus plus food, travel and extras). */
  monthlyBudget: RentRange;
  onCampus: {
    name: string;
    availability: string;
    rooms: RoomOption[];
    notes: string[];
  };
  areas: RentalArea[];
  moveIn: {
    deposit: string;
    bills: string;
    transport: string;
    contract: string;
    howToFind: string[];
    tips: string[];
    scamWarning: string;
  };
}

/** One university on the student's pathway, with what we know of where it is. `info` is null when its location is not known
 * (a university typed in by hand). */
export interface AccommodationSection {
  key: string;
  universityName: string;
  info: UniAccommodation | null;
}

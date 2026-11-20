/**
 * Typed re-exports of src/pathway-data/*.json — the single place that casts the loosely-typed
 * JSON imports into the engines/types.ts shapes. Import as-is, never mutate (CLAUDE.md).
 */
import universitiesJson from '../pathway-data/universities.json';
import fieldsJson from '../pathway-data/fields.json';
import feesJson from '../pathway-data/fees.json';
import entryRulesJson from '../pathway-data/entry_rules.json';
import scholarshipsJson from '../pathway-data/scholarships.json';
import preuProgrammesJson from '../pathway-data/preu_programmes.json';
import durationsJson from '../pathway-data/durations.json';
import manifestJson from '../pathway-data/manifest.json';
import ptptnJson from '../pathway-data/ptptn.json';
import demoSubjectRankingsJson from '../pathway-data/demoSubjectRankings.json';
import type {
  DemoSubjectRankings,
  Durations,
  EntryRules,
  FeesMatrix,
  Field,
  Manifest,
  PreuProgrammes,
  PtptnData,
  Scholarships,
  University,
} from '../engines/types';

export const universities = universitiesJson as unknown as University[];
export const fields = fieldsJson as unknown as Field[];
export const fees = feesJson as unknown as FeesMatrix;
export const entryRules = entryRulesJson as unknown as EntryRules;
export const scholarships = scholarshipsJson as unknown as Scholarships;
export const preuProgrammes = preuProgrammesJson as unknown as PreuProgrammes;
export const durations = durationsJson as unknown as Durations;
export const manifest = manifestJson as unknown as Manifest;
export const ptptnData = ptptnJson as unknown as PtptnData;
export const demoSubjectRankings = demoSubjectRankingsJson as unknown as DemoSubjectRankings;

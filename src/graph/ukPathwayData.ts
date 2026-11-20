/**
 * Typed re-exports of src/pathway-data/uk/*.json — mirrors graph/pathwayData.ts's pattern for
 * the Malaysia dataset. Import as-is, never mutate.
 */
import universitiesJson from '../pathway-data/uk/universities.json';
import fieldsJson from '../pathway-data/uk/fields.json';
import feesJson from '../pathway-data/uk/fees.json';
import foundationJson from '../pathway-data/uk/foundation.json';
import postgraduateJson from '../pathway-data/uk/postgraduate.json';
import entryRulesJson from '../pathway-data/uk/entry_rules.json';
import scholarshipsJson from '../pathway-data/uk/scholarships.json';
import manifestJson from '../pathway-data/uk/manifest.json';
import type {
  UkEntryRules,
  UkFeesMatrix,
  UkField,
  UkFoundationMatrix,
  UkManifest,
  UkPostgraduateMatrix,
  UkScholarships,
  UkUniversity,
} from '../engines/types';

export const ukUniversities = universitiesJson as unknown as UkUniversity[];
export const ukFields = fieldsJson as unknown as UkField[];
export const ukFees = feesJson as unknown as UkFeesMatrix;
export const ukFoundation = foundationJson as unknown as UkFoundationMatrix;
export const ukPostgraduate = postgraduateJson as unknown as UkPostgraduateMatrix;
export const ukEntryRules = entryRulesJson as unknown as UkEntryRules;
export const ukScholarships = scholarshipsJson as unknown as UkScholarships;
export const ukManifest = manifestJson as unknown as UkManifest;

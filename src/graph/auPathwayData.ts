/**
 * Typed re-exports of src/pathway-data/au/*.json — mirrors graph/ukPathwayData.ts's pattern for
 * the UK dataset. Import as-is, never mutate.
 */
import universitiesJson from '../pathway-data/au/universities.json';
import fieldsJson from '../pathway-data/au/fields.json';
import feesJson from '../pathway-data/au/fees.json';
import foundationJson from '../pathway-data/au/foundation.json';
import postgraduateJson from '../pathway-data/au/postgraduate.json';
import entryRulesJson from '../pathway-data/au/entry_rules.json';
import scholarshipsJson from '../pathway-data/au/scholarships.json';
import manifestJson from '../pathway-data/au/manifest.json';
import type {
  AuEntryRules,
  AuFeesMatrix,
  AuField,
  AuFoundationMatrix,
  AuManifest,
  AuPostgraduateMatrix,
  AuScholarships,
  AuUniversity,
} from '../engines/types';

export const auUniversities = universitiesJson as unknown as AuUniversity[];
export const auFields = fieldsJson as unknown as AuField[];
export const auFees = feesJson as unknown as AuFeesMatrix;
export const auFoundation = foundationJson as unknown as AuFoundationMatrix;
export const auPostgraduate = postgraduateJson as unknown as AuPostgraduateMatrix;
export const auEntryRules = entryRulesJson as unknown as AuEntryRules;
export const auScholarships = scholarshipsJson as unknown as AuScholarships;
export const auManifest = manifestJson as unknown as AuManifest;

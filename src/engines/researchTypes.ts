/**
 * Types mirroring src/pathway-data/research/*.json exactly — extracted from
 * Uni_Enrol_Pathway_Eligibility_Research_Master_2026.xlsx (616 field × qualifying-programme
 * rows, sourced to real regulators: MMC, MDC, Pharmacy Board Malaysia, DVS, MQA programme
 * standards). See src/graph/researchData.ts for typed re-exports and
 * src/eligibility/researchParser.ts for how the free-text columns below become checkable logic.
 */

export type MasterRuleStage = 'High School → Pre-U / Diploma' | 'Pre-U / Diploma → Degree';

export type MasterRuleStatus =
  | 'FIELD STANDARD'
  | 'GENERAL + FIELD GATE'
  | 'PATHWAY + FUTURE DEGREE GATE'
  | 'PROFESSIONAL / EXACT';

/** One (field, qualifying programme) row from 01_Master_616_Rules. */
export interface MasterRuleRow {
  field: string;
  programme: string;
  stage: MasterRuleStage;
  minimumOverall: string;
  prerequisiteSubjects: string;
  status: MasterRuleStatus;
  sourceLayer: string;
  notes: string;
}

/** One field's SPM/IGCSE/IB MYP subject-preservation gate from 02_Secondary_Pathway_Gates —
 * "what subjects to keep at the secondary stage so this field stays viable later", not a hard
 * admission floor (SPM/IGCSE don't gate degree entry directly; the Pre-U/Diploma stage does). */
export interface SecondaryPathwayGateRow {
  field: string;
  spm: string;
  igcse: string;
  ibMyp: string;
  purpose: string;
}

/** One qualification's real grading scale/capture model from 03_Qualification_Scoring —
 * reference data (used to validate/extend resultInputKind.ts's grade scales), not evaluated at
 * runtime by the parser/evaluator directly. */
export interface QualificationScoringRow {
  qualification: string;
  overallScore: string;
  subjectScale: string;
  capture: string;
  engineNote: string;
}

/**
 * A structured, checkable requirement — the parsed form of a MasterRuleRow's `minimumOverall`
 * or `prerequisiteSubjects` text (see researchParser.ts). Mirrors the workbook's own
 * `RequirementCondition` sketch in 06_Data_Model: subjects and aggregate scores are leaves;
 * 'and'/'or' nodes compose them into the tree the researcher's prose actually describes (e.g.
 * "Biology + Chemistry + Physics OR Mathematics" → and[Biology, Chemistry, or[Physics, Maths]]).
 */
export type RequirementCondition =
  | { kind: 'subject'; subject: string; minGrade?: string }
  | { kind: 'aggregate'; scoringKind: 'cgpa' | 'points' | 'percent' | 'band' | 'count' | 'atar'; threshold: string; label: string }
  | { kind: 'and'; children: RequirementCondition[] }
  | { kind: 'or'; children: RequirementCondition[] };

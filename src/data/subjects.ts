/**
 * Canonical subject names, one list per qualification — SPM/IGCSE/IB MYP/A-Level/AUSMAT/
 * SACE/CIMP/MUFY/IBDP/UEC/STPM don't share a curriculum, so they don't share a subject list
 * either (see resultInputKind.ts's subjectListFor). Fixed lists (rather than free text) are
 * required for correctness: eligibility rules match subjects by exact/aliased name, so a typo
 * like "Bahsa Melayu" would silently fail to match "Bahasa Melayu" and the compulsory-subject
 * gate would never trigger.
 *
 * SPM/IGCSE/A-Level/AUSMAT/SACE/CIMP/MUFY/IBDP/UEC/STPM are extracted (not hand-typed) from
 * Qualification_Subjects_and_Scoring_Master_2026_v2.xlsx via
 * scripts run against src/pathway-data/research/subjects/*.json (one file per qualification) —
 * see that directory's json for the raw sourced list. SPM's and STPM's sheets list subjects in
 * Malay; the extraction script translates the ones with an established English name already used
 * in this app (Matematik -> Mathematics, Biologi -> Biology, ...) and keeps the rest (language/
 * religious/vocational electives with no existing English convention here) as sourced.
 *
 * IB MYP is deliberately NOT sourced from that workbook: its own MYP sheet only lists the 8 broad
 * subject GROUPS (e.g. "Sciences"), not the individual Biology/Chemistry/Physics subjects upper-
 * MYP schools actually offer — using it would regress the more useful, already-correct per-
 * science split below (confirmed with the user earlier this project).
 */
import spmSubjects from '../pathway-data/research/subjects/spm.json';
import igcseSubjects from '../pathway-data/research/subjects/igcse.json';
import aLevelSubjects from '../pathway-data/research/subjects/a_level.json';
import ausmatSubjects from '../pathway-data/research/subjects/ausmat.json';
import saceSubjects from '../pathway-data/research/subjects/sace.json';
import cimpSubjects from '../pathway-data/research/subjects/cimp.json';
import mufySubjects from '../pathway-data/research/subjects/mufy.json';
import ibdpSubjects from '../pathway-data/research/subjects/ibdp.json';
import uecSubjects from '../pathway-data/research/subjects/uec.json';
import stpmSubjects from '../pathway-data/research/subjects/stpm.json';

/** SPM's real subjects (Malaysia's national secondary curriculum). */
export const SUBJECTS: string[] = spmSubjects;

/** Real Cambridge IGCSE subjects. */
export const IGCSE_SUBJECTS: string[] = igcseSubjects;

/** IB MYP's real subject groups. The three sciences are commonly offered as distinct subjects in
 * upper MYP years (MYP4-5) at schools preparing students for DP — that's what lets an MYP-track
 * student demonstrate the same Biology/Chemistry/Physics/Mathematics/English prerequisites SPM/
 * IGCSE students show (see engines/eligibility.ts's checkMypFloor), rather than one undifferentiated
 * "Sciences" grade. */
export const MYP_SUBJECTS: string[] = [
  'English',
  'Language Acquisition',
  'Individuals and Societies',
  'Mathematics',
  'Biology',
  'Chemistry',
  'Physics',
  'Arts',
  'Physical and Health Education',
  'Design',
];

/** Real Cambridge A-Level subjects. */
export const ALEVEL_SUBJECTS: string[] = aLevelSubjects;

/** Real AUSMAT (WACE/SCSA) subjects. */
export const AUSMAT_SUBJECTS: string[] = ausmatSubjects;

/** Real SACE subjects. */
export const SACE_SUBJECTS: string[] = saceSubjects;

/** Real CIMP (Ontario OSSD) subjects, by their common course name. */
export const CIMP_SUBJECTS: string[] = cimpSubjects;

/** Real MUFY (Monash University Foundation Year) subjects/units. */
export const MUFY_SUBJECTS: string[] = mufySubjects;

/** Real IBDP subjects (six subject groups plus electives) — distinct from IB MYP's broader
 * subject groups above. */
export const IBDP_SUBJECTS: string[] = ibdpSubjects;

/** Real UEC (Unified Examination Certificate) subjects. */
export const UEC_SUBJECTS: string[] = uecSubjects;

/** Real STPM subjects (Malaysia's other pre-university route, alongside A-Level). */
export const STPM_SUBJECTS: string[] = stpmSubjects;

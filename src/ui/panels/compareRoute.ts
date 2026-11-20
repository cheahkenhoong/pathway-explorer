import type { SavedPathwaySnapshot, SavedPathwayStage } from '../../types/savedPathway';

/** The levels of study a pathway moves through, in the order Compare Pathways shows them. */
export type LevelKey = 'preu' | 'diploma' | 'degree' | 'master' | 'phd' | 'other';

export interface LevelInfo {
  key: LevelKey;
  label: string;
  icon: string;
}

export const LEVELS: LevelInfo[] = [
  { key: 'preu', label: 'Foundation / Pre-university', icon: '🌱' },
  { key: 'diploma', label: 'Diploma', icon: '📘' },
  { key: 'degree', label: "Bachelor's Degree", icon: '🎓' },
  { key: 'master', label: "Master's", icon: '🏅' },
  { key: 'phd', label: 'PhD', icon: '🔬' },
  { key: 'other', label: 'Other qualification', icon: '📄' },
];

/** Which level a stage belongs to, from the programme-type label frozen into the saved pathway (see buildSavedPathwaySnapshot's stageTypeLabel). */
export function levelOf(stage: Pick<SavedPathwayStage, 'programmeTypeLabel'>): LevelKey {
  switch (stage.programmeTypeLabel) {
    case 'Pre-University':
    case 'Foundation':
    case 'Navitas Pathway Programme':
    case 'Certificate / Vocational':
      return 'preu';
    case 'Diploma':
      return 'diploma';
    case "Bachelor's":
      return 'degree';
    case "Master's":
      return 'master';
    case 'PhD':
      return 'phd';
    default:
      return 'other';
  }
}

/** A pathway's studies, leaving out its first card (the starting point, shown elsewhere). */
export function studyStages(snapshot: SavedPathwaySnapshot): SavedPathwayStage[] {
  return snapshot.stages.slice(1);
}

/** The levels at least one of the pathways passes through, in order, so the table only has a sub-section for levels in use. */
export function levelsInUse(snapshots: SavedPathwaySnapshot[]): LevelInfo[] {
  const used = new Set<LevelKey>();
  for (const s of snapshots) for (const stage of studyStages(s)) used.add(levelOf(stage));
  return LEVELS.filter((l) => used.has(l.key));
}

/** The stages of one pathway at one level (usually one; a pathway can have two at the same level). */
export function stagesAtLevel(snapshot: SavedPathwaySnapshot, level: LevelKey): SavedPathwayStage[] {
  return studyStages(snapshot).filter((s) => levelOf(s) === level);
}

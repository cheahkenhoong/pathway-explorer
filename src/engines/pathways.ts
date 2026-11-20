/**
 * Pathway composition — SPEC.md §3. Ordered level grammar, composed from the fee matrix.
 */
import type { FeesMatrix, Level, LevelInfo, Pathway } from './types';

export const LEVEL_ORDER: Level[] = ['foundation', 'diploma', 'degree', 'master', 'phd'];

export function buildStep(fieldId: string, universityId: string, level: Level, fees: FeesMatrix): Pathway | null {
  const info: LevelInfo | undefined = fees[fieldId]?.[universityId]?.[level];
  if (!info) return null;
  return {
    level,
    university_id: universityId,
    field_id: fieldId,
    course_name: info.course_name,
    duration: info.duration,
    fee: info.fee,
  };
}

/** Builds the ordered step list for one field at one university, skipping levels not offered. */
export function buildPathway(fieldId: string, universityId: string, levels: Level[], fees: FeesMatrix): Pathway[] {
  return levels
    .map((level) => buildStep(fieldId, universityId, level, fees))
    .filter((step): step is Pathway => step !== null && step.fee.status !== 'na');
}

/** Levels actually offered (fee.status !== 'na') for a field at a university. */
export function offeredLevels(fieldId: string, universityId: string, fees: FeesMatrix): Level[] {
  const cell = fees[fieldId]?.[universityId];
  if (!cell) return [];
  return LEVEL_ORDER.filter((level) => cell[level]?.fee.status !== 'na');
}

/** Every university offering a given field+level with a usable (ok/subsidised) fee. */
export function institutionsOffering(fieldId: string, level: Level, fees: FeesMatrix): string[] {
  const unis = fees[fieldId];
  if (!unis) return [];
  return Object.keys(unis).filter((uniId) => {
    const status = unis[uniId]?.[level]?.fee.status;
    return status === 'ok' || status === 'subsidised';
  });
}

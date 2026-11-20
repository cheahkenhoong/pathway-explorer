import { reelsByUniversity } from '../data/instagramReels';
import type { Reel } from '../data/instagramReels';

/** "inst-apu" -> "apu": the key reelsByUniversity uses. Null for anything that is not a listed Malaysian university id. */
export function universityIdFromInstitutionNodeId(nodeId: string | null | undefined): string | null {
  if (!nodeId || !nodeId.startsWith('inst-')) return null;
  const id = nodeId.slice('inst-'.length);
  return id in reelsByUniversity ? id : null;
}

/** The Campus Unboxing reels for a university, in the order of the sheet (Part 1, Part 2, …). */
export function campusReelsFor(universityId: string | null): Reel[] {
  if (!universityId) return [];
  return (reelsByUniversity[universityId] ?? []).filter((r) => r.kind === 'campus');
}

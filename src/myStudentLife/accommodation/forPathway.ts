import type { GraphIndex } from '../../graph/traversal';
import type { Pathway } from '../../types/pathway';
import { getAncestorChain } from '../../graph/summary';
import { universities } from '../../graph/pathwayData';
import { ukUniversities } from '../../graph/ukPathwayData';
import { auUniversities } from '../../graph/auPathwayData';
import { PUBLIC_UNI_CAMPUSES, onCampusHousingFor } from '../../data/recommendPlaceholders';
import { accommodationFor } from './generate';
import type { AccommodationCountry, AccommodationSection } from './types';

interface Located {
  country: AccommodationCountry;
  city: string;
  region: string;
  /** Whether the university has halls of its own (a prototype guess, see recommendPlaceholders.ts). */
  hasHalls: boolean;
}

/** Where a university is, from its institution node: the first campus listed for it. Null when it cannot be found. */
export function locateInstitution(institutionNodeId: string, name: string): Located | null {
  const at = (country: AccommodationCountry, campuses: { city: string; state: string }[] | undefined, key: string): Located | null => {
    const campus = campuses?.[0];
    return campus ? { country, city: campus.city, region: campus.state, hasHalls: onCampusHousingFor(country, key) } : null;
  };
  if (institutionNodeId.startsWith('uk-inst-')) return at('UK', ukUniversities.find((u) => u.name === name)?.campuses, name);
  if (institutionNodeId.startsWith('au-inst-')) return at('AU', auUniversities.find((u) => u.name === name)?.campuses, name);
  const uni = universities.find((u) => `inst-${u.id}` === institutionNodeId);
  return uni ? at('MY', uni.campuses?.length ? uni.campuses : PUBLIC_UNI_CAMPUSES[uni.id], uni.id) : null;
}

/** The universities on the pathway ending at `treeNodeId`, in order, each once, with simulated accommodation for where it is. A
 * university typed in by hand has no known place, so it is listed with `info: null`. A transfer card counts as its target. */
export function accommodationForPathway(pathway: Pathway, index: GraphIndex, treeNodeId: string): AccommodationSection[] {
  const sections: AccommodationSection[] = [];
  const seen = new Set<string>();
  for (const node of getAncestorChain(pathway, treeNodeId)) {
    if (node.parentId === null) continue;
    const institutionId = node.transfer?.targetInstitutionId ?? node.selectedInstitutionId;
    if (institutionId) {
      if (seen.has(institutionId)) continue;
      seen.add(institutionId);
      const name = index.graph.nodes[institutionId]?.name;
      if (!name) continue;
      const place = locateInstitution(institutionId, name);
      sections.push({ key: institutionId, universityName: name, info: place ? accommodationFor(place.country, name, place.city, place.region, place.hasHalls) : null });
    } else if (node.customInstitutionName && !seen.has(`custom:${node.customInstitutionName}`)) {
      seen.add(`custom:${node.customInstitutionName}`);
      sections.push({ key: `custom:${node.customInstitutionName}`, universityName: node.customInstitutionName, info: null });
    }
  }
  return sections;
}

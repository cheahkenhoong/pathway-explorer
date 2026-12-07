/**
 * "Diploma + UK Top-Up Degree": a Diploma in Malaysia, then the final year in the UK for a degree. The graph already holds both halves
 * (`diploma-{field}` and `uk-degree-topup-{field}`, joined by an edge); these helpers find them so the Add next stage menu can offer the pair
 * as one choice.
 */
import { validNextSteps } from './traversal';
import type { GraphIndex, StepOption } from './traversal';
import { fieldNameFor } from './fieldCatalog';
import { computeEffectiveOffering } from './effectiveProperties';

export interface TopUpRoute {
  fieldId: string;
  fieldName: string;
  /** The Malaysian Diploma stage to add first, or null when the student is already on it. */
  diploma: StepOption | null;
  /** The UK final year. */
  topUp: StepOption;
}

const TOP_UP_PREFIX = 'uk-degree-topup-';

const topUpAfter = (index: GraphIndex, diplomaNodeId: string, fieldId: string): StepOption | null =>
  validNextSteps(index, diplomaNodeId).find((s) => s.node.id === `${TOP_UP_PREFIX}${fieldId}`) ?? null;

const byName = (a: TopUpRoute, b: TopUpRoute) => a.fieldName.localeCompare(b.fieldName);

/** The fields where the student can take both stages from here: a Diploma is one of the next steps and a UK top-up follows it. */
export function topUpRoutesFrom(index: GraphIndex, options: StepOption[]): TopUpRoute[] {
  const routes: TopUpRoute[] = [];
  for (const diploma of options) {
    if (!diploma.node.id.startsWith('diploma-')) continue;
    const fieldId = diploma.node.id.slice('diploma-'.length);
    const topUp = topUpAfter(index, diploma.node.id, fieldId);
    if (topUp) routes.push({ fieldId, fieldName: fieldNameFor(fieldId), diploma, topUp });
  }
  return routes.sort(byName);
}

/** For a student already on a Diploma: the UK final year on its own. */
export function directTopUps(options: StepOption[]): TopUpRoute[] {
  return options
    .filter((o) => o.node.id.startsWith(TOP_UP_PREFIX))
    .map((topUp) => {
      const fieldId = topUp.node.id.slice(TOP_UP_PREFIX.length);
      return { fieldId, fieldName: fieldNameFor(fieldId), diploma: null, topUp };
    })
    .sort(byName);
}

export interface TopUpUniversity {
  option: StepOption;
  /** The fee for the UK year(s) only: the programme's full fee less the credit the Diploma gives, as the stage card shows it. */
  feeMYR: number | null;
}

/** The UK universities offering that final year, cheapest first. */
export function topUpUniversities(index: GraphIndex, route: TopUpRoute): TopUpUniversity[] {
  const credit = route.topUp.edge.advancedStandingMonths ?? 0;
  return validNextSteps(index, route.topUp.node.id)
    .filter((s) => s.node.type === 'institution')
    .map((option) => {
      const { offeringCostMYR: cost, offeringDurationMonths: months } = option.edge;
      return { option, feeMYR: cost != null && months != null ? computeEffectiveOffering(months, cost, credit).costMYR : null };
    })
    .sort((a, b) => (a.feeMYR ?? Infinity) - (b.feeMYR ?? Infinity) || a.option.node.name.localeCompare(b.option.node.name));
}

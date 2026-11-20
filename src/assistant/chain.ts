import type { GraphIndex } from '../graph/traversal';
import { validNextSteps } from '../graph/traversal';
import type { ChainStep } from '../graph/resolveProviderInstitution';
import type { StageSummary } from './types';

export interface ChainInputStep {
  graph_node_id: string;
  institution_id: string | null;
  course_id: string | null;
}

export interface ChainCheck {
  ok: boolean;
  errors: string[];
  warnings: string[];
  chain: ChainStep[];
  stages: StageSummary[];
  totals: { grossRM: number | null; years: number | null };
}

const COUNTRY_NAME = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' } as const;

/**
 * Checks a custom pathway against the real graph: each stage must be a valid next step from the one before (the first from the
 * student's starting qualification), and a chosen university must really offer that stage. Nothing is invented: ids that do not
 * exist come back as errors the model can correct. The same check guards every proposal before the student sees it.
 */
export function validateChain(index: GraphIndex, rootGraphNodeId: string, steps: ChainInputStep[]): ChainCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const chain: ChainStep[] = [];
  const stages: StageSummary[] = [];
  if (steps.length === 0) errors.push('The pathway has no stages.');

  let parent = rootGraphNodeId;
  let gross = 0;
  let years = 0;
  let grossKnown = true;
  let yearsKnown = true;
  for (const [i, step] of steps.entries()) {
    const node = index.graph.nodes[step.graph_node_id];
    const label = `Stage ${i + 1} (${step.graph_node_id})`;
    if (!node || node.type === 'institution') {
      errors.push(`${label} is not a stage id. Use explore_options to list valid stage ids.`);
      break;
    }
    const allowed = validNextSteps(index, parent).some((s) => s.node.id === node.id && s.node.type !== 'institution');
    if (!allowed) {
      errors.push(
        `${label} cannot follow "${index.graph.nodes[parent]?.name ?? parent}". Use explore_options with from_graph_node_id "${parent}" to see what can.`,
      );
      break;
    }

    let provider: string | null = null;
    let tuition: number | null = null;
    let stageYears: number | null = null;
    if (step.institution_id) {
      const edge = (index.outgoing[node.id] ?? []).find((e) => e.to === step.institution_id);
      const inst = step.institution_id ? index.graph.nodes[step.institution_id] : undefined;
      if (!edge || !inst) {
        errors.push(
          `${label}: "${step.institution_id}" does not offer ${node.name}. Use explore_options with from_graph_node_id "${node.id}" to see who does.`,
        );
        break;
      }
      provider = inst.name;
      tuition = edge.offeringCostMYR ?? null;
      stageYears = edge.offeringDurationMonths !== undefined ? Math.round((edge.offeringDurationMonths / 12) * 10) / 10 : null;
      chain.push({ graphNodeId: node.id, institution: { kind: 'real', instId: inst.id }, ...(step.course_id ? { courseId: step.course_id } : {}) });
    } else {
      const hasChoice = (index.outgoing[node.id] ?? []).some((e) => index.graph.nodes[e.to]?.type === 'institution');
      if (hasChoice) warnings.push(`No university chosen for ${node.name}; the student will pick one on their canvas.`);
      chain.push({ graphNodeId: node.id, institution: { kind: 'none' } });
    }
    if (tuition === null) grossKnown = false;
    else gross += tuition;
    if (stageYears === null) yearsKnown = false;
    else years += stageYears;
    stages.push({
      kind: node.id.replace(/^(uk-|au-)/, '').split('-')[0],
      where: COUNTRY_NAME[node.countryDestination],
      provider,
      name: node.name,
      years: stageYears,
      tuitionRM: tuition,
    });
    parent = node.id;
  }
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    chain,
    stages,
    totals: {
      grossRM: grossKnown && stages.length > 0 ? Math.round(gross) : null,
      years: yearsKnown && stages.length > 0 ? Math.round(years * 10) / 10 : null,
    },
  };
}

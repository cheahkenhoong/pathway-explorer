import type { Edge, Graph, GraphNode } from '../types/graph';

export interface GraphIndex {
  graph: Graph;
  /** VALID edges only, indexed by their `from` node. */
  outgoing: Record<string, Edge[]>;
  /** VALID edges only, indexed by their `to` node. */
  incoming: Record<string, Edge[]>;
}

/**
 * Indexes a graph's edges in both directions so it can be walked forward (qualification-led)
 * or backward (career-led) from the same underlying data — spec §1's "Build rule".
 * FORBIDDEN edges are excluded from both indices: they are data facts, not offered routes.
 */
export function buildIndex(graph: Graph): GraphIndex {
  const outgoing: Record<string, Edge[]> = {};
  const incoming: Record<string, Edge[]> = {};

  for (const edge of graph.edges) {
    if (edge.validity !== 'VALID') continue;
    (outgoing[edge.from] ??= []).push(edge);
    (incoming[edge.to] ??= []).push(edge);
  }

  return { graph, outgoing, incoming };
}

export interface StepOption {
  edge: Edge;
  node: GraphNode;
}

/** The valid next steps forward from `nodeId` — spec §5's "Add next step" data source. */
export function validNextSteps(index: GraphIndex, nodeId: string): StepOption[] {
  const edges = index.outgoing[nodeId] ?? [];
  return edges
    .map((edge) => ({ edge, node: index.graph.nodes[edge.to] }))
    .filter((step): step is StepOption => step.node !== undefined);
}

/** Institutions offering a given field's degree in a given country (Malaysia, UK or AU) — used by the custom-transfer builder
 * to list target institutions independent of the student's current tree position (unlike `validNextSteps`, which is scoped
 * to "next steps from HERE"). */
export function foreignDegreeInstitutionsFor(index: GraphIndex, fieldId: string, country: 'MY' | 'UK' | 'AU'): StepOption[] {
  const degreeNodeId = country === 'MY' ? `degree-${fieldId}` : `${country.toLowerCase()}-degree-${fieldId}`;
  return validNextSteps(index, degreeNodeId).filter((step) => step.node.type === 'institution');
}

/** The valid prerequisite steps immediately behind `nodeId` — used by the career-led backward walk. */
export function validPrevSteps(index: GraphIndex, nodeId: string): StepOption[] {
  const edges = index.incoming[nodeId] ?? [];
  return edges
    .map((edge) => ({ edge, node: index.graph.nodes[edge.from] }))
    .filter((step): step is StepOption => step.node !== undefined);
}

/** All node ids reachable forward from `startId`, walking VALID edges only. */
export function forwardWalk(index: GraphIndex, startId: string): Set<string> {
  return traverse(index.outgoing, startId, (edge) => edge.to);
}

/** All node ids reachable backward from `startId` (i.e. everything that can lead to it). */
export function backwardWalk(index: GraphIndex, startId: string): Set<string> {
  return traverse(index.incoming, startId, (edge) => edge.from);
}

function traverse(
  adjacency: Record<string, Edge[]>,
  startId: string,
  next: (edge: Edge) => string,
): Set<string> {
  const visited = new Set<string>([startId]);
  const queue = [startId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const edge of adjacency[current] ?? []) {
      const neighbour = next(edge);
      if (!visited.has(neighbour)) {
        visited.add(neighbour);
        queue.push(neighbour);
      }
    }
  }
  return visited;
}

/** One concrete route between two nodes, as the ordered list of edges walked. */
export type Route = Edge[];

/**
 * Finds routes from `startId` to `endId` by walking forward edges (spec §2 mode C:
 * "I know both"). Depth-limited DFS with a visited-set per path to avoid cycles.
 * Returns at most `limit` routes, shortest-first.
 */
export function findRoutes(
  index: GraphIndex,
  startId: string,
  endId: string,
  { maxDepth = 8, limit = 5 }: { maxDepth?: number; limit?: number } = {},
): Route[] {
  const routes: Route[] = [];

  function dfs(currentId: string, path: Route, visited: Set<string>) {
    if (routes.length >= limit) return;
    if (currentId === endId && path.length > 0) {
      routes.push([...path]);
      return;
    }
    if (path.length >= maxDepth) return;

    for (const edge of index.outgoing[currentId] ?? []) {
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      path.push(edge);
      dfs(edge.to, path, visited);
      path.pop();
      visited.delete(edge.to);
    }
  }

  dfs(startId, [], new Set([startId]));
  routes.sort((a, b) => a.length - b.length);
  return routes.slice(0, limit);
}

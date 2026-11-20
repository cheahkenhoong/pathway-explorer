/** Tool schemas for the Pathway Assistant. The tools run in the student's browser against the app's own data (src/assistant/tools.ts);
 * the server only declares them. `strict: true` needs every property listed in `required`, so optional values are nullable. */

const string = { type: 'string' } as const;
const nullableString = { type: ['string', 'null'] } as const;

const step = {
  type: 'object',
  properties: {
    graph_node_id: { ...string, description: 'A stage id from explore_options, e.g. "foundation-business" or "uk-degree-business".' },
    institution_id: { ...nullableString, description: 'The university id for this stage (from explore_options), or null if none is chosen.' },
    course_id: { ...nullableString, description: 'Leave null unless a tool gave you one.' },
  },
  required: ['graph_node_id', 'institution_id', 'course_id'],
  additionalProperties: false,
} as const;

export const TOOLS = [
  {
    name: 'get_student_context',
    description:
      'Reads what the app already knows about this student: their starting qualification (or that none is chosen yet), the results they entered, and the pathways already on their canvas. Call this first.',
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  {
    name: 'search_fields',
    description: 'Finds fields of study by name (e.g. "business", "nursing", "AI"). Returns field ids to use in recommend_routes.',
    strict: true,
    input_schema: { type: 'object', properties: { query: string }, required: ['query'], additionalProperties: false },
  },
  {
    name: 'recommend_routes',
    description:
      'Finds real pathways for a field from the student starting qualification, ranked, each already checked against their entered results. Returns up to `limit` routes with a route_id, the stages (place, provider, years, tuition in RM), totals, and an entry verdict.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        field_id: string,
        destinations: {
          type: 'array',
          items: { type: 'string', enum: ['MY', 'UK', 'AU'] },
          description: 'Countries the student will accept for the final degree. Empty array = all three.',
        },
        max_budget_rm: { type: ['number', 'null'], description: 'Total tuition budget in RM, or null if unknown.' },
        priority: { type: 'string', enum: ['best_fit', 'lowest_cost', 'highest_ranked'] },
        starting_point_id: {
          ...nullableString,
          description: 'Only when get_student_context says no starting point is chosen: the qualification id the student told you (e.g. "spm", "a_level").',
        },
        limit: { type: ['integer', 'null'], description: 'How many routes to return (default 5, at most 8).' },
      },
      required: ['field_id', 'destinations', 'max_budget_rm', 'priority', 'starting_point_id', 'limit'],
      additionalProperties: false,
    },
  },
  {
    name: 'explore_options',
    description:
      'Lists what can come after a stage: the next stage types and the universities offering a stage, with duration and tuition. Use it to build a custom chain that recommend_routes does not cover. Pass null for the student starting point.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: { from_graph_node_id: { ...nullableString, description: 'A stage id, or null to start from the student starting qualification.' } },
      required: ['from_graph_node_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'check_chain',
    description:
      'Checks a custom pathway (a list of stages) against the real data. Returns per-stage tuition and duration, or the exact problems so you can correct them.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: { starting_point_id: nullableString, steps: { type: 'array', items: step } },
      required: ['starting_point_id', 'steps'],
      additionalProperties: false,
    },
  },
  {
    name: 'propose_pathway',
    description:
      'Shows the student a pathway card with an "Add to my pathways" button. Give EITHER route_id (from recommend_routes) OR steps (a checked custom chain), never both. Nothing changes on their canvas until they tap Add.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        title: { ...string, description: 'A short name, e.g. "Business in the UK via Foundation".' },
        rationale: { ...string, description: 'Two or three short sentences on why it fits what the student asked.' },
        caveats: { type: 'array', items: string, description: 'Honest caveats from the data (entry margin, estimated fees). May be empty.' },
        route_id: nullableString,
        starting_point_id: nullableString,
        steps: { type: ['array', 'null'], items: step },
      },
      required: ['title', 'rationale', 'caveats', 'route_id', 'starting_point_id', 'steps'],
      additionalProperties: false,
    },
  },
  {
    name: 'ask_user',
    description:
      'Asks the student one question and waits for the answer. Use it whenever something that would change the recommendation is missing or unclear. The answer comes back as the tool result.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        question: string,
        options: { type: 'array', items: string, description: '2 to 5 short answers the student can tap.' },
        allow_free_text: { type: 'boolean', description: 'True when the student may type their own answer.' },
      },
      required: ['question', 'options', 'allow_free_text'],
      additionalProperties: false,
    },
  },
] as const;

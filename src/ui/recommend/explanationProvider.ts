import { ruleBasedProvider } from '../../engines/recommendExplain';
import type { ExplanationProvider } from '../../engines/recommendExplain';

/** The one place the Report picks its explanation source. Swap in an AI-backed provider here. */
export const explanationProvider: ExplanationProvider = ruleBasedProvider;

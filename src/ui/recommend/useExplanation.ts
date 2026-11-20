import { useEffect, useState } from 'react';
import type { ExplainContext, Explanation, Summary, SummaryContext } from '../../engines/recommendExplain';
import { explanationProvider } from './explanationProvider';

/** Resolves a provider call for the given context; null while it is pending or if it failed. */
function useProviderResult<C, R>(ctx: C | null, call: (ctx: C) => Promise<R>): R | null {
  const [state, setState] = useState<{ ctx: C | null; value: R | null }>({ ctx: null, value: null });
  useEffect(() => {
    if (!ctx) return;
    let live = true;
    call(ctx)
      .then((value) => live && setState({ ctx, value }))
      .catch(() => live && setState({ ctx, value: null }));
    return () => {
      live = false;
    };
  }, [ctx, call]);
  return ctx !== null && state.ctx === ctx ? state.value : null;
}

const explain = (ctx: ExplainContext) => explanationProvider.explainEntry(ctx);
const summarise = (ctx: SummaryContext) => explanationProvider.summarise(ctx);

export function useExplanation(ctx: ExplainContext | null): Explanation | null {
  return useProviderResult(ctx, explain);
}

export function useSummary(ctx: SummaryContext | null): Summary | null {
  return useProviderResult(ctx, summarise);
}

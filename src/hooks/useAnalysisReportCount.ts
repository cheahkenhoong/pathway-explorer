import { createContext, createElement, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

interface AnalysisReportCountContextValue {
  /** How many times "Get Pathway Analysis Report" (CompareTable.tsx) has been clicked this
   * session — the "Your Progress" bar's Analyze step. Deliberately plain in-memory state, not
   * persisted to localStorage: per explicit user request, a real report is a manual request a
   * counsellor fulfils, so for this prototype the count is only a same-session tally and "wipes
   * out when the server restarts" (i.e. on a page reload), unlike every other tracked field in
   * this app which survives one. */
  count: number;
  increment: () => void;
}

const AnalysisReportCountContext = createContext<AnalysisReportCountContextValue | null>(null);

export function AnalysisReportCountProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const increment = useCallback(() => setCount((c) => c + 1), []);
  const value = useMemo(() => ({ count, increment }), [count, increment]);
  return createElement(AnalysisReportCountContext.Provider, { value }, children);
}

export function useAnalysisReportCount(): AnalysisReportCountContextValue {
  const ctx = useContext(AnalysisReportCountContext);
  if (!ctx) throw new Error('useAnalysisReportCount must be used within an AnalysisReportCountProvider');
  return ctx;
}

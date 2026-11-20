import { useEffect, useMemo, useRef, useState } from 'react';
import { useWorkingPathway } from '../../graph/store';
import { useGraphIndex } from '../../hooks/useGraphState';
import { useLeveledResults } from '../../hooks/useEligibility';
import { scholarships } from '../../graph/pathwayData';
import { sampleEvaluator, sampleOutcome } from '../../graph/sampleOutcome';
import { buildSample, enteringFor, ladderTextsFor, samplePresetsFor } from '../../eligibility/sampleResults';
import type { SampleResult, TierKey } from '../../eligibility/sampleResults';
import type { ResultsSource } from '../../types/eligibility';

export interface SamplePick {
  sample: SampleResult;
  source: Extract<ResultsSource, { kind: 'sample' }>;
}

interface MeritRow {
  /** The preset the row stands for; its sample is what gets saved. */
  id: string;
  label: string;
  /** Smaller text under the label. */
  note: string | null;
  /** "15% off tuition", at the far right; null when the row carries no waiver. */
  waiver: string | null;
  /** Every preset id this row covers, so a result saved earlier finds its row again. */
  ids: string[];
  sample: SampleResult;
}

const TIER_ORDER: TierKey[] = ['T4', 'T3', 'T2', 'T1'];
const TIER_WORD: Record<TierKey, string> = { T4: 'Solid', T3: 'Strong', T2: 'Excellent', T1: 'Top' };

/**
 * The "just exploring" route, in two steps: say the entry requirements are met, then say which merit scholarship level the
 * results would reach. The outcome of each level comes from the app's own engines for the course on this card. `onPick`
 * receives the finished sample, or null while either step is still open.
 */
export function SampleResultsPicker({
  levelId,
  treeNodeId,
  savedPresetId,
  onPick,
}: {
  levelId: string;
  treeNodeId: string;
  /** The sample saved earlier for this qualification, if any, so reopening shows it as chosen. */
  savedPresetId: string | null;
  onPick: (pick: SamplePick | null) => void;
}) {
  const pathway = useWorkingPathway();
  const index = useGraphIndex();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();

  const rows = useMemo<MeritRow[]>(() => {
    const entering = enteringFor(levelId, pathway.nodes[treeNodeId]?.graphNodeId);
    const ctx = { pathway, index, treeNodeId, levelId, resultsByLevel, aggregateResultsByLevel };
    const evaluate = sampleEvaluator(ctx);
    const presets = samplePresetsFor(levelId, entering, scholarships).filter((d) => d.kind !== 'fail');
    const texts = ladderTextsFor(levelId, entering, scholarships);
    const build = (d: (typeof presets)[number]) => buildSample(levelId, entering, d, evaluate, scholarships, { mix: 'best-fit' });
    // The gauge is the range across ALL universities (never one university's fixed %), since each has its own scheme.
    const waiverFor = (sample: SampleResult): string | null => {
      const merit = sampleOutcome(ctx, sample, { anyUniversity: true }).merit;
      if (!merit || merit.resultsPending || merit.excluded || !merit.tier || merit.tier === 'below') return null;
      return merit.waiver && merit.waiver !== '—' ? `about ${merit.waiver} off tuition` : null;
    };

    const tierRows: MeritRow[] = [];
    for (const tier of TIER_ORDER) {
      const group = presets.filter((d) => d.tier === tier);
      if (group.length === 0) continue;
      const def = group[0];
      const sample = build(def);
      // The count ladders (SPM, IGCSE) are named by how many A's; the others keep their own wording ("Top: AAA").
      const label = def.kind === 'count' && texts ? `${TIER_WORD[tier]}: ${texts[tier]}` : def.label;
      tierRows.push({ id: def.id, label, note: null, waiver: waiverFor(sample), ids: group.map((d) => d.id), sample });
    }
    // Only offer the scholarship levels when this course actually pays a merit waiver for them.
    const withWaiver = tierRows.some((r) => r.waiver);
    const minimum = presets.find((d) => d.kind === 'minimum');
    if (!minimum) return [];
    const lowest = presets.find((d) => d.tier !== null);
    const note = lowest?.kind === 'count' && texts ? `Fewer than ${texts[lowest.tier!]}` : 'Below the scholarship levels';
    const none: MeritRow = {
      id: minimum.id,
      label: 'No scholarship',
      note,
      waiver: null,
      ids: presets.filter((d) => d.tier === null).map((d) => d.id),
      sample: build(minimum),
    };
    return withWaiver ? [none, ...tierRows.filter((r) => r.waiver)] : [none];
  }, [levelId, treeNodeId, pathway, index, resultsByLevel, aggregateResultsByLevel]);

  const choiceNeeded = rows.length > 1;
  const [entryMet, setEntryMet] = useState(savedPresetId !== null);
  const [chosenId, setChosenId] = useState<string | null>(() => (savedPresetId === null ? null : (rows.find((r) => r.ids.includes(savedPresetId))?.id ?? null)));

  // Tell the box what the finished sample is (or that something is still open).
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  useEffect(() => {
    const row = choiceNeeded ? rows.find((r) => r.id === chosenId) : rows[0];
    if (!entryMet || !row) return onPickRef.current(null);
    onPickRef.current({ sample: row.sample, source: { kind: 'sample', presetId: row.id, label: row.label } });
  }, [entryMet, chosenId, rows, choiceNeeded]);

  return (
    <div className="sample-picker">
      <p className="sample-picker__intro">
        No actual or trial results yet? No problem. Just pick any sample results to start with. You can change them, or switch to your real results, any time.
      </p>

      <section className="sample-picker__section">
        <h3 className="sample-picker__heading">Meeting Entry Requirements</h3>
        <label className={`sample-check${entryMet ? ' sample-check--on' : ''}`}>
          <input type="checkbox" checked={entryMet} onChange={(e) => setEntryMet(e.target.checked)} />
          <span>I meet the minimum entry requirements for the courses I&apos;m considering, including any subject requirements.</span>
        </label>
      </section>

      <section className="sample-picker__section">
        <h3 className="sample-picker__heading">Which grades do you hope to get?</h3>
        <p className="sample-picker__guide">The more A&apos;s you get, the higher your savings. The percentages are a guide across all the universities in our list.</p>
        {choiceNeeded ? (
          <ul className="sample-picker__list" role="radiogroup" aria-label="Grades you hope to get">
            {rows.map((r) => {
              const active = chosenId === r.id;
              return (
                <li key={r.id}>
                  <button type="button" role="radio" aria-checked={active} className={`sample-row${active ? ' sample-row--active' : ''}`} onClick={() => setChosenId(r.id)}>
                    <span className="sample-row__dot" aria-hidden="true" />
                    <span className="sample-row__main">
                      <strong>{r.label}</strong>
                      {r.note && <small>{r.note}</small>}
                    </span>
                    {r.waiver && <span className="sample-row__merit">{r.waiver}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="sample-picker__note">This course has no merit scholarship for these results, so there is nothing more to choose.</p>
        )}
        {choiceNeeded && (
          <p className="sample-picker__footnote">
            Each university has its own scholarship scheme, so you&apos;ll see the exact net fee for every university when you choose yours in the next step.
          </p>
        )}
      </section>
      {(!entryMet || (choiceNeeded && !chosenId)) && <p className="sample-picker__hint">Complete both sections to continue.</p>}
    </div>
  );
}

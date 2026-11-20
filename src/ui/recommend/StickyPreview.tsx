import { useState } from 'react';
import type { Dest, LiveCount, RankedReport } from '../../engines/recommendTypes';
import { BUCKET_TITLE, visibleBuckets } from '../../engines/recommendReportView';
import { DEST_LABEL } from './recommendLabels';

interface Props {
  count: LiveCount | null;
  report: RankedReport | null;
  dests: Dest[];
  activePriorities: number;
  /** What to say while there is nothing to preview yet. */
  idle: string;
}

/** The always-visible live preview that sits above the scrolling form: overall counts, then how many
 * universities fall in each fit category per destination, updating as the form is filled in. */
export function StickyPreview({ count, report, dests, activePriorities, idle }: Props) {
  const [showNames, setShowNames] = useState(false);
  const buckets = visibleBuckets(activePriorities);

  if (!count || !report) {
    return (
      <div className="recommend-sticky" role="status" aria-live="polite">
        <span className="recommend-sticky__label">Live preview</span>
        <span className="recommend-sticky__idle">{idle}</span>
      </div>
    );
  }

  return (
    <div className="recommend-sticky" role="status" aria-live="polite">
      <div className="recommend-sticky__head">
        <span className="recommend-sticky__label">Live preview</span>
        <span className="recommend-sticky__stat">
          <strong>{count.inScope}</strong> {count.inScope === 1 ? 'university' : 'universities'}
        </span>
        <span className="recommend-sticky__stat">
          <strong>{count.courses}</strong> {count.courses === 1 ? 'pathway' : 'pathways'}
        </span>
        <span className="recommend-sticky__stat recommend-sticky__stat--match">
          <strong>{count.matchAll}</strong> match all preferences
        </span>
        <button type="button" className="recommend-link recommend-sticky__toggle" aria-expanded={showNames} onClick={() => setShowNames(!showNames)}>
          {showNames ? 'Hide top picks' : 'Show top picks'}
        </button>
      </div>

      {dests.map((d) => {
        const byBucket = report.byDest[d];
        return (
          <div key={d} className="recommend-sticky__dest">
            <span className="recommend-sticky__dest-name">{DEST_LABEL[d]}</span>
            <span className="recommend-sticky__pills">
              {buckets.map((b) => {
                const n = byBucket?.[b].length ?? 0;
                return (
                  <span key={b} className={`recommend-fit recommend-fit--${b}${n === 0 ? ' recommend-sticky__pill--zero' : ''}`}>
                    {BUCKET_TITLE[b]} <strong>{n}</strong>
                  </span>
                );
              })}
            </span>
            {showNames && (
              <ul className="recommend-sticky__names">
                {buckets.map((b) => {
                  const entries = byBucket?.[b] ?? [];
                  return (
                    <li key={b}>
                      <span className="recommend-sticky__names-label">{BUCKET_TITLE[b]}:</span>{' '}
                      {entries.length === 0
                        ? 'No matches'
                        : `${entries
                            .slice(0, 3)
                            .map((e) => e.uniName)
                            .join(', ')}${entries.length > 3 ? ` +${entries.length - 3} more` : ''}`}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
      {report.hiddenByEligibility > 0 && showNames && <p className="recommend-sticky__hidden">{report.hiddenByEligibility} options hidden: entry requirements not met.</p>}
    </div>
  );
}

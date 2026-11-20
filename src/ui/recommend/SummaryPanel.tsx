import { useState } from 'react';
import { summaryToText } from '../../engines/recommendExplain';
import type { Summary, SummaryPick } from '../../engines/recommendExplain';
import { formatMYR } from '../../utils/format';

const FIT_LABEL = { best: 'Best Fit', good: 'Good Fit', relevant: 'Relevant Fit', all: 'Match' } as const;
const ENTRY_LABEL = { comfortable: 'Meets entry comfortably', just: 'Just meets entry' } as const;

function years(y: number): string {
  const r = Math.round(y * 10) / 10;
  return `${r} ${r === 1 ? 'yr' : 'yrs'}`;
}

export function SummaryPanel({ summary }: { summary: Summary | null }) {
  const [copied, setCopied] = useState(false);
  if (!summary) return <p className="recommend-note">Writing your summary…</p>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryToText(summary));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="recommend-summary" aria-label="Summary">
      <header className="recommend-summary__header">
        <div>
          <h3 className="recommend-summary__title">{summary.title}</h3>
          <p className="recommend-summary__field">{summary.field}</p>
        </div>
        <button type="button" className="recommend-summary__copy" onClick={copy}>
          {copied ? 'Copied ✓' : 'Copy summary'}
        </button>
      </header>

      <div className="recommend-summary__glance">
        <div className="recommend-summary__stat">
          <strong>{summary.universities}</strong>
          <span>{summary.universities === 1 ? 'university fits' : 'universities fit'}</span>
        </div>
        {summary.priorities.length > 0 && (
          <div className="recommend-summary__stat">
            <span className="recommend-summary__stat-label">Your priorities</span>
            <span className="recommend-summary__chips">
              {summary.priorities.map((p) => (
                <span key={p} className="recommend-summary__chip">
                  {p}
                </span>
              ))}
            </span>
          </div>
        )}
      </div>
      {summary.hidden > 0 && (
        <p className="recommend-summary__hidden">
          {summary.hidden} {summary.hidden === 1 ? 'option' : 'options'} hidden: entry requirements not met.
        </p>
      )}

      {summary.sections.map((sec) => (
        <div key={sec.dest} className="recommend-summary__dest">
          <div className="recommend-summary__dest-head">
            <h4>{sec.heading}</h4>
            {sec.budget && <span className="recommend-summary__budget">{sec.budget}</span>}
          </div>
          {sec.counts.length > 0 && (
            <div className="recommend-summary__counts">
              {sec.counts.map((c) => (
                <span key={c.bucket} className={`recommend-fit recommend-fit--${c.bucket}`}>
                  {c.count} {c.label}
                </span>
              ))}
            </div>
          )}
          {sec.empty && <p className="recommend-note">{sec.empty}</p>}
          {sec.picks.length > 0 && (
            <ol className="recommend-picks">
              {sec.picks.map((p) => (
                <PickRow key={p.rank} pick={p} />
              ))}
            </ol>
          )}
        </div>
      ))}

      <ul className="recommend-summary__notes">
        {summary.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <p className="recommend-summary__footnote">Rule-written. AI summary not connected yet.</p>
    </section>
  );
}

function PickRow({ pick }: { pick: SummaryPick }) {
  return (
    <li className="recommend-pick">
      <span className="recommend-pick__rank" aria-hidden="true">
        {pick.rank}
      </span>
      <div className="recommend-pick__main">
        <div className="recommend-pick__name">
          <strong>{pick.name}</strong>
          {pick.qsWorld !== null && <span className="recommend-pick__qs">QS #{pick.qsWorld}</span>}
          <span className={`recommend-fit recommend-fit--${pick.fit}`}>{FIT_LABEL[pick.fit]}</span>
        </div>
        <span className="recommend-pick__route">{pick.route}</span>
        {pick.note && <span className="recommend-pick__note">{pick.note}</span>}
      </div>
      <div className="recommend-pick__side">
        <strong className="recommend-pick__fee">{formatMYR(pick.feeMYR)}</strong>
        <span className="recommend-pick__sub">{pick.afterScholarship ? 'after scholarship' : 'tuition'}</span>
        <span className="recommend-pick__sub">{years(pick.years)}</span>
        {pick.lowestCost && <span className="recommend-pick__badge">Lowest cost</span>}
        {pick.entry === 'just' && <span className="recommend-pick__warn">{ENTRY_LABEL.just}</span>}
      </div>
    </li>
  );
}

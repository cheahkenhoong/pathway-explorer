import { useState } from 'react';
import type { ConditionKey, FitBucket, RankedEntry } from '../../engines/recommendTypes';
import { BUCKET_TITLE, buildFitMatrix } from '../../engines/recommendReportView';
import { PREF_LABEL } from './recommendLabels';

const MARK = { met: '✓', unmet: '✗', unknown: '?', na: '–' } as const;
const SHOWN = 12;

interface Props {
  entries: RankedEntry[];
  priorities: ConditionKey[];
  active: ConditionKey[];
  onPick: (groupKey: string) => void;
}

/** Universities across the top, the student's preferences down the side, a tick or cross in each cell. */
export function FitMatrix({ entries, priorities, active, onPick }: Props) {
  const [showAll, setShowAll] = useState(false);
  const shownEntries = showAll ? entries : entries.slice(0, SHOWN);
  const { rows, columns } = buildFitMatrix(shownEntries, priorities, active);
  if (rows.length === 0 || columns.length === 0) return null;

  return (
    <section className="recommend-matrix" aria-label="Fit at a glance">
      <div className="recommend-matrix__scroll">
        <table className="recommend-matrix__table">
          <thead>
            <tr>
              <th className="recommend-matrix__corner" scope="col">
                Preference
              </th>
              {columns.map((c) => (
                <th key={c.groupKey} scope="col" className="recommend-matrix__uni">
                  <button type="button" className="recommend-matrix__uni-btn" onClick={() => onPick(c.groupKey)} title={`Open ${c.uniName}`}>
                    {c.uniName}
                  </button>
                  <span className={`recommend-fit recommend-fit--${c.bucket}`}>{shortFit(c.bucket)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="recommend-matrix__label">
                  {PREF_LABEL[row.key]}
                  {row.priority && (
                    <span className="recommend-star" title="One of your top 3 priorities">
                      {' '}
                      ★
                    </span>
                  )}
                </th>
                {columns.map((c) => {
                  const status = c.cells[row.key] ?? 'na';
                  return (
                    <td key={c.groupKey} className={`recommend-matrix__cell recommend-matrix__cell--${status}`} title={c.details[row.key]}>
                      {MARK[status]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="recommend-matrix__label">
                Met
              </th>
              {columns.map((c) => (
                <td key={c.groupKey} className="recommend-matrix__total">
                  {c.met}/{c.total}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {entries.length > SHOWN && (
        <button type="button" className="recommend-link" onClick={() => setShowAll(!showAll)}>
          {showAll ? `Show top ${SHOWN}` : `Show all ${entries.length}`}
        </button>
      )}
    </section>
  );
}

function shortFit(b: FitBucket): string {
  return b === 'relevant' ? 'Relevant' : BUCKET_TITLE[b].replace(' Fit', '');
}

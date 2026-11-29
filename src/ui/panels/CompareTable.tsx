import { SampleBadgeForSnapshot } from './SampleResultsNote';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { EligibilityState } from '../../types/eligibility';
import type { SavedPathwaySnapshot, SavedPathwayStage, SpecialArrangement } from '../../types/savedPathway';
import { formatCost, formatDuration } from '../../utils/format';
import { AskCounsellorMenu } from '../layout/AskCounsellorMenu';
import { ShareMenu } from '../layout/ShareMenu';
import { NodeNote } from '../graph/NodeNote';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { UniLogo } from '../media/UniLogo';
import { mockEmailPreviewUrl } from '../../graph/counsellorContact';
import { useAccountCreated } from '../../hooks/useWallGarden';
import { showsNamedCounsellor, useDemoView } from '../../hooks/useDemoCounsellor';
import { ASSIGNED_COUNSELLOR } from '../../data/assignedCounsellor';
import { levelsInUse, stagesAtLevel } from './compareRoute';
import type { LevelInfo } from './compareRoute';
import { DiscoverTitleIcon } from '../graph/DiscoverTitleIcon';

interface CompareTableProps {
  snapshots: SavedPathwaySnapshot[];
  onRemove: (id: string) => void;
  onSetPreferenceRank: (id: string, rank: number | null) => void;
  /** A free-text annotation on one saved pathway (see SavedPathwaySnapshot.comparisonNote) — set
   * from the "+ Add Note" button here. Persists on the snapshot itself, independent of the
   * selection checkboxes in Saved Pathways, so it survives unchecking/re-checking that pathway. */
  onSetNote: (id: string, note: string) => void;
  /** Reorders the shared saved-pathways ordering (see useSavedPathways.ts's moveSnapshot) —
   * dragging a column here is immediately reflected in Saved Pathways too, since both render the
   * same underlying order. */
  onMoveSnapshot: (draggedId: string, targetId: string) => void;
  /** Returns to the Saved Pathways library instead of closing the whole flow — see AppShell.tsx's
   * wiring (closes this table, reopens SavedPathwaysLibrary). */
  onBack: () => void;
  onClose: () => void;
}

/** Independent duplicate of NodeCard.tsx's ELIGIBILITY_LABEL — see this codebase's
 * "independent literal copies over coupling" convention. */
const ELIGIBILITY_LABEL: Record<EligibilityState, string> = {
  ELIGIBLE: '✓ Eligible',
  CONDITIONALLY_ELIGIBLE: '~ Conditionally eligible',
  POTENTIAL: '~ Potentially eligible',
  INELIGIBLE: '✗ Not currently eligible',
  UNKNOWN: '? Requirements unknown',
};

const SPECIAL_ARRANGEMENT_LABEL: Record<SpecialArrangement, string> = {
  topup: 'Top-Up Programme',
  navitas: 'Navitas Pathway',
  'transfer-official': 'Official Twinning',
  'transfer-custom': 'Custom Transfer',
};

function netCostRange(snapshot: SavedPathwaySnapshot): { minMYR: number; maxMYR: number } {
  const { totalCostGrossMYR: gross, scholarshipValueMYR: scholarship } = snapshot;
  return {
    minMYR: Math.max(0, gross.minMYR - scholarship.max),
    maxMYR: Math.max(0, gross.maxMYR - scholarship.min),
  };
}

function specialArrangementsFor(snapshot: SavedPathwaySnapshot): string {
  const arrangements = Array.from(
    new Set(snapshot.stages.map((s) => s.specialArrangement).filter((a): a is SpecialArrangement => a !== null)),
  );
  if (arrangements.length === 0) return '—';
  return arrangements.map((a) => SPECIAL_ARRANGEMENT_LABEL[a]).join(', ');
}

function notesFor(snapshot: SavedPathwaySnapshot): string {
  const notes = snapshot.stages.filter((s) => s.note.trim().length > 0).map((s) => `${s.name}: ${s.note.trim()}`);
  return notes.length > 0 ? notes.join(' · ') : '—';
}

function pathwayLabel(snapshot: SavedPathwaySnapshot): string {
  return snapshot.finalUniversityName ? `${snapshot.name} (${snapshot.finalUniversityName})` : snapshot.name;
}

/** Parses the preference-rank input's raw text into what setPreferenceRank expects — empty
 * clears it back to null (no rank yet), anything else rounds to the nearest positive integer.
 * Deliberately permissive: ties are the whole point of this feature (see SavedPathwaySnapshot.
 * preferenceRank's doc comment), so this never checks for or blocks a duplicate rank. */
function parseRankInput(raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

interface RowDef {
  label: string;
  render: (snapshot: SavedPathwaySnapshot) => ReactNode;
  /** Picks out the row that matters most in its group (the net fee). */
  emphasis?: boolean;
}

const COUNTRY_FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;
const COUNTRY_NAME = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' } as const;
const SNAPSHOT_COUNTRY: Record<SavedPathwaySnapshot['country'], keyof typeof COUNTRY_FLAG> = { Malaysia: 'MY', 'United Kingdom': 'UK', Australia: 'AU' };

/** The totals for each pathway, as one group of rows. */
const TOTAL_ROWS: RowDef[] = [
  { label: 'Total duration', render: (s) => formatDuration({ minMonths: s.totalDurationMonths.minMonths, maxMonths: s.totalDurationMonths.maxMonths }) },
  { label: 'Total fees (gross)', render: (s) => formatCost(s.totalCostGrossMYR) },
  {
    label: 'Scholarships',
    render: (s) => (s.scholarshipValueMYR.min > 0 || s.scholarshipValueMYR.max > 0
      ? formatCost({ minMYR: s.scholarshipValueMYR.min, maxMYR: s.scholarshipValueMYR.max })
      : '—'),
  },
  { label: 'Total fees (net)', render: (s) => formatCost(netCostRange(s)), emphasis: true },
];

/** Whether the pathway fits the student, plus any special arrangements and notes. */
const FIT_ROWS: RowDef[] = [
  {
    label: 'Eligibility',
    render: (s) => (
      <>
        {s.eligibility ? ELIGIBILITY_LABEL[s.eligibility] : '—'} <SampleBadgeForSnapshot snapshot={s} />
      </>
    ),
  },
  { label: 'Special arrangements', render: specialArrangementsFor },
  { label: 'Notes', render: notesFor },
];

/** A band naming a group of rows, spanning the whole table. */
function GroupHeader({ kind, icon, title, hint, columns }: { kind: string; icon: string; title: string; hint?: string; columns: number }) {
  return (
    <tr className={`compare-table__group compare-table__group--${kind}`}>
      <th colSpan={columns} scope="colgroup">
        <span className="compare-table__group-icon" aria-hidden="true">{icon}</span>
        <span className="compare-table__group-title">{title}</span>
        {hint && <span className="compare-table__group-hint">{hint}</span>}
      </th>
    </tr>
  );
}

function RowGroup({ kind, rows, snapshots }: { kind: string; rows: RowDef[]; snapshots: SavedPathwaySnapshot[] }) {
  return (
    <>
      {rows.map((row) => (
        <tr key={row.label} className={`compare-table__row compare-table__row--${kind}${row.emphasis ? ' compare-table__row--emphasis' : ''}`}>
          <th scope="row" className="compare-table__row-label">
            {row.label}
          </th>
          {snapshots.map((s) => (
            <td key={s.id}>{row.render(s)}</td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** One stage of a pathway: the university (logo, name, flag), the programme and course, and that stage's own duration and fees. */
function StageCell({ stage, snapshotCountry }: { stage: SavedPathwayStage; snapshotCountry: SavedPathwaySnapshot['country'] }) {
  const country = stage.country ?? SNAPSHOT_COUNTRY[snapshotCountry];
  const duration = stage.durationMonths && stage.durationMonths.maxMonths > 0 ? formatDuration(stage.durationMonths) : '—';
  const fees = stage.costMYR && stage.costMYR.maxMYR > 0 ? formatCost(stage.costMYR) : '—';
  return (
    <div className="compare-stage">
      <div className="compare-stage__uni">
        <UniLogo name={stage.universityName} size="sm" reserveSpace />
        <span className={`compare-stage__uni-name${stage.universityName ? '' : ' compare-stage__uni-name--empty'}`}>
          {stage.universityName ?? 'University not chosen yet'}
        </span>
        <span className="compare-stage__flag" title={COUNTRY_NAME[country]} role="img" aria-label={COUNTRY_NAME[country]}>
          {COUNTRY_FLAG[country]}
        </span>
      </div>
      <div className="compare-stage__course">{stage.name}</div>
      {stage.courseName && <div className="compare-stage__course-name">{stage.courseName}</div>}
      <div className="compare-stage__facts">
        <span title="Duration">⏱ {duration}</span>
        <span title="Fees">💰 {fees}</span>
      </div>
    </div>
  );
}

/** The sub-section for one level of study: a band naming it, then each pathway's stage (or a dash) at that level. Every level looks the same: one
 * Route colour, one band style, one row style. */
function LevelSection({ level, snapshots, columns }: { level: LevelInfo; snapshots: SavedPathwaySnapshot[]; columns: number }) {
  return (
    <>
      <tr className={`compare-table__level`}>
        <th colSpan={columns} scope="colgroup">
          <span aria-hidden="true">{level.icon}</span> {level.label}
        </th>
      </tr>
      <tr className={`compare-table__stage-row`}>
        <th scope="row" className="compare-table__row-label">
          University &amp; course
          <span className="compare-table__row-label-hint">with duration and fees</span>
        </th>
        {snapshots.map((s) => {
          const stages = stagesAtLevel(s, level.key);
          return (
            <td key={s.id}>
              {stages.length === 0 ? (
                <span className="compare-stage__none" title="This pathway skips this level">
                  —
                </span>
              ) : (
                stages.map((stage, i) => <StageCell key={`${stage.graphNodeId}-${i}`} stage={stage} snapshotCountry={s.country} />)
              )}
            </td>
          );
        })}
      </tr>
    </>
  );
}

/** "Ready to Apply" under Ask Counsellor: opens the drafted email to the counsellor straight away (no phone-number form first). */
function ReadyToApplyButton({ snapshot }: { snapshot: SavedPathwaySnapshot }) {
  const registered = useAccountCreated();
  const demoView = useDemoView();
  const personal = showsNamedCounsellor(demoView, registered) ? ASSIGNED_COUNSELLOR : null;
  // A link to the drafted email, the same mock the Ask Counsellor menu's own "Ready To Apply" opens; revoked when this goes away.
  const url = useMemo(
    () =>
      mockEmailPreviewUrl(
        `Ready to apply: ${snapshot.name}`,
        `I am interested to apply for ${pathwayLabel(snapshot)}. Please assist me in the next steps. Thank you.`,
        personal?.email,
      ),
    [snapshot, personal],
  );
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="ask-counsellor-menu ask-counsellor-menu--compact">
      <a
        className="ask-counsellor-menu__trigger ask-counsellor-menu__trigger--compact ask-counsellor-menu__trigger--compact-primary compare-table__apply"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title="Tell your counsellor you are ready to apply for this pathway"
      >
        🎯 Ready to Apply
      </a>
    </div>
  );
}

export function CompareTable({
  snapshots,
  onRemove,
  onSetPreferenceRank,
  onSetNote,
  onMoveSnapshot,
  onBack,
  onClose,
}: CompareTableProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const columns = snapshots.length + 1;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-surface compare-table-surface" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title-group">
            <button type="button" className="compare-table__back" onClick={onBack}>
              ← Back
            </button>
            <span className="modal-surface__title discover-title">
              <DiscoverTitleIcon kind="compare" />
              Compare Pathways
            </span>
          </span>
          <span className="modal-surface__header-actions">
            <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </span>
        </div>
        <div className="modal-surface__body">
          {snapshots.length === 0 ? (
            <p className="compare-table__empty">No pathways selected. Add some from the Saved Pathways library.</p>
          ) : (
            <div className="compare-table__scroll">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th className="compare-table__row-label compare-table__corner">
                      <ShareMenu variant="inline" className="share-menu--table" shareLabel="comparison table" triggerTitle="Share this comparison table" />
                    </th>
                    {snapshots.map((s) => (
                      <th
                        key={s.id}
                        className={`compare-table__col-header${draggedId === s.id ? ' compare-table__col-header--dragging' : ''}`}
                        onDragOver={(e) => e.preventDefault()}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          if (draggedId && draggedId !== s.id) onMoveSnapshot(draggedId, s.id);
                        }}
                        onDrop={(e) => e.preventDefault()}
                      >
                        <span
                          className="compare-table__drag-handle"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggedId(s.id);
                          }}
                          onDragEnd={() => setDraggedId(null)}
                          title="Drag to reorder"
                          aria-label={`Drag to reorder ${s.name}`}
                        >
                          ⋮⋮
                        </span>
                        <button
                          type="button"
                          className="compare-table__remove"
                          onClick={() => onRemove(s.id)}
                          title="Remove from comparison"
                        >
                          ✕
                        </button>
                        <span className="compare-table__col-name">{s.name}</span>
                        <span className="compare-table__col-date">Saved {new Date(s.savedAt).toLocaleDateString()}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="compare-table__rank-row">
                    <th scope="row" className="compare-table__row-label">
                      ⭐ Your Preference Rank
                      <span className="compare-table__row-label-hint">
                        Rank the pathways you like best (1 = favourite). It's fine to tie two you like equally.
                      </span>
                    </th>
                    {snapshots.map((s) => (
                      <td key={s.id}>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          inputMode="numeric"
                          className="compare-table__rank-input"
                          value={s.preferenceRank ?? ''}
                          onChange={(e) => onSetPreferenceRank(s.id, parseRankInput(e.target.value))}
                          placeholder="—"
                          aria-label={`Your preference rank for ${s.name}`}
                        />
                      </td>
                    ))}
                  </tr>
                  <GroupHeader kind="route" icon="🛣️" title="Route" hint="Each stage of the pathway, level by level" columns={columns} />
                  {levelsInUse(snapshots).map((level) => (
                    <LevelSection key={level.key} level={level} snapshots={snapshots} columns={columns} />
                  ))}
                  <tr className="compare-table__stage-row compare-table__stage-row--summary">
                    <th scope="row" className="compare-table__row-label">
                      Stages
                    </th>
                    {snapshots.map((s) => (
                      <td key={s.id}>{s.stages.length}</td>
                    ))}
                  </tr>
                  <GroupHeader kind="totals" icon="Σ" title="Totals" hint="Duration and fees across the whole pathway" columns={columns} />
                  <RowGroup kind="totals" rows={TOTAL_ROWS} snapshots={snapshots} />
                  <GroupHeader kind="fit" icon="✅" title="Fit &amp; notes" columns={columns} />
                  <RowGroup kind="fit" rows={FIT_ROWS} snapshots={snapshots} />
                  <tr>
                    <th scope="row" className="compare-table__row-label" />
                    {snapshots.map((s) => (
                      <td key={s.id}>
                        <div className="compare-table__actions">
                          <NodeNote note={s.comparisonNote ?? ''} onChange={(note) => onSetNote(s.id, note)} />
                          <div className="verify-your-path">
                            <AskCounsellorMenu
                              variant="compact"
                              tone="positive"
                              label={s.verified ? '✓ Pathway Verified' : 'Ask Counsellor'}
                              panelPosition="above-right"
                              prefilledMessage={`Hi, could a counsellor check if my "${pathwayLabel(s)}" pathway is workable?`}
                              subject={`Please check my pathway: ${s.name}`}
                              panelTitle="Ask a Counsellor"
                              panelNote="Ask us any questions or let us check if your pathway is workable."
                            />
                            <ReadyToApplyButton snapshot={s} />
                          </div>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      <ModalDoneFooter onClose={onClose} />
</div>
    </div>
  );
}

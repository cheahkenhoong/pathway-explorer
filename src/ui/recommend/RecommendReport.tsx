import { useMemo, useState } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { RecommendForm } from '../../engines/recommendForm';
import type { Dest, FitBucket, RankedEntry, RankedReport, RankedRoute, RecommendProfile, UniInfo } from '../../engines/recommendTypes';
import { FitMatrix } from './FitMatrix';
import { RouteGroupList } from './RouteList';
import { SummaryPanel } from './SummaryPanel';
import { useExplanation, useSummary } from './useExplanation';
import {
  BUCKET_TITLE,
  bucketCaption,
  chainsFor,
  checklistRows,
  conditionTally,
  groupRoutesByStyle,
} from '../../engines/recommendReportView';
import { activePrefKeys } from '../../engines/recommendRanking';
import { DEST_LABEL, PREF_LABEL, TIER_LABEL } from './recommendLabels';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { UniLogo } from '../media/UniLogo';
import { TickToAddNote } from './TickToAddNote';

const BUCKET_ORDER: FitBucket[] = ['best', 'good', 'relevant', 'all'];
const STATUS_MARK = { met: '✓', unmet: '✗', unknown: '?', na: '–' } as const;

interface Props {
  report: RankedReport;
  profile: RecommendProfile;
  form: RecommendForm;
  uni: Record<string, UniInfo>;
  fieldName: string;
  onEdit: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
  onClose: () => void;
}

export function RecommendReport({ report, profile, form, uni, fieldName, onEdit, onApply, onPlaced, onClose }: Props) {
  const [dest, setDest] = useState<Dest>(form.dests[0]);
  const [selected, setSelected] = useState<Map<string, RankedRoute>>(new Map());
  const [summaryAsked, setSummaryAsked] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const activePriorities = form.priorities.length;
  const summaryCtx = useMemo(() => (summaryAsked ? { report, profile, fieldName, uni } : null), [summaryAsked, report, profile, fieldName, uni]);
  const summary = useSummary(summaryCtx);

  const toggleRoute = (route: RankedRoute) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(route.candidate.id)) next.delete(route.candidate.id);
      else next.set(route.candidate.id, route);
      return next;
    });

  const buckets = report.byDest[dest];
  const ordered = useMemo(() => (buckets ? BUCKET_ORDER.flatMap((b) => buckets[b]) : []), [buckets]);
  const setCardOpen = (key: string, value: boolean) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (value) next.add(key);
      else next.delete(key);
      return next;
    });
  /** Opens a university's card from the grid and brings it into view. */
  const jumpTo = (key: string) => {
    setCardOpen(key, true);
    setTimeout(() => document.getElementById(`uni-card-${key}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50);
  };
  const countFor = (d: Dest) => BUCKET_ORDER.reduce((n, b) => n + (report.byDest[d]?.[b].length ?? 0), 0);
  const chains = useMemo(() => chainsFor([...selected.values()]), [selected]);

  const apply = () => {
    if (chains.length === 0) return;
    if (onApply(chains as ChainStep[][])) onPlaced();
  };

  return (
    <>
      <div className="modal-surface__body recommend-dashboard__body">
        <div className="recommend-dashboard__toolbar">
          <button type="button" className="entry-point-selector__back" onClick={onEdit}>
            ← Edit my answers
          </button>
          <button type="button" className="recommend-link" onClick={() => setSummaryAsked(!summaryAsked)}>
            {summaryAsked ? 'Hide summary' : 'Summary'}
          </button>
        </div>
        {summaryAsked && <SummaryPanel summary={summary} />}
        <p className="recommend-report__summary">
          <strong>{fieldName}</strong> ·{' '}
          {form.dests.map((d) => `${DEST_LABEL[d]} (${TIER_LABEL[form.tierByDest[d]!]})`).join(' · ')}
        </p>

        <div className="recommend-tabs" role="tablist">
          {form.dests.map((d) => (
            <button key={d} type="button" role="tab" aria-selected={dest === d} className={`recommend-tab${dest === d ? ' recommend-tab--active' : ''}`} onClick={() => setDest(d)}>
              {DEST_LABEL[d]} <span className="recommend-tab__count">{countFor(d)}</span>
            </button>
          ))}
        </div>

        {report.hiddenByEligibility > 0 && (
          <details className="recommend-hidden">
            <summary>{report.hiddenByEligibility} options hidden: entry requirements not met</summary>
          </details>
        )}

        {buckets && <FitMatrix entries={ordered} priorities={form.priorities} active={activePrefKeys(form.prefs)} onPick={jumpTo} />}

        {!buckets && <p className="recommend-note">No universities match your field, results and budget for {DEST_LABEL[dest]}. Try a different budget.</p>}
        {buckets &&
          BUCKET_ORDER.filter((b) => buckets[b].length > 0).map((b) => (
            <section key={b} className="recommend-bucket">
              <h3 className="recommend-bucket__title">
                <span className={`recommend-fit recommend-fit--${b}`}>{BUCKET_TITLE[b]}</span>
                <span className="recommend-bucket__count">{buckets[b].length}</span>
              </h3>
              <p className="recommend-note">{bucketCaption(b, activePriorities)}</p>
              {buckets[b].map((entry) => (
                <UniversityCard key={entry.groupKey} entry={entry} info={uni[entry.uniId]} form={form} profile={profile} fieldName={fieldName} selected={selected} onToggle={toggleRoute} open={open.has(entry.groupKey)} onOpenChange={(v) => setCardOpen(entry.groupKey, v)} />
              ))}
            </section>
          ))}
      </div>
      <ModalDoneFooter onClose={onClose} className="recommend-dashboard__footer">
        <span className="recommend-dashboard__problems">
          {chains.length === 0 ? 'Tick pathways to add' : 'Adds to your canvas; nothing already there is removed'}
        </span>
        <div className="recommend-add-group">
          <button type="button" className="recommended-pathways-modal__confirm" disabled={chains.length === 0} onClick={apply}>
            Add {chains.length || ''} pathway{chains.length === 1 ? '' : 's'} to canvas
          </button>
          <TickToAddNote />
        </div>
      </ModalDoneFooter>
    </>
  );
}

function UniversityCard({ entry, info, form, profile, fieldName, selected, onToggle, open, onOpenChange }: { entry: RankedEntry; info: UniInfo | undefined; form: RecommendForm; profile: RecommendProfile; fieldName: string; selected: Map<string, RankedRoute>; onToggle: (r: RankedRoute) => void; open: boolean; onOpenChange: (v: boolean) => void }) {
  const explainCtx = useMemo(() => (open ? { entry, profile, fieldName } : null), [open, entry, profile, fieldName]);
  const explanation = useExplanation(explainCtx);
  const rows = checklistRows(entry.best.conditions, form.priorities, activePrefKeys(form.prefs));
  const tally = conditionTally(rows);
  const campus = info?.campuses[0];
  const groups = useMemo(() => groupRoutesByStyle(entry.routes), [entry.routes]);
  const pickedHere = entry.routes.filter((r) => selected.has(r.candidate.id)).length;

  return (
    <article id={`uni-card-${entry.groupKey}`} className={`recommend-uni${open ? ' recommend-uni--open' : ''}`}>
      <button type="button" className="recommend-uni__header" aria-expanded={open} onClick={() => onOpenChange(!open)}>
        <span className="recommend-uni__name recommend-uni__name--logo">
          <UniLogo name={entry.uniName} size="lg" reserveSpace />
          <span>{entry.uniName}</span>
          <span className="recommend-uni__chevron" aria-hidden="true">▾</span>
        </span>
        <span className="recommend-uni__meta">
          {info?.sector && <span>{info.sector === 'public' ? 'Public' : 'Private'}</span>}
          {info?.qsWorld != null && <span>QS #{info.qsWorld}</span>}
          {campus && <span>{campus.city}, {campus.state}</span>}
          <span>{entry.routes.length} {entry.routes.length === 1 ? 'pathway' : 'pathways'}</span>
          {pickedHere > 0 && <span className="recommend-uni__picked">{pickedHere} ticked</span>}
        </span>
        {tally.total > 0 && (
          <span className="recommend-uni__tally">
            {tally.met}/{tally.total} preferences met
          </span>
        )}
      </button>
      {open && (
        <div className="recommend-uni__body">
          {explanation && (
            <div className="recommend-explain">
              <p className="recommend-explain__headline">{explanation.headline}</p>
              <ul className="recommend-explain__list">
                {explanation.reasons.map((t) => (
                  <li key={t} className="recommend-explain__item recommend-explain__item--pro">
                    {t}
                  </li>
                ))}
                {explanation.tradeoffs.map((t) => (
                  <li key={t} className="recommend-explain__item recommend-explain__item--con">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {rows.length > 0 && (
            <ul className="recommend-checklist">
              {rows.map((r) => (
                <li key={r.key} className={`recommend-checklist__row recommend-checklist__row--${r.status}`}>
                  <span className="recommend-checklist__mark" aria-hidden="true">{STATUS_MARK[r.status]}</span>
                  <span>
                    <strong>{PREF_LABEL[r.key]}</strong>
                    {r.priority && <span className="recommend-star" title="One of your top 3 priorities"> ★</span>}
                    {': '}
                    {r.detail}
                    {r.quality !== 'sourced' && <span className="recommend-proto-badge">prototype data</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {groups.map((g) => (
            <RouteGroupList key={g.style} heading={groups.length > 1 ? g.label : null} routes={g.routes} selected={selected} onToggle={onToggle} />
          ))}
        </div>
      )}
    </article>
  );
}

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { RankedRoute, UniInfo } from '../../engines/recommendTypes';
import { chainsFor, groupRoutesByStyle } from '../../engines/recommendReportView';
import { intakeMonthsLabel } from '../../data/intake';
import { RouteGroupList } from './RouteList';
import { UniLogo } from '../media/UniLogo';
import { TickToAddNote } from './TickToAddNote';

export interface UniListItem {
  id: string;
  rank: number;
  name: string;
  info: UniInfo | undefined;
  routes: RankedRoute[];
  /** Shown instead of pathways when the list is not narrowed to one specialisation yet. */
  offers?: string[];
  /** Why the university is in this list, shown under its name. */
  reason?: string;
}

interface Props {
  items: UniListItem[];
  emptyText: string;
  /** Name the field of study on each pathway card: set when the list mixes fields (the "All" views). */
  showField?: boolean;
  /** Rendered between the list and the add-to-canvas footer (e.g. a related-article card). */
  after?: ReactNode;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

/** A numbered, expandable list of universities with their pathways, plus the add-to-canvas footer. */
export function UniList({ items, emptyText, showField = false, after, onApply, onPlaced }: Props) {
  const [selected, setSelected] = useState<Map<string, RankedRoute>>(new Map());
  const toggle = (route: RankedRoute) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(route.candidate.id)) next.delete(route.candidate.id);
      else next.set(route.candidate.id, route);
      return next;
    });
  const chains = useMemo(() => chainsFor([...selected.values()]), [selected]);
  const apply = () => {
    if (chains.length > 0 && onApply(chains as ChainStep[][])) onPlaced();
  };

  return (
    <>
      {items.length === 0 && <p className="recommend-note">{emptyText}</p>}
      <ol className="recommend-toplist">
        {items.map((item) => (
          <li key={item.id}>
            <ListCard item={item} selected={selected} onToggle={toggle} showField={showField} />
          </li>
        ))}
      </ol>
      {after}
      <div className="recommend-toplist__footer">
        <span className="recommend-dashboard__problems">
          {chains.length === 0 ? 'Open a university and tick the pathways you want to add' : 'Adds to your canvas; nothing already there is removed'}
        </span>
        <div className="recommend-add-group">
          <button type="button" className="recommended-pathways-modal__confirm" disabled={chains.length === 0} onClick={apply}>
            Add {chains.length || ''} pathway{chains.length === 1 ? '' : 's'} to canvas
          </button>
          <TickToAddNote />
        </div>
      </div>
    </>
  );
}

function ListCard({ item, selected, onToggle, showField }: { item: UniListItem; selected: Map<string, RankedRoute>; onToggle: (r: RankedRoute) => void; showField: boolean }) {
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => groupRoutesByStyle(item.routes), [item.routes]);
  const campus = item.info?.campuses[0];
  const expandable = item.routes.length > 0;
  const picked = item.routes.filter((r) => selected.has(r.candidate.id)).length;

  const head = (
    <>
      <span className="recommend-toplist__rank" aria-hidden="true">
        {item.rank}
      </span>
      <UniLogo name={item.name} size="lg" reserveSpace />
      <span className="recommend-toplist__main">
        <span className="recommend-uni__name">
          {item.name}
          {expandable && <span className="recommend-uni__chevron" aria-hidden="true">▾</span>}
        </span>
        <span className="recommend-uni__meta">
          {item.info?.qsWorld != null && <span>QS #{item.info.qsWorld}</span>}
          {item.info?.sector && <span>{item.info.sector === 'public' ? 'Public' : 'Private'}</span>}
          {campus && (
            <span>
              {campus.city}, {campus.state}
            </span>
          )}
          {expandable && (
            <span>
              {item.routes.length} {item.routes.length === 1 ? 'pathway' : 'pathways'}
            </span>
          )}
          {picked > 0 && <span className="recommend-uni__picked">{picked} ticked</span>}
        </span>
        {item.reason && <span className="recommend-toplist__reason">{item.reason}</span>}
        {item.info && item.info.intakeMonths.length > 0 && (
          <span className="recommend-toplist__intake">
            Intakes: {intakeMonthsLabel(item.info.intakeMonths)}
            {item.info.intakeQuality !== 'sourced' && <span className="recommend-proto-badge">prototype data</span>}
          </span>
        )}
        {item.offers && item.offers.length > 0 && <span className="recommend-toplist__offers">Offers: {item.offers.join(', ')}</span>}
      </span>
    </>
  );

  return (
    <article className={`recommend-uni${open ? ' recommend-uni--open' : ''}`}>
      {expandable ? (
        <button type="button" className="recommend-uni__header recommend-toplist__header" aria-expanded={open} onClick={() => setOpen(!open)}>
          {head}
        </button>
      ) : (
        <div className="recommend-uni__header recommend-toplist__header recommend-toplist__header--static">{head}</div>
      )}
      {open && (
        <div className="recommend-uni__body">
          {groups.map((g) => (
            <RouteGroupList key={g.style} heading={groups.length > 1 ? g.label : null} routes={g.routes} selected={selected} onToggle={onToggle} variant="list" showField={showField} />
          ))}
        </div>
      )}
    </article>
  );
}

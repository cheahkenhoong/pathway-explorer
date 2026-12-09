import { useMemo, useState } from 'react';
import { groupByUniversity, paginate } from '../../engines/fieldRoutesView';
import type { FieldRouteSort } from '../../engines/fieldRoutesView';
import type { RankedRoute, RouteStage, UniInfo } from '../../engines/recommendTypes';
import type { StageWaiver } from './RouteBreakdown';
import { Chip } from './controls';
import { Pager } from './Pager';
import { UniGroupCard } from './UniGroupCard';

const SORTS: [FieldRouteSort, string][] = [
  ['qs', 'QS ranking'],
  ['cost', 'Lowest fees'],
  ['years', 'Shortest'],
];

interface Props {
  uniName: string;
  fieldName: string;
  startName: string;
  /** Routes that start at this university and finish at another. */
  routes: RankedRoute[];
  uniInfo: Record<string, UniInfo | undefined>;
  selected: Map<string, RankedRoute>;
  onToggle: (route: RankedRoute) => void;
  showEntry: boolean;
  waiversFor: (stage: RouteStage) => StageWaiver[];
}

/** "Where you can transfer from here": one card per destination university, by its QS ranking unless re-sorted. */
export function OnwardTransfers({ uniName, fieldName, startName, routes, uniInfo, selected, onToggle, showEntry, waiversFor }: Props) {
  const [sort, setSort] = useState<FieldRouteSort>('qs');
  const [pageNo, setPageNo] = useState(1);
  const groups = useMemo(() => groupByUniversity(routes, sort, { uni: uniInfo }), [routes, sort, uniInfo]);
  const page = paginate(groups, pageNo);
  if (routes.length === 0) {
    return (
      <p className="recommend-note recommend-note--warn">
        There is no transfer from {uniName} in {fieldName} from {startName}.
      </p>
    );
  }
  return (
    <section className="field-steps">
      <div className="field-filters">
        <div className="recommend-chips" role="group" aria-label="Sort by">
          <span className="field-filters__label">Sort by</span>
          {SORTS.map(([key, label]) => (
            <Chip key={key} active={sort === key} onClick={() => (setSort(key), setPageNo(1))}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <Pager page={page} onPage={setPageNo} noun="universities" />
      <div className="recommend-routes">
        {page.items.map((group) => (
          <UniGroupCard key={`${group.uniId}|${sort}`} group={group} selected={selected} onToggle={onToggle} showEntry={showEntry} waiversFor={waiversFor} />
        ))}
      </div>
      {page.pages > 1 && <Pager page={page} onPage={setPageNo} noun="universities" />}
    </section>
  );
}

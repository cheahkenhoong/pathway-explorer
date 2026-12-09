import { useState } from 'react';
import type { CourseOffering } from '../../graph/programmeSearch';
import { formatMYR } from '../../utils/format';
import { CourseTickList } from './CourseTickList';

const FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;

interface Props {
  offerings: CourseOffering[];
  selected: ReadonlySet<string>;
  onToggle: (key: string) => void;
}

/** Courses grouped under their programme (A-Level, AUSMAT…): tap one to see the colleges that offer it, with their fees, and tick. */
export function ProgrammeGroups({ offerings, selected, onToggle }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const groups = new Map<string, CourseOffering[]>();
  for (const o of offerings) groups.set(o.option.node.id, [...(groups.get(o.option.node.id) ?? []), o]);
  return (
    <div className="programme-groups">
      {[...groups.entries()]
        .sort(([, a], [, b]) => b.length - a.length || a[0].option.node.name.localeCompare(b[0].option.node.name))
        .map(([id, list]) => {
          const expanded = open === id;
          const fees = list.map((o) => o.costMYR).filter((f): f is number => f != null);
          const ticked = list.filter((o) => selected.has(o.key)).length;
          return (
            <div key={id} className={`programme-group${expanded ? ' programme-group--open' : ''}`}>
              <button type="button" className="programme-group__bar" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : id)}>
                <span className="programme-group__main">
                  <strong>{list[0].option.node.name}</strong>
                  <small>
                    {[...new Set(list.map((o) => FLAG[o.country]))].join('')} {list.length} {list.length === 1 ? 'college' : 'colleges'}
                  </small>
                </span>
                {ticked > 0 && <span className="uni-group__ticked">{ticked} ticked</span>}
                {fees.length > 0 && <span className="programme-group__fee">from {formatMYR(Math.min(...fees))}</span>}
                <span className="programme-group__chevron" aria-hidden="true">
                  {expanded ? '▴' : '▾'}
                </span>
              </button>
              {expanded && (
                <div className="programme-group__body">
                  <CourseTickList offerings={list} selected={selected} onToggle={onToggle} lead="college" />
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}

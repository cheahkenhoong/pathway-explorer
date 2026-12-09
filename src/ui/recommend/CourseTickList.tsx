import { useState } from 'react';
import type { CourseOffering } from '../../graph/programmeSearch';
import type { Country } from '../../types/graph';
import { formatMYR } from '../../utils/format';
import { PathwayLogo } from './PathwayCard';

const FLAG: Record<Country, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };
const COUNTRY_ORDER: Country[] = ['MY', 'UK', 'AU'];
const NAME: Record<Country, string> = { MY: 'Malaysia', UK: 'UK', AU: 'Australia' };
const SHOWN = 10;

const yearsOf = (months: number) => `${Math.round((months / 12) * 10) / 10} yr${months > 12 ? 's' : ''}`;

interface Props {
  offerings: CourseOffering[];
  selected: ReadonlySet<string>;
  onToggle: (key: string) => void;
  /** What each row leads with: the college (when the programme is already chosen) or the programme (when the college is). */
  lead: 'college' | 'programme';
  /** Every course that can be ticked on this screen, when `offerings` is only the level on show. */
  all?: CourseOffering[];
}

/** Courses to tick, cheapest first, under country chips: shown even for one country, so it is clear that is all there is. */
export function CourseTickList({ offerings, selected, onToggle, lead, all = offerings }: Props) {
  const countries = COUNTRY_ORDER.filter((c) => offerings.some((o) => o.country === c));
  const [picked, setPicked] = useState<Country | null>(null);
  const [showAll, setShowAll] = useState(false);
  const country = picked && countries.includes(picked) ? picked : countries[0];
  const inCountry = offerings.filter((o) => o.country === country);
  const shown = showAll ? inCountry : inCountry.slice(0, SHOWN);
  // Ticked but filtered out of the list (another country or level, or past "Show all"): still listed, so nothing is added unseen.
  const hidden = all.filter((o) => selected.has(o.key) && !shown.some((s) => s.key === o.key));
  const row = (o: CourseOffering, leadWith: 'college' | 'programme') => {
    const college = o.instName ?? 'No particular college yet';
    const title = leadWith === 'college' ? college : o.option.node.name;
    const sub = [leadWith === 'college' ? o.option.node.name : null, o.months != null ? yearsOf(o.months) : null].filter(Boolean).join(' · ');
    return (
      <label key={o.key} className="course-tick">
        <input type="checkbox" className="tick-checkbox" checked={selected.has(o.key)} onChange={() => onToggle(o.key)} />
        <PathwayLogo name={o.instName} size="md" />
        <span className="course-tick__main">
          <strong>{title}</strong>
          <small>{sub}</small>
        </span>
        {o.costMYR != null && <span className="course-tick__fee">{formatMYR(o.costMYR)}</span>}
      </label>
    );
  };
  return (
    <div className="course-ticks">
      {countries.length > 0 && (
        <div className="start-chips" role="group" aria-label="Country">
          {countries.map((c) => (
            <button key={c} type="button" className="start-chip" aria-pressed={country === c} onClick={() => (setPicked(c), setShowAll(false))}>
              {FLAG[c]} {NAME[c]}
            </button>
          ))}
        </div>
      )}
      {shown.map((o) => row(o, lead))}
      {inCountry.length > SHOWN && (
        <button type="button" className="recommend-link" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : `Show all ${inCountry.length}`}
        </button>
      )}
      {hidden.length > 0 && (
        <>
          <p className="course-ticks__also">Also ticked</p>
          {/* Both names, as these rows sit outside the list's own heading. */}
          {hidden.map((o) => row(o, 'college'))}
        </>
      )}
    </div>
  );
}

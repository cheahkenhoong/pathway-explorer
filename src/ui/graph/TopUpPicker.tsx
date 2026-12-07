import { useState } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { topUpUniversities } from '../../graph/ukTopUp';
import type { TopUpRoute } from '../../graph/ukTopUp';
import { formatMYR } from '../../utils/format';
import { PathwayLogo } from '../recommend/PathwayCard';

export const TOP_UP_NAME = 'Diploma + UK Top-Up Degree';

/** The card that opens the picker, styled like a level card. */
export function TopUpCard({ title, description, count, onOpen }: { title: string; description: string; count: string; onOpen: () => void }) {
  return (
    <button type="button" className="start-level start-level--topup" onClick={onOpen}>
      <span className="start-level__top">
        <span className="start-level__name">{title}</span>
        <span className="start-level__count">{count}</span>
      </span>
      <span className="start-level__desc">{description}</span>
    </button>
  );
}

interface TopUpPickerProps {
  index: GraphIndex;
  routes: TopUpRoute[];
  onBack: () => void;
  /** `institutionId` is the UK university for the final year; left out when the student will decide later. */
  onPick: (route: TopUpRoute, institutionId?: string) => void;
}

/** Field first, then the UK university for the final year (skipping the field list when there is only the one the student's Diploma is in). */
export function TopUpPicker({ index, routes, onBack, onPick }: TopUpPickerProps) {
  const only = routes.length === 1 ? routes[0] : null;
  const [chosen, setChosen] = useState<TopUpRoute | null>(null);
  const route = only ?? chosen;
  const universities = route ? topUpUniversities(index, route) : [];
  return (
    <>
      <button type="button" className="add-next-step__back" onClick={route && !only ? () => setChosen(null) : onBack}>
        ← Back
      </button>
      <h4 className="add-next-step__section-title">{route ? `UK university for ${route.fieldName}` : 'Choose your field'}</h4>
      <div className="add-next-step__options">
        {!route &&
          routes.map((r) => (
            <button key={r.fieldId} type="button" className="add-next-step__option" onClick={() => setChosen(r)}>
              <span className="add-next-step__option-name">{r.fieldName}</span>
            </button>
          ))}
        {route && (
          <button type="button" className="add-next-step__option" onClick={() => onPick(route)}>
            <span className="add-next-step__option-name">Decide the university later</span>
          </button>
        )}
        {route &&
          universities.map(({ option, feeMYR }) => (
            <button key={option.node.id} type="button" className="add-next-step__option add-next-step__option--logo" onClick={() => onPick(route, option.node.id)}>
              <PathwayLogo name={option.node.name} size="md" />
              <span className="add-next-step__option-text">
                <span className="add-next-step__option-name">{option.node.name}</span>
                {feeMYR != null && <span className="add-next-step__option-type">UK year about {formatMYR(feeMYR)}</span>}
              </span>
            </button>
          ))}
      </div>
    </>
  );
}

import { useMemo } from 'react';
import { HOME_CITY_OPTIONS, MY_STATES } from '../../data/recommendPlaceholders';
import { rollingQuarters, intakeLabel } from '../../data/intake';
import type { DistancePref, PrefValues, QsPref } from '../../engines/recommendTypes';
import type { RecommendForm } from '../../engines/recommendForm';
import { needsHome, toggleInList } from '../../engines/recommendForm';
import { DEST_LABEL, PREF_IS_PROTOTYPE } from './recommendLabels';
import { Chip, ChipGroup, SectionCard } from './controls';

interface Props {
  form: RecommendForm;
  now: Date;
  onChange: (patch: Partial<RecommendForm>) => void;
}

const DISTANCE_OPTIONS: { value: DistancePref; label: string }[] = [
  { value: 'any', label: 'No preference' },
  { value: 'onCampus', label: 'Live on campus' },
  { value: 'within30', label: 'Within 30 min drive' },
  { value: 'over30SameState', label: '30+ min, same state' },
  { value: 'outOfState', label: 'Out of state' },
];

function QsChips({ value, onPick, topLabel }: { value: QsPref; onPick: (v: QsPref) => void; topLabel: string }) {
  return (
    <>
      <Chip active={value === 'any'} onClick={() => onPick('any')}>
        No preference
      </Chip>
      <Chip active={value === 'top20'} onClick={() => onPick('top20')}>
        {topLabel}
      </Chip>
      <Chip active={value === 'ranked'} onClick={() => onPick('ranked')} title="Any QS rank counts">
        Any QS rank
      </Chip>
    </>
  );
}

export function PreferencesSection({ form, now, onChange }: Props) {
  const p = form.prefs;
  const set = (patch: Partial<PrefValues>) => onChange({ prefs: { ...p, ...patch } });
  const quarters = useMemo(() => rollingQuarters(now, 5), [now]);
  const abroad = form.dests.filter((d): d is 'AU' | 'UK' => d !== 'MY');
  const hasLocalPart = form.dests.includes('MY') || abroad.length > 0;
  const homeState = form.home?.state ?? '';
  const cities = HOME_CITY_OPTIONS.filter((o) => o.state === homeState);
  const malaysiaOnly = form.dests.length > 0 && form.dests.every((d) => d === 'MY');
  const intakeKey = (q: { year: number; quarter: number }) => `${q.year}-${q.quarter}`;

  return (
    <SectionCard step={4} title="Preferences" done={false} hint="Optional. These rank universities; they never hide any.">
      {abroad.length > 0 && (
        <ChipGroup label="Where to start" hint="Changes order only; nothing is hidden">
          {(['any', 'malaysia', 'overseas'] as const).map((v) => (
            <Chip key={v} active={p.start === v} onClick={() => set({ start: v })}>
              {v === 'any' ? 'No preference' : v === 'malaysia' ? 'Start in Malaysia' : 'Straight overseas'}
            </Chip>
          ))}
        </ChipGroup>
      )}

      {form.dests.includes('MY') && (
        <ChipGroup label="Campus state" hint="Pick any">
          {MY_STATES.map((s) => (
            <Chip key={s} active={p.myStates.includes(s)} onClick={() => set({ myStates: toggleInList(p.myStates, s) })}>
              {s}
            </Chip>
          ))}
        </ChipGroup>
      )}
      {abroad.length > 0 && (
        <ChipGroup label="Campus country" hint="Pick any">
          {abroad.map((c) => (
            <Chip key={c} active={p.abroadCountries.includes(c)} onClick={() => set({ abroadCountries: toggleInList(p.abroadCountries, c) })}>
              {DEST_LABEL[c]}
            </Chip>
          ))}
        </ChipGroup>
      )}

      <ChipGroup label="Campus type" badge={PREF_IS_PROTOTYPE.campusType}>
        {(['any', 'city', 'outOfTown'] as const).map((v) => (
          <Chip key={v} active={p.campusType === v} onClick={() => set({ campusType: v })}>
            {v === 'any' ? 'No preference' : v === 'city' ? 'City' : 'Out of town'}
          </Chip>
        ))}
      </ChipGroup>

      {hasLocalPart && (
        <>
          <ChipGroup label="Distance from home" badge={PREF_IS_PROTOTYPE.campusDistance} hint="Malaysian part of the route only">
            {DISTANCE_OPTIONS.map((o) => (
              <Chip key={o.value} active={p.campusDistance === o.value} onClick={() => set({ campusDistance: o.value })}>
                {o.label}
              </Chip>
            ))}
          </ChipGroup>
          {needsHome(p) && (
            <div className="recommend-field">
              <span className="recommend-field__label">Your home</span>
              <div className="recommend-selects">
                <select
                  className="recommend-select"
                  aria-label="Home state"
                  value={homeState}
                  onChange={(e) => onChange({ home: e.target.value ? { state: e.target.value, city: '' } : null })}
                >
                  <option value="">State…</option>
                  {MY_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  className="recommend-select"
                  aria-label="Home city"
                  value={form.home?.city ?? ''}
                  disabled={!homeState}
                  onChange={(e) => onChange({ home: e.target.value ? { state: homeState, city: e.target.value } : { state: homeState, city: '' } })}
                >
                  <option value="">City…</option>
                  {cities.map((o) => (
                    <option key={o.city} value={o.city}>
                      {o.city}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </>
      )}

      <ChipGroup label="QS world rank" hint="Of the university you graduate from">
        <QsChips value={p.worldQs} onPick={(v) => set({ worldQs: v })} topLabel="Top 20" />
      </ChipGroup>
      {p.worldQs === 'top20' && malaysiaOnly && (
        <p className="recommend-note recommend-note--warn">No Malaysian university is in the QS Top 20.</p>
      )}

      <ChipGroup label="QS subject rank" badge={PREF_IS_PROTOTYPE.subjectQs}>
        <QsChips value={p.subjectQs} onPick={(v) => set({ subjectQs: v })} topLabel="Top 20" />
      </ChipGroup>

      <ChipGroup label="Intake" badge={PREF_IS_PROTOTYPE.intake}>
        <Chip active={p.intake === null} onClick={() => set({ intake: null })}>
          Further out / flexible
        </Chip>
        {quarters.map((q) => (
          <Chip key={intakeKey(q)} active={p.intake !== null && intakeKey(p.intake) === intakeKey(q)} onClick={() => set({ intake: q })}>
            {intakeLabel(q)}
          </Chip>
        ))}
      </ChipGroup>
    </SectionCard>
  );
}

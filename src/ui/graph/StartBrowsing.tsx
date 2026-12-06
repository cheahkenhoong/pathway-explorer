import type { Country } from '../../types/graph';
import type { StepOption } from '../../graph/traversal';
import { COUNTRY_ORDER_ALL, TYPE_BUCKET_BLURB, TYPE_BUCKET_LABEL, levelSummaries } from '../../graph/stepBuckets';
import type { TypeBucket } from '../../graph/stepBuckets';

const FLAG: Record<Country, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };
const NAME: Record<Country, string> = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** All / 🇲🇾 / 🇬🇧 / 🇦🇺: narrows the levels (and their counts) to one country. Hidden when there is only one country to choose. */
function CountryChips({ countries, value, onChange }: { countries: Country[]; value: Country | 'ALL'; onChange: (c: Country | 'ALL') => void }) {
  if (countries.length < 2) return null;
  return (
    <div className="start-chips" role="group" aria-label="Country">
      {(['ALL', ...countries] as const).map((c) => (
        <button key={c} type="button" className="start-chip" aria-pressed={value === c} onClick={() => onChange(c)}>
          {c === 'ALL' ? 'All' : `${FLAG[c]} ${c}`}
        </button>
      ))}
    </div>
  );
}

const countriesIn = (options: StepOption[]): Country[] => COUNTRY_ORDER_ALL.filter((c) => options.some((o) => o.node.countryDestination === c));

interface LevelListProps {
  options: StepOption[];
  country: Country | 'ALL';
  onCountry: (c: Country | 'ALL') => void;
  openLevel: TypeBucket | null;
  onOpenLevel: (b: TypeBucket | null) => void;
  /** A level and country were settled: `${country}:${bucket}`, the same group key the rest of the menu uses. */
  onPickGroup: (groupKey: string) => void;
}

/**
 * "Build your path here" when the student has several levels to choose from (after SPM: Pre-University, Foundation, Diploma…): one card per
 * level with a plain line, how many options it has and which countries offer it. A level offered in one country goes straight on; one
 * offered in several opens its countries underneath. The chips narrow everything to one country.
 */
export function LevelList({ options, country, onCountry, openLevel, onOpenLevel, onPickGroup }: LevelListProps) {
  const levels = levelSummaries(options, country);
  return (
    <>
      <CountryChips countries={countriesIn(options)} value={country} onChange={onCountry} />
      <div className="start-levels">
        {levels.length === 0 && <p className="add-next-step__empty">Nothing at this level in that country.</p>}
        {levels.map((l) => {
          const cs = COUNTRY_ORDER_ALL.filter((c) => l.byCountry[c]);
          const open = openLevel === l.bucket;
          const several = cs.length > 1;
          return (
            <div key={l.bucket} className="start-level-wrap">
              <button
                type="button"
                className="start-level"
                aria-expanded={several ? open : undefined}
                onClick={() => (several ? onOpenLevel(open ? null : l.bucket) : onPickGroup(`${cs[0]}:${l.bucket}`))}
              >
                <span className="start-level__top">
                  <span className="start-level__name">{TYPE_BUCKET_LABEL[l.bucket]}</span>
                  <span className="start-level__count">{plural(l.total, 'option', 'options')}</span>
                </span>
                <span className="start-level__desc">{TYPE_BUCKET_BLURB[l.bucket]}</span>
                <span className="start-level__flags">
                  {cs.map((c) => (
                    <span key={c} className="start-flag">
                      {FLAG[c]} {c}
                    </span>
                  ))}
                </span>
              </button>
              {several && open && (
                <div className="start-level__countries">
                  {cs.map((c) => (
                    <button key={c} type="button" className="start-level__country" onClick={() => onPickGroup(`${c}:${l.bucket}`)}>
                      <span>
                        {FLAG[c]} {NAME[c]}
                      </span>
                      <span>{plural(l.byCountry[c] ?? 0, 'option', 'options')} ›</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

interface SingleLevelProps {
  options: StepOption[];
  country: Country | 'ALL';
  onCountry: (c: Country | 'ALL') => void;
  /** The level card was tapped: the next screen asks how to find the programme (by field of study or by university). */
  onOpenLevel: (bucket: TypeBucket) => void;
}

/**
 * "Build your path here" when only one level is left (after A-Level and similar: the Bachelor's): that level as one card with its countries
 * as a filter. Tapping the card goes on to how to find the programme (by field of study or by university), so that choice is never on the
 * same screen as the level. A professional route such as ACCA is not a separate card: it is listed among the fields of study.
 */
export function SingleLevel({ options, country, onCountry, onOpenLevel }: SingleLevelProps) {
  const levels = levelSummaries(options, country);
  const main = levels.find((l) => l.bucket !== 'other' && l.bucket !== 'professional');
  if (!main) return null;
  const cs = COUNTRY_ORDER_ALL.filter((c) => main.byCountry[c]);
  return (
    <>
      <p className="start-lead">
        {countriesIn(options).length > 1
          ? `The next level is ${TYPE_BUCKET_LABEL[main.bucket]}. Choose a country, or browse them all.`
          : `The next level is ${TYPE_BUCKET_LABEL[main.bucket]}, offered in ${NAME[cs[0]]} only.`}
      </p>
      <CountryChips countries={countriesIn(options)} value={country} onChange={onCountry} />
      <button type="button" className="start-level" onClick={() => onOpenLevel(main.bucket)}>
        <span className="start-level__top">
          <span className="start-level__name">{TYPE_BUCKET_LABEL[main.bucket]}</span>
          <span className="start-level__count">{plural(main.total, 'programme', 'programmes')} ›</span>
        </span>
        <span className="start-level__desc">{TYPE_BUCKET_BLURB[main.bucket]}</span>
        <span className="start-level__flags">
          {cs.map((c) => (
            <span key={c} className="start-flag">
              {FLAG[c]} {main.byCountry[c]}
            </span>
          ))}
        </span>
      </button>
    </>
  );
}

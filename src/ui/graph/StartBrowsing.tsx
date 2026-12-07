import { Fragment } from 'react';
import type { Country } from '../../types/graph';
import { TOP_UP_NAME, TopUpCard } from './TopUpPicker';
import type { StepOption } from '../../graph/traversal';
import { COUNTRY_ORDER_ALL, TYPE_BUCKET_BLURB, TYPE_BUCKET_LABEL, levelSummaries } from '../../graph/stepBuckets';
import type { TypeBucket } from '../../graph/stepBuckets';

const FLAG: Record<Country, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };
const NAME: Record<Country, string> = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** 🇲🇾 / 🇬🇧 / 🇦🇺: shows the levels (and their counts) for one country. There is no "All": the student always picks a country (Malaysia
 * to begin with). Hidden when there is only one country to choose. */
function CountryChips({ countries, value, onChange }: { countries: Country[]; value: Country; onChange: (c: Country) => void }) {
  if (countries.length < 2) return null;
  return (
    <div className="start-chips" role="group" aria-label="Country">
      {countries.map((c) => (
        <button key={c} type="button" className="start-chip" aria-pressed={value === c} onClick={() => onChange(c)}>
          {FLAG[c]} {c}
        </button>
      ))}
    </div>
  );
}

const countriesIn = (options: StepOption[]): Country[] => COUNTRY_ORDER_ALL.filter((c) => options.some((o) => o.node.countryDestination === c));

interface LevelListProps {
  options: StepOption[];
  country: Country;
  onCountry: (c: Country) => void;
  /** A level and country were settled: `${country}:${bucket}`, the same group key the rest of the menu uses. */
  onPickGroup: (groupKey: string) => void;
  /** "Diploma + UK Top-Up Degree": offered when some Diploma here leads to a UK final year. Shown under the Diploma card in Malaysia, and
   * after the UK's own levels. */
  topUp?: { fields: number; onOpen: () => void };
}

/**
 * "Build your path here" when the student has several levels to choose from (after SPM: Pre-University, Foundation, Diploma…): one card per
 * level with a plain line and how many options it has in the chosen country. The chips switch country (Malaysia first); a level card goes
 * straight on, as the country is already settled.
 */
export function LevelList({ options, country, onCountry, onPickGroup, topUp }: LevelListProps) {
  const levels = levelSummaries(options, country);
  const topUpText = country === 'MY' ? 'Top up with 1 year in the UK to receive a degree' : country === 'UK' ? 'Take your diploma in Malaysia, finish with 1 year in the UK' : null;
  const topUpCard = topUp && topUpText ? <TopUpCard key="uk-top-up" title={TOP_UP_NAME} description={topUpText} count={plural(topUp.fields, 'field', 'fields')} onOpen={topUp.onOpen} /> : null;
  // In Malaysia it follows the Diploma card; elsewhere it comes last.
  const afterDiploma = levels.some((l) => l.bucket === 'diploma');
  return (
    <>
      <CountryChips countries={countriesIn(options)} value={country} onChange={onCountry} />
      <div className="start-levels">
        {levels.length === 0 && <p className="add-next-step__empty">Nothing at this level in that country.</p>}
        {levels.map((l) => (
          <Fragment key={l.bucket}>
            <button type="button" className="start-level" onClick={() => onPickGroup(`${country}:${l.bucket}`)}>
              <span className="start-level__top">
                <span className="start-level__name">{TYPE_BUCKET_LABEL[l.bucket]}</span>
                <span className="start-level__count">{plural(l.total, 'option', 'options')}</span>
              </span>
              <span className="start-level__desc">{TYPE_BUCKET_BLURB[l.bucket]}</span>
            </button>
            {l.bucket === 'diploma' && topUpCard}
          </Fragment>
        ))}
        {!afterDiploma && topUpCard}
      </div>
    </>
  );
}

interface SingleLevelProps {
  options: StepOption[];
  country: Country;
  onCountry: (c: Country) => void;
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
  return (
    <>
      <p className="start-lead">
        {countriesIn(options).length > 1
          ? `The next level is ${TYPE_BUCKET_LABEL[main.bucket]}. Choose a country.`
          : `The next level is ${TYPE_BUCKET_LABEL[main.bucket]}, offered in ${NAME[country]} only.`}
      </p>
      <CountryChips countries={countriesIn(options)} value={country} onChange={onCountry} />
      <button type="button" className="start-level" onClick={() => onOpenLevel(main.bucket)}>
        <span className="start-level__top">
          <span className="start-level__name">{TYPE_BUCKET_LABEL[main.bucket]}</span>
          <span className="start-level__count">{plural(main.total, 'programme', 'programmes')} ›</span>
        </span>
        <span className="start-level__desc">{TYPE_BUCKET_BLURB[main.bucket]}</span>
      </button>
    </>
  );
}

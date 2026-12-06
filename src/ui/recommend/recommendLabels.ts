import type { BudgetTier, ConditionKey, Dest, PrefValues, QsPref } from '../../engines/recommendTypes';
import { intakeLabel } from '../../data/intake';
import { qsTopLabel } from '../../data/qsRanking';

export const DEST_LABEL: Record<Dest, string> = { MY: 'Malaysia', AU: 'Australia', UK: 'United Kingdom' };

export const TIER_LABEL: Record<BudgetTier, string> = { value: 'Value', standard: 'Standard', premium: 'Premium' };

export const PREF_LABEL: Record<ConditionKey, string> = {
  startPlace: 'Start',
  campusState: 'Location',
  campusType: 'Campus type',
  campusDistance: 'Distance',
  worldQs: 'QS world',
  subjectQs: 'QS subject',
  intake: 'Intake',
};

/** Preferences whose supporting data is placeholder / simulated rather than sourced. */
export const PREF_IS_PROTOTYPE: Partial<Record<ConditionKey, string>> = {
  campusType: 'Campus types are indicative',
  campusDistance: 'Distances are estimated from city coordinates',
  subjectQs: 'Subject rankings are simulated',
  intake: 'Intake months are typical patterns, not confirmed dates',
};

const qsLabel = (pref: QsPref): string => (pref === 'any' ? '' : pref === 'ranked' ? 'Ranked' : qsTopLabel(Number(pref.slice(3))));

/** A short, human summary of what the student set for a preference. */
export function prefSummary(key: ConditionKey, p: PrefValues): string {
  switch (key) {
    case 'startPlace':
      return p.start === 'malaysia' ? 'Start in Malaysia' : 'Straight overseas';
    case 'campusState': {
      const parts = [...p.myStates, ...p.abroadCountries.map((c) => DEST_LABEL[c])];
      return parts.join(', ');
    }
    case 'campusType':
      return p.campusType === 'city' ? 'City campus' : 'Out-of-town campus';
    case 'campusDistance':
      return {
        onCampus: 'Live on campus',
        within30: 'Within 30 min drive',
        over30SameState: '30+ min, same state',
        outOfState: 'Out of state',
        any: '',
      }[p.campusDistance];
    case 'worldQs':
      return qsLabel(p.worldQs);
    case 'subjectQs':
      return qsLabel(p.subjectQs);
    case 'intake':
      return p.intake ? intakeLabel(p.intake) : '';
  }
}

/** A destination as it reads mid-sentence: "Top 10 Universities in the UK". */
export const DEST_IN_SENTENCE: Record<Dest, string> = { MY: 'Malaysia', UK: 'the UK', AU: 'Australia' };

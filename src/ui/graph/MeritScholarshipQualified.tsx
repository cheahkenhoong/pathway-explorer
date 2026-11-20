import { computeFeeBreakdown, tierLadder, waiverRangeAcrossTiers, widestWaiverRange } from '../../engines/scholarships';
import { scholarships as meritScholarshipData, universities } from '../../graph/pathwayData';
import { ukScholarships } from '../../graph/ukPathwayData';
import { auScholarships } from '../../graph/auPathwayData';
import type { MeritTierInfo } from '../../graph/meritTier';
import type { GraphIndex } from '../../graph/traversal';
import type { GraphNode } from '../../types/graph';
import type { PathwayTreeNode } from '../../types/pathway';
import { formatCost, formatPercentRange } from '../../utils/format';

/** Independent copy of FeesScholarshipsButton.tsx's tier names (house convention: copies over coupling). */
const TIER_NAME: Record<string, string> = {
  T1: 'Tier 1 (top)',
  T2: 'Tier 2',
  T3: 'Tier 3',
  T4: 'Tier 4 (entry merit)',
  below: 'Below merit threshold',
};

interface Props {
  meritTier: MeritTierInfo | null;
  graphNode: GraphNode;
  treeNode: PathwayTreeNode;
  index: GraphIndex;
  /** The merit scholarship's own saving in RM (before any loan), when one applies. */
  meritDeduction: { min: number; max: number } | null;
  /** Short name of the qualification whose results unlock the scholarship, e.g. "IGCSE". */
  qualificationName: string;
  /** This card's tuition before any scholarship, used to size the potential saving; null when unknown. */
  grossFeeRange: { min: number; max: number } | null;
  /** Show the scheme table already expanded (the fees box does; it is the point of opening it). */
  openScheme?: boolean;
}

/** Once results are matched: "You Saved RMxx" in green, with the tier underneath. */
function SavedAmount({ deduction, headline, detail, provisional = false }: { deduction: { min: number; max: number } | null; headline: string; detail: string; provisional?: boolean }) {
  return (
    <div className="merit-qualified__saved">
      <p className="merit-qualified__saved-line">
        {deduction ? (provisional ? 'You could save ' : 'You Saved ') : 'Tuition waiver '}
        <strong className="merit-qualified__saved-amount">{deduction ? formatCost({ minMYR: deduction.min, maxMYR: deduction.max }) : headline}</strong>
      </p>
      <p className="merit-qualified__detail">{detail}</p>
    </div>
  );
}

/** While the results cannot be matched yet: the range the merit scholarship could be worth, in grey, then a prompt. */
function PotentialAmount({ range, qualificationName }: { range: { min: number; max: number } | null; qualificationName: string }) {
  return (
    <div className="merit-qualified__potential">
      {range && (
        <p className="merit-qualified__potential-line">
          Potential Savings <span className="merit-qualified__potential-amount">{formatCost({ minMYR: range.min, maxMYR: range.max })}</span>
        </p>
      )}
      <p className="merit-qualified__fill-note">Fill up {qualificationName} results to see if you qualify for any merit scholarship</p>
    </div>
  );
}

export function MeritScholarshipQualified({ meritTier, graphNode, treeNode, index, meritDeduction, qualificationName, grossFeeRange, openScheme = false }: Props) {
  const institutionId = treeNode.selectedInstitutionId;
  const institutionName = institutionId ? (index.graph.nodes[institutionId]?.name ?? null) : treeNode.customInstitutionName;
  const university = institutionId ? universities.find((u) => `inst-${u.id}` === institutionId) : undefined;
  const isUkAu = graphNode.countryDestination !== 'MY';

  // UK and Australia: a flat tuition scholarship per university, not a grade ladder.
  if (isUkAu) {
    const edge = institutionId ? index.graph.edges.find((e) => e.from === graphNode.id && e.to === institutionId) : undefined;
    const percent = edge?.offeringScholarshipPct;
    const rule = graphNode.countryDestination === 'UK' ? ukScholarships.rule : auScholarships.rule;
    if (percent === undefined) return null;
    return (
      <section className="merit-qualified">
        <h4 className="entry-popup-heading">Merit Scholarship Qualified</h4>
        <SavedAmount deduction={meritDeduction} headline={`${percent}%`} detail={`${percent}% tuition scholarship`} />
        <details className="merit-qualified__scheme" open={openScheme}>
          <summary>See {institutionName ?? 'the university'}'s Merit Scholarship Scheme</summary>
          <p className="merit-qualified__rule">{rule}</p>
        </details>
      </section>
    );
  }

  if (!meritTier) return null;

  const ladder =
    !meritTier.excluded && meritTier.diplomaProgressionNote === undefined
      ? tierLadder(meritTier.qualificationLabel, graphNode.field, university, meritScholarshipData, !graphNode.id.startsWith('foundation-'))
      : [];

  let result: React.ReactNode;
  if (meritTier.excluded) result = <p className="merit-qualified__note">{meritTier.reason ?? 'No merit scholarship applies here.'}</p>;
  else if (meritTier.diplomaProgressionNote) result = <p className="merit-qualified__note">{meritTier.diplomaProgressionNote}</p>;
  else if (meritTier.resultsPending || meritTier.tier === 'below' || !meritTier.tier) {
    // The most the scholarship could be worth at this university (or across universities when none is chosen).
    const applyMedDentExclusion = !graphNode.id.startsWith('foundation-');
    const waiverRange = university
      ? waiverRangeAcrossTiers(university, graphNode.field, meritScholarshipData, applyMedDentExclusion)
      : widestWaiverRange(graphNode.field, meritScholarshipData, applyMedDentExclusion);
    const potential = waiverRange && grossFeeRange ? computeFeeBreakdown(grossFeeRange, waiverRange).deductionMYR : null;
    result = <PotentialAmount range={potential} qualificationName={qualificationName} />;
  } else if (!institutionId && !treeNode.customInstitutionName) {
    // No university yet: the waiver is a range across all of them, so this is what the student could save, not what they have.
    result = (
      <SavedAmount
        provisional
        deduction={meritDeduction}
        headline={meritTier.waiver}
        detail={`${TIER_NAME[meritTier.tier]} · about ${meritTier.waiver} tuition waiver, depending on the university you choose`}
      />
    );
  } else result = <SavedAmount deduction={meritDeduction} headline={meritTier.waiver} detail={`${TIER_NAME[meritTier.tier]} · ${meritTier.waiver} tuition waiver`} />;

  return (
    <section className="merit-qualified">
      <h4 className="entry-popup-heading">Merit Scholarship Qualified</h4>
      {result}
      {ladder.length > 0 && (
        <details className="merit-qualified__scheme" open={openScheme}>
          <summary>See {institutionName ?? 'the university'}'s Merit Scholarship Scheme</summary>
          <table className="tier-ladder">
            <thead>
              <tr>
                <th>Tier</th>
                <th>Result needed</th>
                <th>Waiver</th>
              </tr>
            </thead>
            <tbody>
              {ladder.map((row) => (
                <tr key={row.tier} className={row.tier === meritTier.tier ? 'tier-ladder__row--current' : undefined}>
                  <td>{TIER_NAME[row.tier]}</td>
                  <td>{row.threshold ?? '—'}</td>
                  <td>{row.waiverPercent ? formatPercentRange(row.waiverPercent) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}

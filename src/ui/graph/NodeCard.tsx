import { useEffect, useState } from 'react';
import type { Country, EdgeKind, GraphNode } from '../../types/graph';
import type { EligibilityState } from '../../types/eligibility';
import type { FeeBreakdown } from '../../engines/scholarships';
import { formatCost, formatDuration, formatExactCost, formatExactDuration } from '../../utils/format';
import { useSpotlightShine } from '../../hooks/useSpotlight';
import { campusCardImagesFor } from '../../data/campusImages';
import { UniLogo } from '../media/UniLogo';

const COUNTRY_FLAG: Record<Country, string> = {
  MY: '🇲🇾',
  UK: '🇬🇧',
  AU: '🇦🇺',
};

const COUNTRY_LABEL: Record<Country, string> = {
  MY: 'Malaysia',
  UK: 'United Kingdom',
  AU: 'Australia',
};

/** Distinct from an eligibility verdict on purpose — this is about admission/cost CONFIDENCE for a
 * synthesized transfer node (which is never eligibility-gated, see graph/summary.ts's
 * nearestRealAncestor), not an academic verdict. */
const TRANSFER_ORIGIN_LABEL: Record<'official' | 'custom', string> = {
  official: '🎓 Official twinning arrangement',
  custom: '~ Not confirmed — subject to counsellor review',
};

/** Independent duplicate of EntryRequirementButton.tsx's own triState logic (see this codebase's
 * "independent literal copies over coupling" convention) — a compact eligibility badge on the
 * card itself, restored alongside the fuller-detail Entry Requirement Status button per explicit
 * user request. POTENTIAL (some, not all, required items met) stays grey rather than green — see
 * EntryRequirementButton.tsx's own triState doc comment. */
function triState(eligibility: EligibilityState | null): 'grey' | 'red' | 'green' {
  if (!eligibility || eligibility === 'UNKNOWN' || eligibility === 'POTENTIAL') return 'grey';
  if (eligibility === 'INELIGIBLE') return 'red';
  return 'green';
}

const TRI_STATE_LABEL: Record<'grey' | 'red' | 'green', string> = {
  grey: '? eligibility unknown',
  red: '✗ not eligible',
  green: '✓ eligible',
};

interface NodeCardProps {
  node: GraphNode;
  edgeKind?: EdgeKind;
  eligibility: EligibilityState | null;
  selected: boolean;
  isRoot: boolean;
  /** The starting card: the student is already there, so no fee is shown. */
  hideFees?: boolean;
  institutionName?: string | null;
  /** True when `institutionName` is a real university from the data (not a student-typed custom name),
   * so a campus photo can be looked up for it. */
  institutionIsReal?: boolean;
  /** Set once a specific institution is selected — a single fixed duration/cost, not a range. */
  fixedOffering?: { durationMonths: number; costMYR: number } | null;
  /** Set whenever a merit tier applies and a gross fee is known — a range before an institution
   * is selected, a single fixed figure once one is (see useMeritTier's waiverPercent doc). Shown
   * as a struck-through gross fee next to the net fee, so the discount is visible at a glance. */
  feeBreakdown?: FeeBreakdown | null;
  /** "Clean view" state (see types/pathway.ts's `minimized` doc comment) — when true, only the
   * icon, name, duration, fee, and selected institution name render; everything else (eligibility
   * badge, institution/scholarship counts, career captions, transfer badge, country flag) is
   * hidden. GraphCanvas.tsx hides this card's own detail BUTTONS (Entry Requirement/Fees &
   * Scholarships/Universities & Courses/Check Your Path/notes/Save Pathway) separately, outside
   * this component. */
  minimized?: boolean;
  onSelect: () => void;
  onRemove: () => void;
}

export function NodeCard({
  node,
  edgeKind,
  eligibility,
  selected,
  isRoot,
  hideFees = false,
  institutionName,
  institutionIsReal = false,
  fixedOffering,
  feeBreakdown,
  minimized = false,
  onSelect,
  onRemove,
}: NodeCardProps) {
  // "Build Your Pathways" in the Your Progress dropdown points here — only the root card ever
  // subscribes (see useSpotlight.ts), so this never lights up any other card.
  const spotlightShining = useSpotlightShine('starting-point', isRoot);
  // Campus photos fill the top of the card once a real university has been chosen; with several, arrows flip between them.
  const campusImages = !minimized && institutionIsReal ? campusCardImagesFor(institutionName) : [];
  const [photoIndex, setPhotoIndex] = useState(0);
  const [photoFor, setPhotoFor] = useState(institutionName);
  if (photoFor !== institutionName) {
    // A different university was chosen on this card: start again from its first photo.
    setPhotoFor(institutionName);
    setPhotoIndex(0);
  }
  const campus = campusImages.length > 0 ? campusImages[Math.min(photoIndex, campusImages.length - 1)] : null;
  // Fetch the other photos up front so flipping to one shows it straight away.
  const photoUrls = campusImages.map((c) => c.url).join('|');
  useEffect(() => {
    if (photoUrls === '') return;
    for (const url of photoUrls.split('|').slice(1)) new Image().src = url;
  }, [photoUrls]);
  const step = (by: number) => setPhotoIndex((i) => (i + by + campusImages.length) % campusImages.length);

  return (
    <div
      className={`node-card node-card--${node.type}${selected ? ' node-card--selected' : ''}${minimized ? ' node-card--minimized' : ''}${campus ? ' node-card--has-campus' : ''}${institutionName && !minimized ? ' node-card--flag-inline' : ''}${spotlightShining ? ' spotlight-shine' : ''}`}
    >
      {!minimized && edgeKind && edgeKind !== 'OPTIONAL' && (
        <span className={`edge-kind-badge edge-kind-badge--${edgeKind.toLowerCase()}`}>
          {edgeKind === 'REQUIRED' ? 'Required' : 'Recommended'}
        </span>
      )}
      {campus && campusImages.length > 1 && (
        // Outside the card's own button (a button cannot hold buttons), laid over the photo.
        <div className="node-card__campus-nav">
          <button type="button" className="node-card__campus-arrow node-card__campus-arrow--prev" onClick={() => step(-1)} aria-label="Previous campus photo">
            ‹
          </button>
          <span className="node-card__campus-dots" aria-hidden="true">
            {campusImages.map((_, i) => (
              <span key={i} className={`node-card__campus-dot${i === photoIndex ? ' node-card__campus-dot--active' : ''}`} />
            ))}
          </span>
          <button type="button" className="node-card__campus-arrow node-card__campus-arrow--next" onClick={() => step(1)} aria-label="Next campus photo">
            ›
          </button>
        </div>
      )}
      <button type="button" className="node-card__body" onClick={onSelect}>
        {campus && (
          <span className="node-card__campus">
            <img src={campus.url} alt={`${institutionName} campus`} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={campus.position ? { objectPosition: campus.position } : undefined} />
            {campus.credit && (
              <span className="node-card__campus-credit" title={`Photo: ${campus.credit} · ${campus.license} · via Wikimedia Commons`}>
                Photo: {campus.credit} · {campus.license}
              </span>
            )}
          </span>
        )}
        {!minimized && eligibility && (
          <span className={`node-card__eligibility-badge node-card__eligibility-badge--${triState(eligibility)}`}>
            {TRI_STATE_LABEL[triState(eligibility)]}
          </span>
        )}
        {institutionName && (
          <span className="node-card__institution-tag">
            <UniLogo name={institutionName} fallback={<span aria-hidden="true">🏫</span>} />
            <span className="node-card__institution-name">{institutionName}</span>
            {/* The country flag sits at the right end of this row, lined up with the ✕ below it. */}
            {!minimized && (
              <span className="node-card__flag node-card__flag--inline" title={COUNTRY_LABEL[node.countryDestination]} aria-hidden="true">
                {COUNTRY_FLAG[node.countryDestination]}
              </span>
            )}
          </span>
        )}
        <span className="node-card__name">{node.name}</span>
        {fixedOffering ? (
          <span className="node-card__meta node-card__meta--fixed">{formatExactDuration(fixedOffering.durationMonths)}</span>
        ) : (
          node.duration && <span className="node-card__meta">{formatDuration(node.duration)}</span>
        )}
        {hideFees ? null : feeBreakdown ? (
          <span className="node-card__meta node-card__fee">
            <s className="node-card__fee-gross">{formatCost({ minMYR: feeBreakdown.grossMYR.min, maxMYR: feeBreakdown.grossMYR.max })}</s>
            <span className="node-card__fee-net">{formatCost({ minMYR: feeBreakdown.netMYR.min, maxMYR: feeBreakdown.netMYR.max })}</span>
          </span>
        ) : fixedOffering ? (
          <span className="node-card__meta node-card__meta--fixed">{formatExactCost(fixedOffering.costMYR)}</span>
        ) : (
          node.cost && <span className="node-card__meta">{formatCost(node.cost)}</span>
        )}
        {!minimized && (
          <>
            {(node.type === 'career' || node.type === 'professional_requirement') && (
              <>
                {node.description && <span className="node-card__caption">{node.description}</span>}
                {node.careerSummary && <span className="node-card__caption">{node.careerSummary}</span>}
                {node.type === 'career' && (
                  <span className="node-card__caption">Postgraduate required: {node.postgraduateRequired ? 'Yes' : 'No'}</span>
                )}
                {node.registrationBody && <span className="node-card__caption">Registration body: {node.registrationBody}</span>}
              </>
            )}
            {node.transferMeta && (
              <span className={`transfer-badge transfer-badge--${node.transferMeta.origin}`}>
                {TRANSFER_ORIGIN_LABEL[node.transferMeta.origin]}
              </span>
            )}
          </>
        )}
      </button>
      <div className="node-card__actions">
        {!isRoot && (
          <button type="button" className="node-card__icon-btn node-card__icon-btn--danger" onClick={onRemove} title="Remove this branch">
            ✕
          </button>
        )}
      </div>
      {isRoot && (
        // Only a visual cue that the starting point can be changed or restarted: it opens the same Starting Point pop-up as the card.
        <button type="button" className="node-card__restart" onClick={onSelect} title="Restart: change your starting point" aria-label="Restart: change your starting point">
          ✕
        </button>
      )}
      {!minimized && !institutionName && (
        // A card with no university yet keeps its flag in the top-left corner.
        <span
          className="node-card__flag"
          title={COUNTRY_LABEL[node.countryDestination]}
          aria-hidden="true"
        >
          {COUNTRY_FLAG[node.countryDestination]}
        </span>
      )}
    </div>
  );
}

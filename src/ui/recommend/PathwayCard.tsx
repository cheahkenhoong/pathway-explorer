import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { Dest } from '../../engines/recommendTypes';
import { formatYears } from '../../engines/recommendReportView';
import { UniLogo } from '../media/UniLogo';
import { shortUniName } from '../../graph/shortUniName';

export interface PathwayStageView {
  /** The programme's own name, shown in the details ("Foundation in Business"). */
  name: string;
  /** The stage type in one or two words, shown on the stage bar ("Foundation", "Diploma", "Degree", "Master"). */
  label: string;
  /** The university running this stage; null for a generic or unnamed provider. */
  provider: string | null;
  /** Where the stage is studied. */
  country: Dest;
  years: number;
  /** Preformatted fee for this stage, e.g. "RM40k", "Est. RM40k" or "—". */
  fee: string;
}

export interface PathwayScholarship {
  pct: number;
  amount: string;
  net: string;
}

export type PathwayBadgeTone = 'ok' | 'warn' | 'info' | 'plain' | 'danger';

export interface PathwayBadge {
  label: ReactNode;
  tone: PathwayBadgeTone;
  /** Hover text, for a badge whose short label needs explaining. */
  title?: string;
}

interface Props {
  /** The university whose degree the student graduates with — the card's headline and biggest logo. */
  degreeFrom: { name: string; country: Dest };
  /** The pathway's shape in plain words: "Foundation + Degree", "Diploma + Degree" … */
  title: string;
  stages: PathwayStageView[];
  totalYears: number;
  /** Preformatted whole-pathway fee; null when unknown. */
  totalFee: string | null;
  /** Prefix the totals with "Est." (fees estimated from other programmes, not this route's own price). */
  estimated?: boolean;
  scholarship?: PathwayScholarship | null;
  /** At most a few short badges on the card face (guarantee, entry result, budget, a warning). */
  badges?: PathwayBadge[];
  /** Extra facts shown only when the details are open (requirements, notes, full warnings). */
  details?: ReactNode;
  checked: boolean;
  onToggle: () => void;
}

const COUNTRY: Record<Dest, { flag: string; name: string }> = {
  MY: { flag: '🇲🇾', name: 'Malaysia' },
  UK: { flag: '🇬🇧', name: 'UK' },
  AU: { flag: '🇦🇺', name: 'Australia' },
};

const MINOR_WORDS = new Set(['of', 'the', 'and', 'for', 'de', '&']);

/** "Lancaster University" → "LU", "University of the West of England" → "UWE". */
function initials(name: string): string {
  const letters = name
    .replace(/\(.*?\)/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w && !MINOR_WORDS.has(w.toLowerCase()))
    .map((w) => w[0].toUpperCase());
  return letters.slice(0, 3).join('') || '🎓';
}

/** A university emblem, or its initials in a tinted tile when the logo pack has none, so every card keeps its visual anchor. */
export function PathwayLogo({ name, size }: { name: string | null; size: 'sm' | 'md' | 'lg' | 'xl' }) {
  const cls = `pathway-logo pathway-logo--${size}`;
  if (!name) return <span className={`${cls} pathway-logo--initials`} aria-hidden="true">🏫</span>;
  return (
    <UniLogo
      name={name}
      className={cls}
      fallback={
        <span className={`${cls} pathway-logo--initials`} aria-hidden="true">
          {initials(name)}
        </span>
      }
    />
  );
}

/**
 * Where each part of a pathway is studied, as the crest plus the short university name and the stage ("APU 2 yrs → RMIT 1 yr", "UM Foundation 1 yr →
 * Imperial 3 yrs"). A plain Degree stage is just its years, since the row's title already says it is a degree. The full names are in the hover text and in Details.
 */
export function RoutePath({ stages, trailing }: { stages: { provider: string | null; label: string; years: number }[]; trailing?: ReactNode }) {
  const parts: { provider: string | null; stages: { label: string; years: number }[] }[] = [];
  for (const st of stages) {
    const last = parts[parts.length - 1];
    if (last && last.provider === st.provider) last.stages.push(st);
    else parts.push({ provider: st.provider, stages: [st] });
  }
  return (
    <span className="route-opt__path">
      {parts.map((part, k) => {
        const onlyDegree = part.stages.every((s) => s.label === 'Degree');
        const detail = onlyDegree ? formatYears(part.stages.reduce((n, s) => n + s.years, 0)) : part.stages.map((s) => `${s.label} ${formatYears(s.years)}`).join(' + ');
        return (
          <span key={k} className="route-opt__path-part" title={part.provider ?? undefined}>
            {k > 0 && <span className="route-opt__logo-arrow">→</span>}
            <PathwayLogo name={part.provider} size="sm" />
            <span>
              {part.provider && <strong className="route-opt__path-uni">{shortUniName(part.provider)}</strong>} {detail}
            </span>
          </span>
        );
      })}
      {trailing}
    </span>
  );
}

/**
 * One recommended pathway, shared by every recommendation screen, in the same plain row as the Pick and Choose lists: a tick, the shape
 * of the pathway in bold, where each part is studied underneath, the cost on the right, and a "Details" drop-down for the stage-by-stage
 * fees and notes. The tick and the Details button are separate controls, so opening the details never ticks.
 */
export function PathwayCard({ degreeFrom, title, stages, totalYears, totalFee, estimated = false, scholarship, badges = [], details, checked, onToggle }: Props) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const est = estimated ? 'Est. ' : '';
  const price = scholarship ? scholarship.net : totalFee ? `${est}${totalFee}` : 'Fee to be confirmed';
  const providers = new Set(stages.map((s) => s.provider));
  // A degree delivered entirely at one place but awarded by another university (a Foreign Award, 3+0).
  const awardedElsewhere = providers.size === 1 && !providers.has(degreeFrom.name);
  return (
    <div className={`route-opt${checked ? ' route-opt--on' : ''}`}>
      <div className="route-opt__line">
        <label className="route-opt__pick">
          <input type="checkbox" className="tick-checkbox" checked={checked} onChange={onToggle} aria-label={`Add ${degreeFrom.name} pathway to my canvas`} />
          <span className="route-opt__main">
            <strong>{title}</strong>
            <RoutePath
              stages={stages}
              trailing={
                <button type="button" className="route-opt__details route-opt__details--inline" aria-expanded={open} aria-controls={detailsId} onClick={(e) => (e.preventDefault(), setOpen(!open))}>
                  Details {open ? '▴' : '▾'}
                </button>
              }
            />
            {badges.length > 0 && (
              <span className="pathway-card__badges">
                {badges.map((b, i) => (
                  <span key={i} className={`pathway-badge pathway-badge--${b.tone}`} title={b.title}>
                    {b.label}
                  </span>
                ))}
              </span>
            )}
          </span>
        </label>
        <span className="route-opt__side">
          <strong>{price}</strong>
          <small>{formatYears(totalYears)}</small>
        </span>
      </div>
      {open && (
        <div className="pathway-card__details" id={detailsId}>
          {stages.map((s, i) => (
            <div key={`${s.name}-${i}`} className="pathway-stage">
              <PathwayLogo name={s.provider} size="sm" />
              <span className="pathway-stage__text">
                <span className="pathway-stage__name">
                  {s.name} <span className="pathway-stage__years">· {formatYears(s.years)}</span>
                </span>
                <span className="pathway-stage__provider">
                  {s.provider ?? 'Provider to be chosen'}
                  {s.country !== 'MY' && `, ${COUNTRY[s.country].name}`}
                </span>
              </span>
              <strong className="pathway-stage__fee">{s.fee}</strong>
            </div>
          ))}
          <div className="pathway-totals">
            <span className="pathway-totals__row pathway-totals__row--total">
              <span>
                {estimated ? 'Est. total' : 'Total'} · {formatYears(totalYears)}
                {stages.length > 1 && <span className="pathway-stage__years"> ({stages.map((s) => Math.round(s.years * 10) / 10).join('+')})</span>}
              </span>
              <span>{totalFee ?? '—'}</span>
            </span>
            {scholarship && (
              <>
                <span className="pathway-totals__row pathway-totals__row--scholarship">
                  <span>Scholarship ({scholarship.pct}%)</span>
                  <span>−{scholarship.amount}</span>
                </span>
                <span className="pathway-totals__row pathway-totals__row--net">
                  <span>Net fees</span>
                  <span>{scholarship.net}</span>
                </span>
              </>
            )}
          </div>
          {(awardedElsewhere || details) && (
            <div className="pathway-card__facts">
              {awardedElsewhere && (
                <span>
                  🎓 Awarded by {degreeFrom.name}
                  {degreeFrom.country !== stages[0].country && `, ${COUNTRY[degreeFrom.country].name}`}
                </span>
              )}
              {details}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

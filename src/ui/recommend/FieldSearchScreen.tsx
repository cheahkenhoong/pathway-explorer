import { useMemo, useRef, useState } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { GraphIndex } from '../../graph/traversal';
import { degreeProvidersFor, rootKindOf } from '../../graph/recommendCandidates';
import { fieldNameFor } from '../../graph/fieldCatalog';
import { shortQualificationName } from '../../graph/qualificationLabel';
import type { RouteStyle } from '../../engines/recommendReportView';
import { BUDGET_BANDS, FIELD_STYLE_ORDER, RANK_LIMITS, filterByBudget, filterByDest, filterByRank, groupByUniversity, paginate, routesByStyle, styleEmptyReason, universityCounts } from '../../engines/fieldRoutesView';
import type { BudgetBand, FieldRouteSort, RankLimit } from '../../engines/fieldRoutesView';
import type { Dest, RankedRoute } from '../../engines/recommendTypes';
import { DESTS } from '../../engines/recommendTypes';
import { DEST_LABEL } from './recommendLabels';
import { Chip } from './controls';
import { QS_UNRANKED_NOTE, QS_WORLD_TITLE, qsTopLabel } from '../../data/qsRanking';
import { AddToCanvasFooter } from './AddToCanvasFooter';
import { Pager } from './Pager';
import { UniGroupCard } from './UniGroupCard';
import { TopListShell } from './TopListShell';
import { useStudentCandidates } from './useStudentCandidates';

/** The four ways to get there, in plain words. */
const STYLE_COPY: Record<RouteStyle, { title: string; blurb: string }> = {
  local: { title: 'All in Malaysia', blurb: 'Study the whole degree at a Malaysian university.' },
  'local-predegree': { title: 'Start in Malaysia, then go overseas', blurb: 'Do your pre-university or foundation here first, then your degree in the UK or Australia.' },
  'local-transfer': { title: 'Twinning or transfer from Malaysia', blurb: 'Begin the degree in Malaysia, then move abroad to finish it.' },
  overseas: { title: 'Go straight overseas', blurb: 'Start your studies abroad from day one.' },
};

const FLAG: Record<Dest, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };

const NO_ROUTES: RankedRoute[] = [];
/** Someone who has already finished pre-university (A-Level, UEC, STPM…): going overseas means applying straight to the degree, and there is no pre-degree stage left to do. */
const PREU_OVERSEAS_COPY = (startName: string) => ({ title: `Go straight to a UK or Australian degree`, blurb: `Apply directly with your ${startName}: no pre-degree year needed.` });

const SORT_LABEL: Record<FieldRouteSort, string> = { cost: 'Lowest fees', years: 'Shortest', popular: 'Popular' };
const SORT_ORDER: FieldRouteSort[] = ['popular', 'cost', 'years'];

interface Props {
  fieldId: string;
  /** Set when the student searched for a university first: only routes that END at this university (a graph institution id) are shown. */
  uniId?: string;
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
  /** Opens the starting-point box (changing it clears the canvas; the box asks first). */
  onChangeStart?: () => void;
}

/**
 * The routes to one field of study, found by search, one decision at a time so there are never hundreds of cards on screen:
 * (1) how do you want to get there? (four options, each with how many pathways it has), then (2) that option's pathways, ten a page,
 * sorted by fees / length / popularity and narrowed by country. Routes start from the student's CURRENT starting point. Ticks are
 * kept across pages and options; "Add to canvas" adds the ticked routes as new pathways.
 */
export function FieldSearchScreen({ fieldId, uniId, index, rootGraphNodeId, onBack, onClose, onApply, onPlaced, onChangeStart }: Props) {
  const name = fieldNameFor(fieldId);
  const uniName = uniId ? (index.graph.nodes[uniId]?.name ?? null) : null;
  const { data, supported, noResults } = useStudentCandidates(index, rootGraphNodeId, fieldId);
  const [chosen, setChosen] = useState<RouteStyle | null>(null);
  const [country, setCountry] = useState<Dest | 'all'>('all');
  const [sort, setSort] = useState<FieldRouteSort>('popular');
  const [budget, setBudget] = useState<BudgetBand | null>(null);
  const [rank, setRank] = useState<RankLimit | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [selected, setSelected] = useState<Map<string, RankedRoute>>(new Map());
  const topRef = useRef<HTMLDivElement | null>(null);

  const startName = shortQualificationName(rootGraphNodeId, index.graph.nodes[rootGraphNodeId]);
  const providers = useMemo(() => Object.fromEntries(DESTS.map((d) => [d, degreeProvidersFor(index, d, fieldId).length])) as Record<Dest, number>, [index, fieldId]);
  const byStyle = useMemo(() => routesByStyle((data?.candidates ?? []).filter((c) => !uniId || c.finalUniId === uniId)), [data, uniId]);
  const total = FIELD_STYLE_ORDER.reduce((n, s) => n + byStyle[s].length, 0);
  const openStyles = FIELD_STYLE_ORDER.filter((s) => byStyle[s].length > 0);
  // From a start that is already past the pre-degree stage (A-Level, UEC, a Foundation or Diploma…), "start in Malaysia first" is not an option at all: leave it out rather than greying it.
  const rootKind = rootKindOf(rootGraphNodeId);
  const copy = (s: RouteStyle) => (s === 'overseas' && rootKind === 'preu' ? PREU_OVERSEAS_COPY(startName) : STYLE_COPY[s]);
  // For one university, a way that cannot lead there (a Malaysian route to an Australian university) is not offered at all, rather than greyed.
  const offered = FIELD_STYLE_ORDER.filter((s) => !(s === 'local-predegree' && rootKind !== 'secondary' && byStyle[s].length === 0) && !(uniId && byStyle[s].length === 0));
  // With only one way to get there, there is nothing to choose: go straight to its pathways.
  const style: RouteStyle | null = chosen ?? (openStyles.length === 1 ? openStyles[0] : null);

  const inStyle = style ? byStyle[style] : NO_ROUTES;
  const uniCounts = useMemo(() => universityCounts(inStyle), [inStyle]);
  const destsHere = DESTS.filter((d) => uniCounts.byDest[d] > 0);
  // One card per graduating university (its different Malaysian colleges are folded inside), in the order of each one's best route.
  const uniInfo = data?.uni ?? {};
  const inCountry = useMemo(() => filterByDest(inStyle, country), [inStyle, country]);
  const groups = useMemo(
    () => groupByUniversity(filterByRank(filterByBudget(inCountry, budget), rank, uniInfo), sort, { uni: uniInfo }),
    [inCountry, budget, rank, sort, data], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // How many universities each choice would leave, given the other filters, so a chip never leads to an empty list.
  const budgetCounts = useMemo(
    () => BUDGET_BANDS.map((b) => universityCounts(filterByRank(filterByBudget(inCountry, b), rank, uniInfo)).total),
    [inCountry, rank, data], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const rankCounts = useMemo(
    () => RANK_LIMITS.map((l) => universityCounts(filterByRank(filterByBudget(inCountry, budget), l, uniInfo)).total),
    [inCountry, budget, data], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const filtering = budget !== null || rank !== null;
  const page = paginate(groups, pageNo);

  const pick = (s: RouteStyle | null) => {
    setChosen(s);
    setCountry('all');
    setBudget(null);
    setRank(null);
    setPageNo(1);
  };
  const goPage = (n: number) => {
    setPageNo(n);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };
  const toggle = (route: RankedRoute) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(route.candidate.id)) next.delete(route.candidate.id);
      else next.set(route.candidate.id, route);
      return next;
    });
  const breakdown = (counts: Record<Dest, number>) =>
    DESTS.filter((d) => counts[d] > 0)
      .map((d) => `${FLAG[d]} ${DEST_LABEL[d]} ${counts[d]}`)
      .join(' · ');
  /** The route as flags: where the first part is done, an arrow, then the country (or countries) the degree is finished in. */
  const routeFlags = (s: RouteStyle, counts: Record<Dest, number>) => {
    const abroad = DESTS.filter((d) => d !== 'MY' && counts[d] > 0);
    if (s === 'local') return <span className="field-option__route" aria-hidden="true">{FLAG.MY}</span>;
    const away = abroad.map((d) => <span key={d}>{FLAG[d]}</span>);
    return (
      <span className="field-option__route" aria-hidden="true">
        {s !== 'overseas' && <span>{FLAG.MY}</span>}
        {s !== 'overseas' && <span className="field-option__arrow">→</span>}
        {away}
      </span>
    );
  };
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const reasonText = (s: RouteStyle): string => {
    const why = styleEmptyReason(s, byStyle[s].length, providers);
    if (why === 'not-offered') return s === 'local' ? 'Not offered in Malaysia' : 'Not offered in the UK or Australia';
    return `No route from ${startName}`;
  };

  return (
    // One Back button: inside an option's pathways it goes back to the list of ways to get there; from that list it leaves the screen.
    <TopListShell title={uniName ? `${name} at ${uniName}` : `Pathways in ${name}`} onBack={style !== null && openStyles.length > 1 ? () => pick(null) : onBack} onClose={onClose}>
      <p className="field-search__start">
        Routes from <strong>{startName}</strong>
        {onChangeStart && (
          <>
            {' · '}
            <button type="button" className="recommend-link field-search__change" onClick={onChangeStart}>
              Change
            </button>
          </>
        )}
      </p>

      {!supported ? (
        <p className="recommend-note recommend-note--warn">Routes aren't available yet for this starting point. {onChangeStart && 'Choose a different one with Change above.'}</p>
      ) : total === 0 ? (
        <p className="recommend-note recommend-note--warn">
          There is no route to {name}{uniName ? ` at ${uniName}` : ''} from {startName}.{onChangeStart && ' A different starting point may open one: tap Change above.'}
        </p>
      ) : (
        <>
          {noResults && <p className="recommend-note">You haven't entered your {startName} results yet, so entry shows as not met. Enter them on your starting card to see where you qualify.</p>}

          {style === null ? (
            <section className="field-steps">
              <h3 className="field-steps__heading">How do you want to get there?</h3>
              <p className="field-steps__hint">Pick one to see its universities. Each university gathers every way of getting there into one card.</p>
              <div className="field-options">
                {offered.map((s) => {
                  const ways = byStyle[s].length;
                  const uni = universityCounts(byStyle[s]);
                  const count = uni.total;
                  return (
                    <button key={s} type="button" className="field-option" disabled={ways === 0} onClick={() => pick(s)}>
                      <span className="field-option__main">
                        <span className="field-option__title">{copy(s).title}</span>
                        {ways > 0 && routeFlags(s, uni.byDest)}
                        <span className="field-option__blurb">{copy(s).blurb}</span>
                        {(ways === 0 || !uniId) && <span className="field-option__where">{ways > 0 ? breakdown(uni.byDest) : reasonText(s)}</span>}
                      </span>
                      <span className="field-option__count">
                        <strong>{uniId ? ways : count}</strong>
                        <small>{uniId ? (ways === 1 ? 'way' : 'ways') : count === 1 ? 'university' : 'universities'}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
              {!uniId && offered.length < FIELD_STYLE_ORDER.length && (
                <p className="field-steps__note">
                  "Start in Malaysia, then go overseas" isn't shown: that route is for doing a pre-university or foundation year first, and you've already finished {startName}.
                </p>
              )}
            </section>
          ) : (
            <section className="field-steps" ref={topRef}>
              <h3 className="field-steps__heading">{copy(style).title}</h3>
              <p className="field-steps__hint">
                {copy(style).blurb} {uniName ? `${plural(inStyle.length, 'way', 'ways')} to get to ${uniName}.` : `${plural(uniCounts.total, 'university', 'universities')}, ${plural(inStyle.length, 'way', 'ways')} to get there.`}
              </p>

              <div className="field-filters">
                {destsHere.length > 1 && (
                  <div className="recommend-chips" role="group" aria-label="Country">
                    <Chip active={country === 'all'} onClick={() => (setCountry('all'), setPageNo(1))}>
                      All · {uniCounts.total}
                    </Chip>
                    {destsHere.map((d) => (
                      <Chip key={d} active={country === d} onClick={() => (setCountry(d), setPageNo(1))}>
                        {DEST_LABEL[d]} · {uniCounts.byDest[d]}
                      </Chip>
                    ))}
                  </div>
                )}
                {!uniId && (
                <div className="recommend-chips" role="group" aria-label="Budget">
                  <span className="field-filters__label">Budget</span>
                  <Chip active={budget === null} onClick={() => (setBudget(null), setPageNo(1))}>
                    Any
                  </Chip>
                  {BUDGET_BANDS.map((b, i) =>
                    budgetCounts[i] > 0 || budget?.id === b.id ? (
                      <Chip key={b.id} active={budget?.id === b.id} onClick={() => (setBudget(b), setPageNo(1))}>
                        {b.label} · {budgetCounts[i]}
                      </Chip>
                    ) : null,
                  )}
                </div>
                )}
                {!uniId && (
                <div className="recommend-chips" role="group" aria-label="University ranking">
                  <span className="field-filters__label">QS World</span>
                  <Chip active={rank === null} onClick={() => (setRank(null), setPageNo(1))}>
                    Any
                  </Chip>
                  {RANK_LIMITS.map((l, i) =>
                    rankCounts[i] > 0 || rank === l ? (
                      <Chip key={l} active={rank === l} onClick={() => (setRank(l), setPageNo(1))}>
                        {qsTopLabel(l)} · {rankCounts[i]}
                      </Chip>
                    ) : null,
                  )}
                </div>
                )}
                {!uniId && (
                <div className="recommend-chips" role="group" aria-label="Sort by">
                  <span className="field-filters__label">Sort by</span>
                  {SORT_ORDER.map((k) => (
                    <Chip key={k} active={sort === k} onClick={() => (setSort(k), setPageNo(1))}>
                      {SORT_LABEL[k]}
                    </Chip>
                  ))}
                </div>
                )}
              </div>

              {rank !== null && <p className="field-steps__note">{QS_WORLD_TITLE}. {QS_UNRANKED_NOTE}</p>}
              {groups.length === 0 && filtering && (
                <p className="recommend-note">
                  No university matches these filters.{' '}
                  <button type="button" className="recommend-link" onClick={() => (setBudget(null), setRank(null), setPageNo(1))}>
                    Clear filters
                  </button>
                </p>
              )}
              <Pager page={page} onPage={goPage} noun="universities" />
              <div className="recommend-routes">
                {page.items.map((group) => (
                  // Keyed by sort and country too, so each card starts on its best route whenever the order changes.
                  <UniGroupCard key={`${group.uniId}|${sort}|${country}|${budget?.id ?? ''}|${rank ?? ''}`} group={group} selected={selected} onToggle={toggle} />
                ))}
              </div>
              {page.pages > 1 && <Pager page={page} onPage={goPage} noun="universities" />}
            </section>
          )}

          {(style !== null || selected.size > 0) && (
            <AddToCanvasFooter selected={selected} idleText="Tick the pathways you want to add" onApply={onApply} onPlaced={onPlaced} />
          )}
        </>
      )}
    </TopListShell>
  );
}

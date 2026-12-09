import { useMemo, useRef, useState } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { GraphIndex } from '../../graph/traversal';
import { degreeProvidersFor, rootKindOf } from '../../graph/recommendCandidates';
import { fieldNameFor } from '../../graph/fieldCatalog';
import { shortQualificationName } from '../../graph/qualificationLabel';
import type { RouteStyle } from '../../engines/recommendReportView';
import { BUDGET_BANDS, FIELD_STYLE_ORDER, filterByBudget, filterByDest, groupByUniversity, paginate, routesByStyle, styleEmptyReason, universityCounts } from '../../engines/fieldRoutesView';
import type { BudgetBand, FieldRouteSort } from '../../engines/fieldRoutesView';
import type { Dest, RankedRoute, RouteStage } from '../../engines/recommendTypes';
import { DESTS } from '../../engines/recommendTypes';
import { DEST_LABEL } from './recommendLabels';
import { Chip } from './controls';
import { AddToCanvasFooter } from './AddToCanvasFooter';
import { evaluateInstantWaivers, instantWaiverContextFor } from '../../graph/instantWaivers';
import { usePtptnSettings } from '../../hooks/usePtptn';
import { OnwardTransfers } from './OnwardTransfers';
import { hasOnwardRoutes, isListedMove } from '../../graph/transferNetwork';
import { onwardSourceOf } from '../../graph/recommendCandidates';
import { AddChainsFooter } from './AddChainsFooter';
import { CourseTickList } from './CourseTickList';
import { ProgrammeGroups } from './ProgrammeGroups';
import { validNextSteps } from '../../graph/traversal';
import { COURSE_LEVEL_LABEL, COURSE_LEVEL_ORDER, NO_COLLEGE_PREU, chainForOffering, courseLevelOf, courseOfferings } from '../../graph/programmeSearch';
import type { CourseLevel } from '../../graph/programmeSearch';
import { viaStageOf } from '../../graph/browse';
import type { BrowseLevel } from '../../graph/browse';
import { Pager } from './Pager';
import { UniGroupCard } from './UniGroupCard';
import { TopListShell } from './TopListShell';
import { useStudentCandidates } from './useStudentCandidates';
import { useStartInstitution } from './startInstitution';

/** The four ways to get there, in plain words. */
const STYLE_COPY: Record<RouteStyle, { title: string; blurb: string }> = {
  local: { title: 'All in Malaysia', blurb: 'Study the whole degree at a Malaysian university.' },
  'local-predegree': { title: 'Start in Malaysia, then go overseas', blurb: 'Do your pre-university or foundation here first, then your degree in the UK or Australia.' },
  'local-transfer': { title: 'Twinning or transfer from Malaysia', blurb: 'Begin the degree in Malaysia, then transfer to finish it: abroad, or at another Malaysian university.' },
  overseas: { title: 'Go straight overseas', blurb: 'Start your studies abroad from day one.' },
};

const FLAG: Record<Dest, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };

const NO_ROUTES: RankedRoute[] = [];
/** Someone who has already finished pre-university (A-Level, UEC, STPM…): going overseas means applying straight to the degree, and there is no pre-degree stage left to do. */
const PREU_OVERSEAS_COPY = (startName: string) => ({ title: `Go straight to a UK or Australian degree`, blurb: `Apply directly with your ${startName}: no pre-degree year needed.` });

const SORT_LABEL: Record<FieldRouteSort, string> = { cost: 'Lowest fees', years: 'Shortest', popular: 'Popular', qs: 'QS ranking' };
const SORT_ORDER: FieldRouteSort[] = ['popular', 'qs', 'cost', 'years'];

interface Props {
  fieldId: string;
  /** Set when the student searched for a university first: only routes that END at this university (a graph institution id) are shown. */
  uniId?: string;
  /** The level already chosen on the screen before. It is fixed here (Back changes it); without one, the level chips are offered. */
  initialLevel?: BrowseLevel;
  /** Under Pre-U → Degree: only routes through this one Pre-U programme (a graph node id such as 'a_level'). */
  preuNodeId?: string;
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
export function FieldSearchScreen({ fieldId, uniId: searchedUniId, initialLevel, preuNodeId, index, rootGraphNodeId, onBack, onClose, onApply, onPlaced, onChangeStart }: Props) {
  const name = fieldNameFor(fieldId);
  // A university looked into from a card ("see where you can transfer from…"), when the search was not already about one.
  const [focus, setFocus] = useState<string | null>(null);
  const uniId = searchedUniId ?? focus ?? undefined;
  const [pickedTab, setTab] = useState<'to' | 'from'>('to');
  const uniName = uniId ? (index.graph.nodes[uniId]?.name ?? null) : null;
  const { data, supported, noResults } = useStudentCandidates(index, rootGraphNodeId, fieldId, uniId, true, preuNodeId);
  const [chosen, setChosen] = useState<RouteStyle | null>(null);
  const [country, setCountry] = useState<Dest | 'all'>('all');
  const [sort, setSort] = useState<FieldRouteSort>('popular');
  const [budget, setBudget] = useState<BudgetBand | null>(null);
  const [pageNo, setPageNo] = useState(1);
  const [selected, setSelected] = useState<Map<string, RankedRoute>>(new Map());
  const topRef = useRef<HTMLDivElement | null>(null);
  // The level filter: a degree (the routes below), or just one step up to a course short of a degree (at one university, only its own).
  const [pickedLevel, setLevel] = useState<BrowseLevel>(initialLevel ?? 'degree');
  // "Foundation → Degree": the degree routes that go through that stage.
  const via = viaStageOf(pickedLevel);
  const baseLevel = (via ? 'degree' : pickedLevel) as 'degree' | CourseLevel;
  const [courseTicks, setCourseTicks] = useState<Set<string>>(new Set());
  const courses = useMemo(
    () =>
      courseOfferings(
        index,
        // Pre-University leads to any field; the other levels are this field's own.
        validNextSteps(index, rootGraphNodeId).filter((s) => s.node.type !== 'institution' && !NO_COLLEGE_PREU.has(s.node.id) && (courseLevelOf(s) === 'preu' || s.node.field === fieldId)),
      ).filter((o) => !uniId || o.instId === uniId),
    [index, rootGraphNodeId, fieldId, uniId],
  );
  const levels = COURSE_LEVEL_ORDER.filter((l) => courses.some((o) => o.level === l));
  // After a degree (or other stage with no degree routes) there is no "Degree" to show: open on what does follow.
  const level = baseLevel === 'degree' && !supported && levels.length > 0 ? levels[0] : baseLevel;
  const toggleCourse = (key: string) =>
    setCourseTicks((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const courseChains = courses.filter((o) => courseTicks.has(o.key)).map(chainForOffering);

  const startName = shortQualificationName(rootGraphNodeId, index.graph.nodes[rootGraphNodeId]);
  // Where the student already studies it (Foundation at APU): their routes leave from there.
  const startInstId = useStartInstitution();
  const startInstName = startInstId ? (index.graph.nodes[startInstId]?.name ?? null) : null;
  const providers = useMemo(() => Object.fromEntries(DESTS.map((d) => [d, degreeProvidersFor(index, d, fieldId).length])) as Record<Dest, number>, [index, fieldId]);
  const byStyle = useMemo(() => routesByStyle((data?.candidates ?? []).filter((c) => (!uniId || c.finalUniId === uniId) && (!via || c.stages.some((st) => st.kind === via && (!preuNodeId || via !== 'preu' || st.graphNodeId === preuNodeId))))), [data, uniId, via, preuNodeId]);
  const onward = useMemo(
    () => (uniId ? (data?.candidates ?? []).filter((c) => onwardSourceOf(c) === uniId && (c.topUp || isListedMove(uniId, c.finalUniId))).map((candidate) => ({ candidate, conditions: [], priorityMet: [], otherMet: 0 })) : []),
    [data, uniId],
  );
  const { originCountry } = usePtptnSettings();
  // The waivers a stage would get once on the canvas (the same rules its card uses).
  const waiversFor = (stage: RouteStage) => {
    const node = index.graph.nodes[stage.graphNodeId];
    if (!node) return [];
    return evaluateInstantWaivers(instantWaiverContextFor(node, stage.providerId, { rootGraphNodeId, originCountry }))
      .filter((entry) => entry.applies)
      .map((entry) => ({ label: entry.rule.label, amountMYR: entry.amountMYR }));
  };
  const openTransfers = (id: string) => (setFocus(id), setTab('from'), setChosen(null));
  const total = FIELD_STYLE_ORDER.reduce((n, s) => n + byStyle[s].length, 0);
  // A college with no degree of its own in this field has nothing "to" it: open on where its students can go.
  // The tab with nothing in it is greyed out, so the other one is shown.
  const tab = pickedTab === 'to' && total === 0 && onward.length > 0 ? 'from' : pickedTab === 'from' && onward.length === 0 ? 'to' : pickedTab;
  const openStyles = FIELD_STYLE_ORDER.filter((s) => byStyle[s].length > 0);
  // From a start that is already past the pre-degree stage (A-Level, UEC, a Foundation or Diploma…), "start in Malaysia first" is not an option at all: leave it out rather than greying it.
  const rootKind = rootKindOf(rootGraphNodeId);
  const copy = (s: RouteStyle) => {
    if (s === 'overseas' && rootKind === 'preu') return PREU_OVERSEAS_COPY(startName);
    if (startInstName && s === 'local') return { ...STYLE_COPY[s], blurb: `Study the whole degree at a Malaysian university: continue at ${startInstName}, or move to another.` };
    if (startInstName && s === 'local-transfer') return { ...STYLE_COPY[s], blurb: `Begin the degree at ${startInstName}, then transfer to finish it: abroad, or at another Malaysian university.` };
    return STYLE_COPY[s];
  };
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
  const groups = useMemo(() => {
    const found = groupByUniversity(filterByBudget(inCountry, budget), sort, { uni: uniInfo });
    // All in Malaysia: the university the student already studies at comes first.
    return startInstId && style === 'local' ? [...found.filter((g) => g.uniId === startInstId), ...found.filter((g) => g.uniId !== startInstId)] : found;
  }, [inCountry, budget, sort, data, startInstId, style]); // eslint-disable-line react-hooks/exhaustive-deps
  // How many universities each choice would leave, given the other filters, so a chip never leads to an empty list.
  const budgetCounts = useMemo(
    () => BUDGET_BANDS.map((b) => universityCounts(filterByBudget(inCountry, b)).total),
    [inCountry, data], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const filtering = budget !== null;
  const page = paginate(groups, pageNo);

  const pick = (s: RouteStyle | null) => {
    setChosen(s);
    setCountry('all');
    setBudget(null);
    setPageNo(1);
  };
  const goPage = (n: number) => {
    setPageNo(n);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };
  const toggle = (route: RankedRoute) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (!next.delete(route.candidate.id)) next.set(route.candidate.id, route);
      return next;
    });
  const breakdown = (counts: Record<Dest, number>) =>
    DESTS.filter((d) => counts[d] > 0)
      .map((d) => `${FLAG[d]} ${DEST_LABEL[d]} ${counts[d]}`)
      .join(' · ');
  /** The route as flags: where the first part is done, an arrow, then the country (or countries) the degree is finished in. */
  const routeFlags = (s: RouteStyle, counts: Record<Dest, number>) => {
    const abroad = DESTS.filter((d) => d !== 'MY' && counts[d] > 0);
    if (s === 'local' || (s === 'local-transfer' && abroad.length === 0)) return <span className="field-option__route" aria-hidden="true">{FLAG.MY}</span>;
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
    <TopListShell title={uniName ? `${name} at ${uniName}` : `Pathways in ${name}`} onBack={style !== null && openStyles.length > 1 && tab === 'to' ? () => pick(null) : focus ? () => (setFocus(null), setTab('to'), setChosen(null)) : onBack} onClose={onClose}>
      <p className="field-search__start">
        Routes from <strong>{startName}</strong>
        {startInstName && ` at ${startInstName}`}
        {onChangeStart && (
          <>
            {' · '}
            <button type="button" className="recommend-link field-search__change" onClick={onChangeStart}>
              Change
            </button>
          </>
        )}
      </p>

      {initialLevel === undefined && levels.length > 0 && (
        <div className="start-chips level-chips" role="group" aria-label="Level">
          {([...(supported ? (['degree'] as const) : []), ...levels] as const).map((l) => (
            <button key={l} type="button" className="start-chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
              {l === 'degree' ? 'Degree' : COURSE_LEVEL_LABEL[l]}
            </button>
          ))}
        </div>
      )}

      {uniId && uniName && level === 'degree' && supported && (
        <>
          <p className="uni-tabs__note">Universities that can transfer to and from {uniName}</p>
          <div className="uni-tabs" role="tablist" aria-label={uniName}>
            <button type="button" role="tab" aria-selected={tab === 'to'} className="uni-tabs__tab" disabled={total === 0} onClick={() => setTab('to')}>
              Transfer to
              <span className="uni-tabs__count">{total}</span>
            </button>
            <button type="button" role="tab" aria-selected={tab === 'from'} className="uni-tabs__tab" disabled={onward.length === 0} onClick={() => setTab('from')}>
              Transfer from
              <span className="uni-tabs__count">{onward.length}</span>
            </button>
          </div>
        </>
      )}

      {level === 'degree' && supported && uniId && tab === 'from' ? (
        <>
          <OnwardTransfers key={uniId} showEntry={!noResults} waiversFor={waiversFor} uniName={uniName ?? ''} fieldName={name} startName={startName} routes={onward} uniInfo={data?.uni ?? {}} selected={selected} onToggle={toggle} />
          {onward.length > 0 && <AddToCanvasFooter selected={selected} idleText="Tick the pathways you want to add" onApply={onApply} onPlaced={onPlaced} />}
        </>
      ) : level !== 'degree' ? (
        <>
          <h3 className="field-steps__heading">{level === 'preu' ? 'Pre-University courses (lead to any field)' : `${COURSE_LEVEL_LABEL[level]} in ${name}`}</h3>
          {level === 'preu' ? (
            <ProgrammeGroups offerings={courses.filter((o) => o.level === level)} selected={courseTicks} onToggle={toggleCourse} />
          ) : (
            <CourseTickList key={level} offerings={courses.filter((o) => o.level === level)} selected={courseTicks} onToggle={toggleCourse} lead="college" all={courses} />
          )}
          <AddChainsFooter chains={courseChains} idleText="Tick the courses you want to add" onApply={onApply} onPlaced={onPlaced} />
        </>
      ) : !supported ? (
        <p className="recommend-note recommend-note--warn">Routes aren't available yet for this starting point. {onChangeStart && 'Choose a different one with Change above.'}</p>
      ) : total === 0 ? (
        <p className="recommend-note recommend-note--warn">
          There is no route to {name}{uniName ? ` at ${uniName}` : ''} from {startName}.{onChangeStart && ' A different starting point may open one: tap Change above.'}
        </p>
      ) : (
        <>
          {noResults && <p className="recommend-note">Enter your {startName} results to see where you qualify.</p>}

          {style === null ? (
            <section className="field-steps">
              <h3 className="field-steps__heading">How do you want to get there?</h3>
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
                {copy(style).blurb} {uniName ? `${plural(inStyle.length, 'pathway', 'pathways')} to ${uniName}.` : `${plural(uniCounts.total, 'university', 'universities')}, ${plural(inStyle.length, 'way', 'ways')} to get there.`}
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

              {groups.length === 0 && filtering && (
                <p className="recommend-note">
                  No university matches these filters.{' '}
                  <button type="button" className="recommend-link" onClick={() => (setBudget(null), setPageNo(1))}>
                    Clear filters
                  </button>
                </p>
              )}
              <Pager page={page} onPage={goPage} noun="universities" />
              <div className="recommend-routes">
                {page.items.map((group) => (
                  // Keyed by sort and country too, so each card starts on its best route whenever the order changes.
                  <UniGroupCard
                    key={`${group.uniId}|${sort}|${country}|${budget?.id ?? ''}`}
                    group={group}
                    selected={selected}
                    onToggle={toggle}
                    showEntry={!noResults}
                    tag={startInstId && style === 'local' && group.uniId === startInstId ? 'Continue here' : undefined}
                    waiversFor={waiversFor}
                    onTransfers={hasOnwardRoutes(group.uniId) ? () => openTransfers(group.uniId) : undefined}
                  />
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

import { useEffect, useMemo, useRef, useState } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { validNextSteps } from '../../graph/traversal';
import { buildCandidateIndex, preuProgrammes, rootKindOf, trackFieldIds, trackStartOptions } from '../../graph/recommendCandidates';
import { stageReach } from '../../graph/stageReach';
import { browseByField } from '../../graph/browse';
import { fieldNameFor } from '../../graph/fieldCatalog';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { EMPTY_PICK, TRACK_NODE, templateView } from '../../graph/templateBuilder';
import type { FoundationTrack, PreKind, TemplatePick, UniOption } from '../../graph/templateBuilder';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import { formatYears, stageLabel } from '../../engines/recommendReportView';
import type { Dest, RouteStage } from '../../engines/recommendTypes';
import { useLeveledResults } from '../../hooks/useEligibility';
import { formatMYR } from '../../utils/format';
import { TopListShell } from './TopListShell';
import { StartLine } from './PickChooseScreens';
import { AddToCanvasFooter } from './AddToCanvasFooter';
import { AddChainsFooter } from './AddChainsFooter';
import { PathwayLogo } from './PathwayCard';
import { campusHeroImageFor } from '../../data/campusImages';
import { chainForOffering, courseLevelOf, courseOfferings } from '../../graph/programmeSearch';
import { topUpRoutesFrom } from '../../graph/ukTopUp';
import { customTransferRoute, degreeMonthsAt, transferTargets } from '../../graph/templateTransfer';
import { transferSplitsFor } from '../../graph/transferSplits';
import type { RankedRoute } from '../../engines/recommendTypes';
import { TYPE_BUCKET_BLURB } from '../../graph/stepBuckets';

const FLAG: Record<Dest, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };
const COUNTRY: Record<Dest, string> = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' };
const PRE_LABEL: Record<PreKind, string> = { foundation: 'Foundation', preu: 'Pre-University', diploma: 'Diploma' };
/** The ways to start, in the order and words of Start from Scratch. Certificate and Professional don't lead straight to a degree. */
const START_CHOICES: { key: string; label: string; blurb: string; icon: string; pre: PreKind | null; topUp?: boolean; level?: 'certificate' | 'professional' }[] = [
  { key: 'preu', label: 'Pre-University', blurb: TYPE_BUCKET_BLURB.preu, icon: '🎒', pre: 'preu' },
  { key: 'foundation', label: 'Foundation', blurb: TYPE_BUCKET_BLURB.foundation, icon: '📘', pre: 'foundation' },
  { key: 'diploma', label: 'Diploma', blurb: TYPE_BUCKET_BLURB.diploma, icon: '📜', pre: 'diploma' },
  { key: 'topup', label: 'Diploma + UK Top-Up Degree', blurb: 'Top up with 1 year in the UK to receive a degree', icon: '✈️', pre: 'diploma', topUp: true },
  { key: 'certificate', label: 'Certificate', blurb: TYPE_BUCKET_BLURB.certificate, icon: '🏅', pre: null, level: 'certificate' },
  { key: 'professional', label: 'Professional', blurb: TYPE_BUCKET_BLURB.professional, icon: '💼', pre: null, level: 'professional' },
];
const TERM_ICON: Record<Term, string> = { start: '🚀', degree: '🎓', transfer: '🔁' };
const TERM_TITLE: Record<Term, string> = { start: 'Start with', degree: 'Degree', transfer: 'Transfer' };

type Term = 'start' | 'degree' | 'transfer';

interface Props {
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
  onChangeStart?: () => void;
}

/**
 * "Start with Template": a pathway built as a formula, [Foundation | Pre-U | Diploma] + [Degree] + [Transfer] = pathway. Choosing a part
 * opens its options underneath (field of study, university, the years in each place), and each choice narrows the next. Every finished
 * formula is a real route, so it goes onto the canvas like any other (see graph/templateBuilder.ts).
 */
export function TemplateScreen({ index, rootGraphNodeId, onBack, onClose, onApply, onPlaced, onChangeStart }: Props) {
  const rootKind = rootKindOf(rootGraphNodeId);
  const needsPre = rootKind === 'secondary';
  const [raw, setRaw] = useState<TemplatePick>({ ...EMPTY_PICK, move: 'none' });
  const [active, setActive] = useState<Term>(needsPre ? 'start' : 'degree');
  // Certificate and Professional end the path (neither leads straight into a degree): a programme and a college, with no Degree or Transfer.
  const [level, setLevel] = useState<'certificate' | 'professional' | null>(null);
  const [courseNode, setCourseNode] = useState<string | null>(null);
  const [courseKey, setCourseKey] = useState<string | null>(null);
  const [startCountry, setStartCountry] = useState<Dest | null>(null);
  const [degreeCountry, setDegreeCountry] = useState<Dest | null>(null);
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();

  const trackNodeId = needsPre && raw.pre === 'foundation' && raw.track ? TRACK_NODE[raw.track] : undefined;
  const preuNodeId = needsPre && raw.pre === 'preu' && raw.preu ? raw.preu : undefined;
  // A general start (a Foundation track or a Pre-U programme) has no field of its own: the field is chosen under Degree.
  const generalNodeId = trackNodeId ?? preuNodeId;
  const data = useMemo(
    () => (rootKind && raw.field ? buildCandidateIndex({ index, fieldId: raw.field, rootNodeId: rootGraphNodeId, resultsByLevel, aggregateResultsByLevel, includeUpgrades: true, forTemplate: true, trackNodeId, preuNodeId }) : null),
    [rootKind, index, raw.field, rootGraphNodeId, resultsByLevel, aggregateResultsByLevel, trackNodeId, preuNodeId],
  );
  // A general Foundation track is chosen before any field, so its colleges come straight from the data.
  const trackProviders = useMemo(() => (generalNodeId ? trackStartOptions(index, generalNodeId) : []), [index, generalNodeId]);
  const preuList = useMemo(() => preuProgrammes(index), [index])
  const trackStarts = useMemo<UniOption[]>(() => trackProviders.map((t) => ({ id: t.id, name: t.name, dest: 'MY' })), [trackProviders]);
  // The route up to the degree. The transfer is free (any split, country and university, as in Build a transfer on the canvas): a listed arrangement comes from the engine, anything else is built below.
  const view = useMemo(() => templateView(data?.candidates ?? [], { ...raw, move: 'none', dest: null, split: null, target: null }, needsPre, data?.uni ?? {}, trackStarts), [data, raw, needsPre, trackStarts]);
  const known = useMemo(() => (raw.move !== 'none' && raw.target ? templateView(data?.candidates ?? [], raw, needsPre, data?.uni ?? {}, trackStarts).done : null), [data, raw, needsPre, trackStarts]);
  const { pick } = view;
  const panelRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const formulaRef = useRef<HTMLDivElement>(null);
  const picked = `${pick.pre}|${pick.field}|${pick.start}|${pick.degree}|${raw.move}|${raw.dest}|${raw.split}|${raw.target}`;
  const finished = raw.move === 'none' ? view.done !== null : !!raw.target && !!raw.split;
  const firstRun = useRef(true);

  // After a choice, bring whatever it just opened (the next dropdown, the year splits) into view if it sits below the fold.
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const frame = requestAnimationFrame(() => {
      const last = panelRef.current?.lastElementChild;
      const target = finished ? footerRef.current : last?.classList.contains('formula__slide') ? last.lastElementChild : last;
      target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [picked, finished]);

  // On a phone the formula scrolls sideways: slide the open part into view.
  useEffect(() => {
    const row = formulaRef.current;
    const card = row?.querySelector<HTMLElement>('.formula-card--on');
    if (!row || !card || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: row.scrollLeft + card.getBoundingClientRect().left - row.getBoundingClientRect().left - 2, behavior: 'smooth' });
  }, [active]);

  // The fields on offer: those with a Foundation or Diploma of their own, or any field for Pre-University and for a student past school.
  const nextOptions = useMemo(() => validNextSteps(index, rootGraphNodeId).filter((s) => s.node.type !== 'institution'), [index, rootGraphNodeId]);
  const reach = useMemo(() => stageReach(index, rootGraphNodeId), [index, rootGraphNodeId]);
  const areas = useMemo(
    () => browseByField(index, nextOptions, needsPre && pick.pre === 'foundation' ? 'foundation' : needsPre && pick.pre === 'diploma' ? 'diploma' : 'degree', reach.fields).areas,
    [index, nextOptions, needsPre, pick.pre, reach],
  );

  // The fields a general track leads into (any degree field except science, engineering and health for the Arts track).
  const trackAreas = useMemo(() => {
    if (!generalNodeId) return [];
    const allowed = trackFieldIds(index, generalNodeId);
    return browseByField(index, nextOptions, 'degree', reach.fields)
      .areas.map((a) => ({ ...a, fields: a.fields.filter((f) => allowed.has(f.id)) }))
      .filter((a) => a.fields.length > 0);
  }, [index, nextOptions, reach, generalNodeId]);

  const choose = (patch: Partial<TemplatePick>, goTo?: Term) => {
    setRaw((prev) => ({ ...prev, ...patch }));
    if (goTo) setActive(goTo);
  };
  const qs = (id: string) => data?.uni[id]?.qsWorld ?? null;
  const uniLabel = (u: UniOption) => `${FLAG[u.dest]} ${u.name}${qs(u.id) ? ` · QS #${qs(u.id)}` : ''}`;

  // Transfers start from a Malaysian degree, as on the canvas; the splits on offer follow that degree's own length.
  const degreeIsMY = view.degrees.find((u) => u.id === pick.degree)?.dest === 'MY';
  const sourceMonths = degreeIsMY && pick.field && pick.degree ? degreeMonthsAt(index, pick.field, pick.degree) : null;
  const splitOptions = useMemo(() => (sourceMonths ? transferSplitsFor(sourceMonths) : []), [sourceMonths]);
  const xferDest = raw.move !== 'none' ? raw.dest : null;
  const targetsIn = (d: Dest) => (degreeIsMY && pick.field ? transferTargets(index, pick.field, d, pick.degree) : []);
  const targetList = useMemo<UniOption[]>(
    () =>
      xferDest
        ? targetsIn(xferDest)
            .map((s) => ({ id: s.node.id, name: s.node.name, dest: xferDest }))
            .sort((a, b) => (data?.uni[a.id]?.qsWorld ?? Number.MAX_SAFE_INTEGER) - (data?.uni[b.id]?.qsWorld ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name))
        : [],
    [xferDest, pick.field, pick.degree, degreeIsMY, index, data], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const yearsAbroad = splitOptions.find((o) => o.label === raw.split)?.yearsAbroad;
  const built = useMemo<RankedRoute | null>(() => {
    const candidate = !known && view.done && xferDest && pick.field && raw.target && yearsAbroad ? customTransferRoute(view.done.candidate, index, pick.field, xferDest, raw.target, yearsAbroad) : null;
    return candidate ? { candidate, conditions: [], priorityMet: [], otherMet: 0 } : null;
  }, [known, view.done, xferDest, pick.field, raw.target, yearsAbroad, index]);
  const done: RankedRoute | null = raw.move === 'none' ? view.done : (known ?? built);
  const unlisted = raw.move !== 'none' && !known && built !== null;
  const selected = useMemo(() => new Map(done ? [[done.candidate.id, done]] : []), [done]);
  const startName = shortQualificationName(rootGraphNodeId, index.graph.nodes[rootGraphNodeId]);
  const uniName = (id: string | null) => (id ? (view.degrees.find((u) => u.id === id)?.name ?? view.starts.find((u) => u.id === id)?.name ?? targetList.find((u) => u.id === id)?.name ?? null) : null);
  const fieldName = pick.field ? fieldNameFor(pick.field) : null;
  const preLabel = pick.pre ? PRE_LABEL[pick.pre] : 'Start';
  const startTitle = pick.pre ? (pick.topUp ? 'Diploma + UK Top-Up' : PRE_LABEL[pick.pre]) : 'Choose';
  const topUpFields = useMemo(() => new Set(topUpRoutesFrom(index, nextOptions).map((r) => r.fieldId)), [index, nextOptions]);
  const hasLevel = (l: 'certificate' | 'professional') => nextOptions.some((o) => courseLevelOf(o) === l);
  const levelOptions = useMemo(() => (level ? nextOptions.filter((o) => courseLevelOf(o) === level) : []), [level, nextOptions]);
  const offeringsOf = (nodeId: string | null) => (nodeId ? courseOfferings(index, levelOptions.filter((o) => o.node.id === nodeId)) : []);
  const courseOfferingList = useMemo(() => offeringsOf(courseNode), [courseNode, levelOptions, index]); // eslint-disable-line react-hooks/exhaustive-deps
  const offering = courseOfferingList.find((o) => o.key === courseKey) ?? null;
  const pickLevel = (l: 'certificate' | 'professional' | null) => {
    setLevel(l);
    setCourseNode(null);
    setCourseKey(null);
    setActive('start');
    if (l) choose({ pre: null, topUp: false, track: null, preu: null, field: null, start: null });
  };

  const chosen = START_CHOICES.find((c) => (c.level ? level === c.level : level === null && pick.pre === c.pre && pick.topUp === Boolean(c.topUp)));
  const startPicked = level !== null || pick.pre !== null;
  // Back to the list of starts (Pre-U, Foundation, Diploma…): clears the start and what hangs off it.
  const startBack = () => {
    setLevel(null);
    setCourseNode(null);
    setCourseKey(null);
    choose({ pre: null, topUp: false, track: null, preu: null, field: null, start: null });
  };

  const countriesOf = (list: UniOption[]) => (['MY', 'UK', 'AU'] as const).filter((d) => list.some((u) => u.dest === d));
  // Where the course before the degree is taken: the countries on offer, then the universities in the one showing.
  const startCountries = countriesOf(view.starts);
  const startDest = startCountry && startCountries.includes(startCountry) ? startCountry : ((pick.start ? view.starts.find((u) => u.id === pick.start)?.dest : null) ?? startCountries[0]);
  // The degree's university: the one the Foundation/Pre-U/Diploma was taken at comes first, and its country is the one showing to begin with.
  const sameUni = needsPre && pick.start ? view.degrees.find((u) => u.id === pick.start) : undefined;
  const degreeCountries = countriesOf(view.degrees);
  const degreeDest = degreeCountry && degreeCountries.includes(degreeCountry) ? degreeCountry : ((pick.degree ? view.degrees.find((u) => u.id === pick.degree)?.dest : null) ?? sameUni?.dest ?? degreeCountries[0]);
  const degreesHere = view.degrees.filter((u) => u.dest === degreeDest);
  const sameHere = degreesHere.filter((u) => u.id === sameUni?.id);
  const otherHere = degreesHere.filter((u) => u.id !== sameUni?.id);
  const differentUni = needsPre && !!pick.start && !!pick.degree && pick.degree !== pick.start;
  const general = !!(pick.track || pick.preu);
  const startReady = !needsPre || (!!pick.pre && (!!pick.field || general) && !!pick.start);

  const uniOptions = (list: UniOption[]) =>
    list.map((u) => (
      <option key={u.id} value={u.id}>
        {uniLabel(u)}
      </option>
    ));
  const countryChips = (label: string, countries: readonly Dest[], current: Dest | undefined, onPick: (d: Dest) => void) =>
    countries.length > 1 && (
      <div className="start-chips" role="group" aria-label={label}>
        {countries.map((d) => (
          <button key={d} type="button" className="start-chip" aria-pressed={current === d} onClick={() => onPick(d)}>
            {FLAG[d]} {COUNTRY[d]}
          </button>
        ))}
      </div>
    );
  const TRACK_LABEL: Record<FoundationTrack, string> = { arts: 'Foundation (Arts track)', science: 'Foundation (Science track)' };
  const fieldOptions = (list: typeof areas) =>
    list.map((a) => (
      <optgroup key={a.name} label={a.name}>
        {a.fields.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </optgroup>
    ));
  // Under Start: a field (its own Foundation, like "Foundation (Pharmacy track)") or, for a Foundation, a general track that leaves the field for later.
  const startFieldSelect = (
    <label className="formula__field">
      {pick.pre === 'foundation' ? 'Field or track' : 'Field of study'}
      <select
        className="formula__select"
        value={pick.track ? `track:${pick.track}` : (pick.field ?? '')}
        onChange={(e) => {
          const v = e.target.value;
          if (v.startsWith('track:')) choose({ track: v.slice(6) as FoundationTrack, field: null });
          else choose({ track: null, field: v || null });
        }}
      >
        <option value="">Choose a field…</option>
        {pick.pre === 'foundation' && (
          <optgroup label="Flexible: pick your field later">
            <option value="track:science">{TRACK_LABEL.science}</option>
            <option value="track:arts">{TRACK_LABEL.arts}</option>
          </optgroup>
        )}
        {fieldOptions(pick.topUp ? areas.map((a) => ({ ...a, fields: a.fields.filter((f) => topUpFields.has(f.id)) })).filter((a) => a.fields.length > 0) : areas)}
      </select>
    </label>
  );
  // Pre-University isn't tied to a field: pick the programme (A-Level, IB, …), then where to take it.
  const preuSelect = (
    <label className="formula__field">
      Programme
      <select className="formula__select" value={pick.preu ?? ''} onChange={(e) => choose({ preu: e.target.value || null, start: null })}>
        <option value="">Choose a programme…</option>
        {preuList.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
  // Under Degree: the field, when none was chosen under Start (a student past school, or a general Foundation track).
  const degreeFieldSelect = (
    <label className="formula__field">
      Field of study
      <select className="formula__select" value={pick.field ?? ''} onChange={(e) => choose({ field: e.target.value || null })}>
        <option value="">Choose a field…</option>
        {fieldOptions(general ? trackAreas : areas)}
      </select>
    </label>
  );

  // The programme each part of the formula stands for, read from the cheapest route still open, shown as a card like the canvas's.
  const open = done?.candidate ?? view.left[0]?.candidate;
  const stageCard = (stage: RouteStage | undefined, remainder = false): CardInfo | null => {
    if (!stage) return null;
    const gross = stage.costMYR;
    const net = gross - (stage.scholarship?.amountMYR ?? 0);
    return {
      uni: stage.providerName,
      flag: FLAG[stage.location],
      name: `${index.graph.nodes[stage.graphNodeId]?.name ?? stageLabel(stage)}${remainder ? ` — remainder at ${stage.providerName}` : ''}`,
      years: formatYears(stage.years),
      gross: net < gross ? formatMYR(gross) : null,
      net: formatMYR(net),
    };
  };
  const degreeStages = open?.stages.filter((st) => st.kind === 'degree') ?? [];
  const trackStart = general && !pick.field ? trackProviders.find((t) => t.id === pick.start) : undefined;
  const startCard =
    needsPre && pick.pre && pick.start
      ? trackStart
        ? { uni: trackStart.name, flag: FLAG.MY, name: index.graph.nodes[generalNodeId ?? '']?.name ?? PRE_LABEL[pick.pre!], years: formatYears(trackStart.years), gross: null, net: formatMYR(trackStart.costMYR) }
        : stageCard(open?.stages.find((st) => st.kind === pick.pre))
      : null;
  const levelCard: CardInfo | null = offering
    ? { uni: offering.instName ?? 'No particular college yet', flag: FLAG[offering.country], name: offering.option.node.name, years: offering.months != null ? formatYears(offering.months / 12) : '', gross: null, net: offering.costMYR != null ? formatMYR(offering.costMYR) : '' }
    : null;
  const degreeCard = pick.degree ? stageCard(degreeStages[0]) : null;
  const transferCard = raw.move !== 'none' && raw.target && done ? stageCard(degreeStages[degreeStages.length - 1], true) : null;

  if (!rootKind) {
    return (
      <TopListShell title="Build from a template" onBack={onBack} onClose={onClose}>
        <StartLine index={index} rootGraphNodeId={rootGraphNodeId} onChangeStart={onChangeStart} />
        <p className="recommend-note recommend-note--warn">A template starts from school, a Foundation, Pre-University or a Diploma. Choose a different starting point, or build from scratch.</p>
      </TopListShell>
    );
  }

  const transferCountry = (d: Dest | 'none') => (d === 'none' ? { move: 'none' as const, dest: null } : { move: d === 'MY' ? ('local' as const) : ('overseas' as const), dest: d });

  return (
    <TopListShell title="Build from a template" onBack={onBack} onClose={onClose}>
      <StartLine index={index} rootGraphNodeId={rootGraphNodeId} onChangeStart={onChangeStart} />

      <p className="formula-banner">
        Don't worry! Choose first, <mark>you can change later.</mark> ✨
      </p>

      <div className="formula" role="group" aria-label="Your pathway" ref={formulaRef}>
        {needsPre ? (
          <FormulaCard term="start" label="Start" icon={TERM_ICON.start} info={level ? levelCard : startCard} title={level ? (level === 'certificate' ? 'Certificate' : 'Professional') : startTitle} hint={level ? ([courseNode ? index.graph.nodes[courseNode]?.name : null].filter(Boolean).join(' · ') || 'Pick a programme') : pick.pre ? ([pick.track ? TRACK_LABEL[pick.track].replace('Foundation ', '') : pick.preu ? (index.graph.nodes[pick.preu]?.name ?? null) : fieldName, uniName(pick.start)].filter(Boolean).join(' · ') || 'Pick a field and university') : 'Foundation, Pre-U or Diploma'} active={active === 'start'} onClick={() => setActive('start')} />
        ) : (
          <FormulaCard term="from" label="From" icon="📍" info={null} title={startName} hint="Your starting point" active={false} locked />
        )}
        <span className="formula__op" aria-hidden="true">
          +
        </span>
        <FormulaCard
          term="degree"
          label="Degree"
          icon={TERM_ICON.degree}
          info={degreeCard}
          title={level ? 'Not needed' : 'Choose'}
          locked={level !== null}
          hint={level ? 'This path ends here' : pick.field && (!needsPre || pick.start) ? [fieldName, view.degreeYears].filter(Boolean).join(' · ') : needsPre ? (startReady ? 'Choose a field' : 'Pick your start first') : 'Field and university'}
          active={active === 'degree'}
          onClick={() => setActive('degree')}
        />
        <span className="formula__op" aria-hidden="true">
          +
        </span>
        <FormulaCard
          term="transfer"
          label="Transfer"
          icon={TERM_ICON.transfer}
          info={transferCard}
          locked={level !== null}
          title={level ? 'Not needed' : !pick.degree ? 'Choose' : raw.move === 'none' ? 'No transfer' : (raw.split ?? 'Choose')}
          hint={level ? 'This path ends here' : !pick.degree ? 'Optional' : raw.move === 'none' ? 'Same university' : raw.dest ? COUNTRY[raw.dest] : 'Choose a country'}
          active={active === 'transfer'}
          onClick={() => setActive('transfer')}
        />
      </div>

      {differentUni && (
        <p className="formula__warn" role="note">
          ⚠️ Not the same university as your {preLabel}. Entry and credit recognition aren't guaranteed: check with the university.
        </p>
      )}

      {unlisted && (
        <p className="formula__warn" role="note">
          ⚠️ This transfer isn't a listed arrangement. Entry and credit recognition aren't guaranteed: check with both universities.
        </p>
      )}

      <section className="formula__panel" data-term={active} key={active} ref={panelRef} aria-label="Options">
        {active === 'start' && needsPre && (
          <>
            {!startPicked && <PanelTitle term="start" hint="Course, field and where you take it" />}
            {!startPicked && (
              <div className="formula__choices">
                {START_CHOICES.filter((c) => (c.level ? hasLevel(c.level) : c.topUp ? topUpFields.size > 0 : true)).map((c) => {
                  const on = c.level ? level === c.level : level === null && pick.pre === c.pre && pick.topUp === Boolean(c.topUp);
                  return (
                    <button key={c.key} type="button" className="formula__choice" aria-pressed={on} onClick={() => (c.level ? !on && pickLevel(c.level) : c.pre && !on && (setLevel(null), setCourseNode(null), setCourseKey(null), choose({ pre: c.pre, topUp: Boolean(c.topUp), track: null, preu: null, field: null, start: null })))}>
                      <span className="formula__choice-icon" aria-hidden="true">
                        {c.icon}
                      </span>
                      <strong>{c.label}</strong>
                      <small>{c.blurb}</small>
                    </button>
                  );
                })}
              </div>
            )}
            {startPicked && (
              <div className="formula__slide">
                <div className="formula__drill-head">
                  <button type="button" className="formula__back" onClick={startBack} aria-label="Back to the start choices">
                    ‹
                  </button>
                  <span className="formula__choice-icon" aria-hidden="true">
                    {chosen?.icon}
                  </span>
                  <span>
                    <strong>{chosen?.label}</strong>
                    <small>{chosen?.blurb}</small>
                  </span>
                </div>
              {level && (
                <>
                  <label className="formula__field">
                    Programme
                    <select
                      className="formula__select"
                      value={courseNode ?? ''}
                      onChange={(e) => {
                        const node = e.target.value || null;
                        setCourseNode(node);
                        const list = offeringsOf(node);
                        setCourseKey(list.length === 1 ? list[0].key : null);
                      }}
                    >
                      <option value="">Choose a programme…</option>
                      {levelOptions.map((o) => (
                        <option key={o.node.id} value={o.node.id}>
                          {o.node.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {courseOfferingList.some((o) => o.instId) && (
                    <label className="formula__field">
                      {level === 'certificate' ? 'Certificate' : 'Professional'} at
                      <select className="formula__select" value={courseKey ?? ''} onChange={(e) => setCourseKey(e.target.value || null)}>
                        <option value="">Choose a college…</option>
                        {courseOfferingList.map((o) => (
                          <option key={o.key} value={o.key}>
                            {`${FLAG[o.country]} ${o.instName ?? 'No particular college yet'}${o.costMYR != null ? ` · ${formatMYR(o.costMYR)}` : ''}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}
              {!level && (pick.pre === 'preu' ? preuSelect : pick.pre && startFieldSelect)}
              {!level && pick.pre && (pick.field || general) && (
                <>
                  {view.starts.length === 0 && <p className="formula__note">Nothing offers that combination. Try another choice.</p>}
                  {countryChips('Country', startCountries, startDest, (d) => (setStartCountry(d), pick.start && view.starts.find((u) => u.id === pick.start)?.dest !== d && choose({ start: null })))}
                  {view.starts.length > 0 && (
                    <label className="formula__field">
                      {PRE_LABEL[pick.pre]} at
                      <select className="formula__select" value={pick.start ?? ''} onChange={(e) => choose({ start: e.target.value || null }, e.target.value ? 'degree' : undefined)}>
                        <option value="">Choose a university…</option>
                        {uniOptions(view.starts.filter((u) => u.dest === startDest))}
                      </select>
                    </label>
                  )}
                </>
              )}
              </div>
            )}
          </>
        )}

        {active === 'degree' && (
          <>
            <PanelTitle term="degree" hint="Where do you want to graduate?" />
            {!startReady ? (
              <p className="formula__note">Pick your {pick.pre ? PRE_LABEL[pick.pre] : 'Foundation, Pre-U or Diploma'}, field and university under Start first.</p>
            ) : (
              <>
                {(!needsPre || general) && degreeFieldSelect}
                {pick.field && view.degreeYears && (
                  <p className="formula__note">
                    {fieldName} degree: <strong>{view.degreeYears}</strong>. That sets the years you can split between two universities.
                  </p>
                )}
                {pick.field && view.degrees.length > 0 && (
                  <>
                    {countryChips('Country', degreeCountries, degreeDest, (d) => (setDegreeCountry(d), pick.degree && view.degrees.find((u) => u.id === pick.degree)?.dest !== d && choose({ degree: null })))}
                    <label className="formula__field">
                      Degree at
                      <select className="formula__select" value={pick.degree ?? ''} onChange={(e) => choose({ degree: e.target.value || null }, e.target.value ? 'transfer' : undefined)}>
                        <option value="">Choose a university…</option>
                        {sameHere.length > 0 ? (
                          <>
                            <optgroup label={`Same university as your ${preLabel}`}>{uniOptions(sameHere)}</optgroup>
                            {otherHere.length > 0 && <optgroup label="Other universities">{uniOptions(otherHere)}</optgroup>}
                          </>
                        ) : (
                          uniOptions(degreesHere)
                        )}
                      </select>
                    </label>
                  </>
                )}
                {pick.field && view.degrees.length === 0 && <p className="formula__note">Nothing follows that combination. Try another start or field.</p>}
              </>
            )}
          </>
        )}

        {active === 'transfer' && (
          <>
            <PanelTitle term="transfer" hint="Want to switch it up? Totally optional" />
            {!pick.degree ? (
              <p className="formula__note">Choose where the degree starts first.</p>
            ) : (
              <>
                <div className="formula__field">
                  Transfer to
                  <div className="start-chips" role="group" aria-label="Transfer to">
                    <button type="button" className="start-chip" aria-pressed={raw.move === 'none'} onClick={() => choose({ ...transferCountry('none'), split: null, target: null })}>
                      🏠 No transfer
                    </button>
                    {(['MY', 'UK', 'AU'] as const).map((d) => (
                      <button key={d} type="button" className="start-chip" aria-pressed={raw.dest === d && raw.move !== 'none'} disabled={targetsIn(d).length === 0} onClick={() => choose({ ...transferCountry(d), split: null, target: null })}>
                        {FLAG[d]} {COUNTRY[d]}
                      </button>
                    ))}
                  </div>
                </div>
                {!degreeIsMY && <p className="formula__note">A transfer starts from a Malaysian degree. Pick a Malaysian university under Degree to build one.</p>}
                {raw.move !== 'none' && raw.dest && (
                  <>
                    <div className="formula__field">
                      Years at {uniName(pick.degree) ?? 'the first university'} + years at the new one
                      <div className="start-chips" role="group" aria-label="Years in each place">
                        {splitOptions.map((o) => (
                          <button key={o.label} type="button" className="start-chip" aria-pressed={raw.split === o.label} onClick={() => choose({ split: o.label })}>
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="formula__field">
                      Move to
                      <select className="formula__select" value={raw.target ?? ''} disabled={!raw.split} onChange={(e) => choose({ target: e.target.value || null })}>
                        <option value="">{raw.split ? 'Choose a university…' : 'Choose the years first'}</option>
                        {uniOptions(targetList)}
                      </select>
                    </label>
                  </>
                )}
              </>
            )}
          </>
        )}
      </section>

      <div className="formula__footer" ref={footerRef}>
        {level ? (
          <AddChainsFooter chains={offering ? [chainForOffering(offering)] : []} idleText="Finish the formula to add it" onApply={onApply} onPlaced={onPlaced} single />
        ) : (
          <AddToCanvasFooter selected={selected} idleText="Finish the formula to add it" onApply={onApply} onPlaced={onPlaced} single />
        )}
      </div>
    </TopListShell>
  );
}

interface CardInfo {
  uni: string;
  flag: string;
  name: string;
  years: string;
  gross: string | null;
  net: string;
}

/** One part of the formula, drawn like a programme card on the canvas (photo, university, programme, years, fee); empty until chosen. */
function FormulaCard({ term, label, icon, info, title, hint, active, onClick, locked }: { term: Term | 'from'; label: string; icon: string; info: CardInfo | null; title: string; hint: string; active: boolean; onClick?: () => void; locked?: boolean }) {
  const photo = info ? campusHeroImageFor(info.uni) : null;
  return (
    <div className={`formula-card formula-card--${term}${active ? ' formula-card--on' : ''}${info ? ' formula-card--set' : ''}${photo ? ' formula-card--photo' : ''}`}>
      <button type="button" className="formula-card__btn" aria-pressed={active} disabled={locked} onClick={onClick}>
        <span className="formula-card__label">
          <span aria-hidden="true">{icon}</span> {label}
        </span>
        {info ? (
          <>
            {photo && <img className="formula-card__photo" src={photo.url} alt="" loading="lazy" />}
            <span className="formula-card__uni">
              <PathwayLogo name={info.uni} size="sm" />
              <span className="formula-card__uni-name">{info.uni}</span>
              <span className="formula-card__flag" aria-hidden="true">
                {info.flag}
              </span>
            </span>
            <span className="formula-card__name">{info.name}</span>
            <span className="formula-card__meta">{info.years}</span>
            <span className="formula-card__fee">
              {info.gross && <s>{info.gross}</s>}
              <b>{info.net}</b>
            </span>
          </>
        ) : (
          <span className="formula-card__empty">
            <strong>{title}</strong>
            <small>{hint}</small>
          </span>
        )}
      </button>
    </div>
  );
}

function PanelTitle({ term, hint }: { term: Term; hint: string }) {
  return (
    <div className="formula__panel-head">
      <span className="formula__panel-icon" aria-hidden="true">
        {TERM_ICON[term]}
      </span>
      <span>
        <h4 className="formula__panel-title">{TERM_TITLE[term]}</h4>
        <small>{hint}</small>
      </span>
    </div>
  );
}

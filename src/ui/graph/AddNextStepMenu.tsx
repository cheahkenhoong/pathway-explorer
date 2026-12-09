import { useEffect, useMemo, useRef, useState } from 'react';
import { validNextSteps } from '../../graph/traversal';
import type { GraphIndex, StepOption } from '../../graph/traversal';
import type { Country } from '../../types/graph';
import { fields } from '../../graph/pathwayData';
import { ukFields } from '../../graph/ukPathwayData';
import { auFields } from '../../graph/auPathwayData';
import { TYPE_BUCKET_LABEL, defaultLevelCountry, TYPE_BUCKET_ORDER, startViewKind, typeBucketFor } from '../../graph/stepBuckets';
import { LevelList, SingleLevel } from './StartBrowsing';
import { PATHWAYS_PLACED_EVENT } from '../../graph/pathwaysPlacedEvent';
import { TopUpCard, TopUpPicker } from './TopUpPicker';
import { directTopUps, topUpRoutesFrom, topUpUniversities } from '../../graph/ukTopUp';
import type { TopUpRoute } from '../../graph/ukTopUp';
import type { TypeBucket } from '../../graph/stepBuckets';
import { useClickOutside } from '../../hooks/useClickOutside';
import { FieldSearchBox } from './FieldSearchBox';
import { stageReach } from '../../graph/stageReach';
import { BuildChooser, WayChooser } from './WayChooser';
import { isCourseLevelGraphNodeId } from '../../graph/courses';
import type { CourseLevel } from '../../graph/courses';
import { CoursePickerModal } from '../panels/CoursePickerModal';
import { buildCourseId } from '../../graph/courses';
import { transferSpecFor, twinningOptionsFor } from '../../graph/twinningArrangements';
import type { TransferSpec } from '../../types/pathway';
import { UniLogo } from '../media/UniLogo';
import type { RecommendTarget } from '../recommend/recommendMenu';

/** MY ids are bare ('degree-'/'master-'); UK/AU are country-prefixed — independent duplicate of
 * DetailPanel.tsx's own courseLevelForNode (see this codebase's "independent literal copies over
 * coupling" convention). Only called once isCourseLevelGraphNodeId has already confirmed the id
 * is one of the two. */
function courseLevelForNode(nodeId: string): CourseLevel {
  return nodeId.includes('master-') ? 'master' : 'degree';
}

const TYPE_LABEL: Record<string, string> = {
  qualification: 'Qualification',
  programme: 'Programme',
  institution: 'Institution',
  career: 'Career',
  professional_requirement: 'Professional requirement',
};

/** Field id -> display name, per destination country — MY is the implicit default (no id
 * prefix), UK/AU each have their own fields.json with some ids/names MY doesn't share. Looked up
 * by each option's own countryDestination (see fieldChips below), never merged into one map, so
 * a shared id can't pick up the wrong country's name. Adding a country here plus to COUNTRY_NAME
 * below is the whole extension point — no other lookup needs touching. */
const FIELD_NAMES_BY_COUNTRY: Record<Country, Record<string, string>> = {
  MY: Object.fromEntries(fields.map((f) => [f.id, f.name])),
  UK: Object.fromEntries(ukFields.map((f) => [f.id, f.name])),
  AU: Object.fromEntries(auFields.map((f) => [f.id, f.name])),
};

/** Display name for each country a next-step option can lead to — the ONLY place a new country
 * needs a line added when its dataset lands; every group label below is composed from this plus
 * TYPE_BUCKET_LABEL, so adding e.g. `AU: 'Australia'` here is enough for grouping/labelling to
 * work correctly for it with no other changes. */
const COUNTRY_NAME: Record<Country, string> = {
  MY: 'Malaysia',
  UK: 'United Kingdom',
  AU: 'Australia',
};
const COUNTRY_ORDER: Country[] = ['MY', 'UK', 'AU'];

/** The first choice when options span several countries: where to study. Sub-options (pre-U, foundation...) come after. */
const COUNTRY_STUDY_LABEL: Record<Country, string> = {
  MY: 'Study in Malaysia',
  UK: 'Study in UK',
  AU: 'Study in Australia',
};

/** Independent duplicate of NodeCard.tsx's own COUNTRY_FLAG (see this codebase's "independent
 * literal copies over coupling" convention) — shown on each top-level group card so a student can
 * tell Malaysia/UK/Australia options apart at a glance, not just from the "Country — Type" text. */
const COUNTRY_FLAG: Record<Country, string> = {
  MY: '🇲🇾',
  UK: '🇬🇧',
  AU: '🇦🇺',
};

const TYPE_BUCKET_SUBTITLE: Record<TypeBucket, string> = {
  preu: 'STPM, A-Level, IBDP, AUSMAT, SACE, CIMP, MUFY, Matrikulasi',
  foundation: 'Foundation programmes, by field of study',
  navitas: 'An easier alternative to Foundation — needs 3+ credits, only at Navitas partner universities',
  diploma: 'Diploma programmes, by field of study',
  certificate: 'Open-entry route, available regardless of SPM result',
  degree: 'Undergraduate programmes, by field of study',
  master: 'Postgraduate taught programmes, by field of study',
  phd: 'Doctoral programmes, by field of study',
  professional: 'Standalone professional programmes (e.g. ACCA), run alongside standard academic study',
  other: '',
};

/** `"MY:preu"`, `"UK:degree"`, etc. — a plain composite string rather than a fixed enum, since
 * the set of valid keys grows automatically with COUNTRY_NAME, no new group ids to maintain. */
function stepGroupKey(option: StepOption): string {
  return `${option.node.countryDestination}:${typeBucketFor(option)}`;
}

function groupCountry(key: string): Country {
  return key.split(':')[0] as Country;
}

function groupBucket(key: string): TypeBucket {
  return key.split(':')[1] as TypeBucket;
}

function groupLabel(key: string): string {
  const country = groupCountry(key);
  const bucket = groupBucket(key);
  return `${COUNTRY_NAME[country] ?? country} — ${TYPE_BUCKET_LABEL[bucket]}`;
}

function groupSubtitle(key: string): string {
  return TYPE_BUCKET_SUBTITLE[groupBucket(key)];
}

/** Every group key in display order — country outermost (home country first), then type bucket.
 * Only the keys actually present among a given node's options ever get shown (see
 * `groupsPresent` below); this is just the full ordering to filter down from. */
const GROUP_KEY_ORDER: string[] = COUNTRY_ORDER.flatMap((country) =>
  TYPE_BUCKET_ORDER.map((bucket) => `${country}:${bucket}`),
);

/** The name shown per bubble in the "Choose by University" field list — once a university AND a
 * type bucket (Foundation/Diploma/Bachelor's/...) are already settled, repeating the full
 * qualification name ("Foundation (Psychology track)") on every bubble is redundant; the field's
 * own plain name ("Psychology") is enough. Only applies to field-scoped options — the generic,
 * not-tied-to-one-field tracks (e.g. Foundation's own Arts/Science options, or any Pre-
 * University/Certificate route with no `field` at all) keep their full name, since there's no
 * field name to shorten to and they're meant to read as their own distinct choice. */
function bubbleLabel(option: StepOption): string {
  if (!option.node.field) return option.node.name;
  const names = FIELD_NAMES_BY_COUNTRY[option.node.countryDestination];
  return names[option.node.field] ?? option.node.name;
}

interface AddNextStepMenuProps {
  options: StepOption[];
  /** Used to look up which institutions each option leads to, for the "Choose by University"
   * flow below — never used to surface anything beyond `options`' own edges. */
  index: GraphIndex;
  /** `institutionId`, when passed, means the student picked "Choose by University" and this
   * institution should be pre-selected on the new node (see useGraphState's expand). `courseId`,
   * when passed alongside `institutionId`, pre-selects a course from that institution's catalog
   * in the same atomic dispatch (see the course-picker popup below). */
  /** A twinning option picked in the course box (study part here, finish abroad) is passed as the fourth argument. */
  onPick: (option: StepOption, institutionId?: string, courseId?: string, twinning?: TransferSpec) => void;
  label?: string;
  /** When given, a pinned strip at the bottom of the menu offers Recommended Pathways (it stays in view however far the
   * list is scrolled). Left out where it does not apply, such as from Bachelor's level onwards. */
  /** Opens the Recommended Pathways box; with a field id it opens straight on that field's routes (from the search box). */
  onRecommended?: (target?: RecommendTarget) => void;
  /** Given, the menu starts with the three ways (Find, Pick and Choose, Build); Find and Pick open the pathways box through this. */
  onExplore?: (target: RecommendTarget) => void;
  /** The stage this menu follows, so Find and Pick only offer what can come after it. */
  fromNodeId?: string;
  /** Adds "Diploma + UK Top-Up Degree": the Diploma (when `diploma` is given) and then the UK final year, at `institutionId` if chosen. */
  onPickTopUp?: (diploma: StepOption | null, topUp: StepOption, institutionId?: string) => void;
}

/**
 * Filters within whatever `options` already are — i.e. the edges that structurally exist
 * from this node (see graph/traversal.ts's validNextSteps). Type groups, field chips, and the
 * free-text box all just narrow the same options array; none of them ever touch the graph
 * itself, so picking a group/field can never surface a pathway that isn't already a real edge.
 *
 * Once a type-bucket group is settled, a second choice — "Choose by Field of Study" (today's
 * existing chips+filter+list, untouched) vs "Choose by University" (search a university first,
 * then pick from the bubble list of what THAT university offers within this group) — decides how
 * the rest of the menu narrows down to a final pick. The University path is only offered when at
 * least one option in the group actually leads to an institution edge (`hasInstitutionDimension`
 * below) — some buckets a mixed-country options array can contain (e.g. a bare 'other'-type step)
 * have no institution dimension at all, so there's nothing to choose "by university" from.
 */
export function AddNextStepMenu({ options, index, onPick, label = '+ Add next stage', onRecommended, onPickTopUp, onExplore, fromNodeId }: AddNextStepMenuProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  /** What the student typed in the "search a field" box at the top (only offered where Recommended Pathways are). */
  const [fieldQuery, setFieldQuery] = useState('');
  const withSearch = onExplore !== undefined;
  const reach = useMemo(() => stageReach(index, fromNodeId ?? ''), [index, fromNodeId]);
  /** The "Diploma + UK Top-Up Degree" screens are open. */
  const [topUpOpen, setTopUpOpen] = useState(false);
  const topUpRoutes = useMemo(() => topUpRoutesFrom(index, options), [index, options]);
  const topUpDirect = useMemo(() => directTopUps(options), [options]);
  /** At the first step the menu asks how to explore (see WayChooser); null until chosen. */
  const [way, setWay] = useState<'find' | 'build' | 'buildChoice' | null>(null);
  const [countryFilter, setCountryFilter] = useState<Country | null>(null);
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  /** "Build your path here" by level: the country the student switched to (null = not yet, so it opens on Malaysia) and a level settled in it. */
  const [pickedLevelCountry, setPickedLevelCountry] = useState<Country | null>(null);
  const levelCountry: Country = pickedLevelCountry ?? defaultLevelCountry(options) ?? 'MY';
  const [levelBucket, setLevelBucket] = useState<TypeBucket | null>(null);
  const [mode, setMode] = useState<'fos' | 'university' | null>(null);
  const [universityId, setUniversityId] = useState<string | null>(null);
  const [coursePickerOption, setCoursePickerOption] = useState<StepOption | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const groupsPresent = useMemo(() => {
    const present = new Set(options.map(stepGroupKey));
    return GROUP_KEY_ORDER.filter((g) => present.has(g));
  }, [options]);
  /** How the first screen opens: a list of levels, one level with many programmes, or country first (see graph/stepBuckets.ts). */
  const startKind = useMemo(() => startViewKind(options), [options]);
  const useGroups = groupsPresent.length > 1 || startKind === 'single';
  /** Countries the options lead to, in display order: with more than one, the menu asks where to study before anything else. */
  const countriesPresent = useMemo(() => COUNTRY_ORDER.filter((c) => groupsPresent.some((g) => groupCountry(g) === c)), [groupsPresent]);

  const groupScoped = useMemo(() => {
    if (useGroups && groupFilter !== null) return options.filter((o) => stepGroupKey(o) === groupFilter);
    // A level settled from the Start browsing list, across the chosen country (or all of them).
    // In the one-level view a professional route (ACCA) is not a level of its own: it is listed with that level's fields of study.
    if (levelBucket !== null) {
      return options.filter((o) => {
        const b = typeBucketFor(o);
        return (b === levelBucket || (startKind === 'single' && b === 'professional')) && o.node.countryDestination === levelCountry;
      });
    }
    return options;
  }, [options, useGroups, groupFilter, levelBucket, levelCountry, startKind]);

  const fieldChips = useMemo(() => {
    const namesById = new Map<string, string>();
    for (const option of groupScoped) {
      const id = option.node.field;
      if (!id || namesById.has(id)) continue;
      const names = FIELD_NAMES_BY_COUNTRY[option.node.countryDestination];
      namesById.set(id, names[id] ?? (id === 'acca' ? 'ACCA (professional)' : id));
    }
    return Array.from(namesById, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [groupScoped]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groupScoped;
    return groupScoped.filter(
      (option) => option.node.name.toLowerCase().includes(q) || TYPE_LABEL[option.node.type].toLowerCase().includes(q),
    );
  }, [groupScoped, query]);

  /** Every institution StepOption directly reachable from each groupScoped option, keyed by
   * option.edge.id (the same identity already used as this list's React key) — computed once so
   * neither the university list nor the per-university bubble list below needs to re-derive it. */
  const institutionsByOptionKey = useMemo(() => {
    const map = new Map<string, StepOption[]>();
    for (const option of groupScoped) {
      map.set(option.edge.id, validNextSteps(index, option.node.id).filter((s) => s.node.type === 'institution'));
    }
    return map;
  }, [groupScoped, index]);

  /** Universities reachable from ANY option in this group, deduped by institution node id, each
   * carrying how many groupScoped options it offers — the "Choose by University" list's data
   * source. */
  const universityOptions = useMemo(() => {
    const byId = new Map<string, { node: StepOption['node']; count: number }>();
    for (const insts of institutionsByOptionKey.values()) {
      for (const inst of insts) {
        const existing = byId.get(inst.node.id);
        if (existing) existing.count += 1;
        else byId.set(inst.node.id, { node: inst.node, count: 1 });
      }
    }
    return Array.from(byId.values()).sort((a, b) => a.node.name.localeCompare(b.node.name));
  }, [institutionsByOptionKey]);

  /** groupScoped options offered by the currently picked university — the bubble list's data
   * source, preserving groupScoped's own ordering. */
  const universityFieldOptions = useMemo(() => {
    if (!universityId) return [];
    return groupScoped.filter((option) =>
      (institutionsByOptionKey.get(option.edge.id) ?? []).some((inst) => inst.node.id === universityId),
    );
  }, [groupScoped, institutionsByOptionKey, universityId]);

  const filteredUniversities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return universityOptions;
    return universityOptions.filter((u) => u.node.name.toLowerCase().includes(q));
  }, [universityOptions, query]);

  const filteredUniversityFieldOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return universityFieldOptions;
    return universityFieldOptions.filter((option) => bubbleLabel(option).toLowerCase().includes(q));
  }, [universityFieldOptions, query]);

  const closeMenu = () => {
    setOpen(false);
    setWay(null);
    setFieldQuery('');
    setQuery('');
    setCountryFilter(null);
    setGroupFilter(null);
    setPickedLevelCountry(null);
    setTopUpOpen(false);
    setLevelBucket(null);
    setMode(null);
    setUniversityId(null);
    setCoursePickerOption(null);
  };

  // Pathways added from the search box (or Recommended Pathways) go straight to the canvas: this menu does not stay open over it.
  const closeRef = useRef(closeMenu);
  closeRef.current = closeMenu;
  useEffect(() => {
    const onPlaced = () => closeRef.current();
    window.addEventListener(PATHWAYS_PLACED_EVENT, onPlaced);
    return () => window.removeEventListener(PATHWAYS_PLACED_EVENT, onPlaced);
  }, []);

  // The menu is tall: when it opens, or its contents change, the page scrolls just far enough to bring all of it above the Apply bar.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => menuRef.current?.scrollIntoView({ block: 'nearest' }));
    return () => cancelAnimationFrame(frame);
  }, [open, levelBucket, groupFilter, countryFilter, mode, universityId]);

  // A click inside a pop-up opened from this menu (the Recommended Pathways box) is not "outside": the menu stays open under it.
  useClickOutside(containerRef, open, (event) => {
    if (event.target instanceof Element && event.target.closest('.modal-overlay')) return;
    closeMenu();
  });

  if (options.length === 0) return null;

  const openMenu = () => {
    setOpen(true);
    setWay(null);
    setFieldQuery('');
    setQuery('');
    setCountryFilter(null);
    setGroupFilter(null);
    setPickedLevelCountry(null);
    setTopUpOpen(false);
    setLevelBucket(null);
    setMode(null);
    setUniversityId(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const pick = (option: StepOption, institutionId?: string, courseId?: string, twinning?: TransferSpec) => {
    onPick(option, institutionId, courseId, twinning);
    closeMenu();
  };

  const pickTopUp = (route: TopUpRoute, institutionId?: string) => {
    onPickTopUp?.(route.diploma, route.topUp, institutionId);
    closeMenu();
  };

  const pickGroup = (group: string) => {
    setGroupFilter(group);
    setQuery('');
    setMode(null);
    setUniversityId(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  /** From the one-level Start browsing view: the level was tapped, so the next screen asks how to find it (by field or by university). */
  const openLevelBucket = (bucket: TypeBucket) => {
    setLevelBucket(bucket);
    setMode(null);
    setUniversityId(null);
    setQuery('');
  };

  const backToGroupPicker = () => {
    setGroupFilter(null);
    setLevelBucket(null);
    setMode(null);
    setUniversityId(null);
    setQuery('');
  };

  const backToModePicker = () => {
    setMode(null);
    setUniversityId(null);
    setQuery('');
  };

  const backToUniversityList = () => {
    setUniversityId(null);
    setQuery('');
  };

  const showFilter = groupScoped.length > 6;
  /** The list spans several countries (a level browsed across All), so each row carries its flag. */
  const mixedScope = new Set(groupScoped.map((o) => o.node.countryDestination)).size > 1;
  const activeFieldName = query.trim().toLowerCase();
  const showGroupPicker = useGroups && groupFilter === null && levelBucket === null;
  const showCountryPicker = showGroupPicker && countriesPresent.length > 1 && countryFilter === null;
  const hasInstitutionDimension = universityOptions.length > 0;
  const showModePicker = !showGroupPicker && hasInstitutionDimension && mode === null;
  const showFosView = !showGroupPicker && (!hasInstitutionDimension || mode === 'fos');
  const showUniversityList = !showGroupPicker && hasInstitutionDimension && mode === 'university' && universityId === null;
  const showUniversityFields = !showGroupPicker && hasInstitutionDimension && mode === 'university' && universityId !== null;
  const chosenUniversity = universityId ? universityOptions.find((u) => u.node.id === universityId) : undefined;
  const showUniversitySearch = universityOptions.length > 6;
  const showUniversityFieldsSearch = universityFieldOptions.length > 6;

  /** The specific university's own edge for whatever option the course-picker popup is open for
   * — same lookup source institutionsByOptionKey already computed, just narrowed to universityId. */
  const coursePickerInstitution =
    coursePickerOption && universityId
      ? institutionsByOptionKey.get(coursePickerOption.edge.id)?.find((inst) => inst.node.id === universityId)
      : undefined;

  return (
    <div className="add-next-step" ref={containerRef}>
      <button type="button" className="add-next-step__trigger" onClick={() => (open ? closeMenu() : openMenu())}>
        {label}
      </button>
      {open && (
        <div ref={menuRef} className={`add-next-step__menu${showUniversityFields ? ' add-next-step__menu--tall' : ''}`}>
          {withSearch && way === null ? (
            <WayChooser onFind={() => setWay('find')} onPick={() => onExplore!({ browse: true })} onBuild={() => setWay(reach.canDegree ? 'buildChoice' : 'build')} />
          ) : withSearch && way === 'buildChoice' ? (
            <BuildChooser onBack={() => setWay(null)} onTemplate={() => onExplore!({ template: true })} onScratch={() => setWay('build')} />
          ) : (
            <>
          {/* Back to the three ways, from the first screen of the way chosen. */}
          {withSearch && (way === 'find' || (!topUpOpen && groupFilter === null && levelBucket === null && countryFilter === null && mode === null)) && (
            <button type="button" className="add-next-step__back" onClick={() => (setWay(way === 'build' && reach.canDegree ? 'buildChoice' : null), setFieldQuery(''))}>
              ← Back
            </button>
          )}
          {withSearch && way === 'find' ? (
            <FieldSearchBox
              index={index}
              options={options}
              reach={reach}
              query={fieldQuery}
              onQueryChange={setFieldQuery}
              onPick={(target) => {
                // The Recommended Pathways box opens on this field's routes (or the university's fields); the menu stays open under it, as for the strip below.
                onExplore!(target);
              }}
            />
          ) : (
            <>
          {/* A student already on a Diploma gets the UK final year as a shortcut on the first screen, whichever country is showing. */}
          {onPickTopUp && !topUpOpen && topUpDirect.length > 0 && groupFilter === null && levelBucket === null && mode === null && countryFilter === null && (
            <div className="add-next-step__topup-shortcut">
              <TopUpCard title="Finish with 1 year in the UK (Top-Up)" description="Your diploma counts, so only the final year is studied in the UK" count={`${topUpDirect.reduce((n, r) => n + topUpUniversities(index, r).length, 0)} universities`} onOpen={() => setTopUpOpen(true)} />
            </div>
          )}
          {topUpOpen ? (
            <TopUpPicker index={index} routes={topUpRoutes.length > 0 ? topUpRoutes : topUpDirect} onBack={() => setTopUpOpen(false)} onPick={pickTopUp} />
          ) : showGroupPicker && (startKind === 'levels' || startKind === 'single') ? (
            <>
                            {withSearch && <h4 className="add-next-step__section-title">Build your path here</h4>}
              <div className="add-next-step__group-picker start-scroll">
                {startKind === 'levels' ? (
                  <LevelList
                    options={options}
                    country={levelCountry}
                    onCountry={setPickedLevelCountry}
                    onPickGroup={pickGroup}
                    topUp={onPickTopUp && topUpRoutes.length > 0 ? { fields: topUpRoutes.length, onOpen: () => setTopUpOpen(true) } : undefined}
                  />
                ) : (
                  <SingleLevel options={options} country={levelCountry} onCountry={setPickedLevelCountry} onOpenLevel={openLevelBucket} />
                )}
              </div>
            </>
          ) : showCountryPicker ? (
            <>
                        {withSearch && <h4 className="add-next-step__section-title">Build your path here</h4>}
            <div className="add-next-step__group-picker">
              {countriesPresent.map((country) => {
                const groupsHere = groupsPresent.filter((g) => groupCountry(g) === country);
                const count = options.filter((o) => o.node.countryDestination === country).length;
                return (
                  <button key={country} type="button" className="add-next-step__group-card add-next-step__group-card--country" onClick={() => setCountryFilter(country)}>
                    <span className="add-next-step__group-header">
                      <span className="add-next-step__group-name">{COUNTRY_STUDY_LABEL[country]}</span>
                      <span className="add-next-step__group-flag" aria-hidden="true">
                        {COUNTRY_FLAG[country]}
                      </span>
                    </span>
                    <span className="add-next-step__group-subtitle">{groupsHere.map((g) => TYPE_BUCKET_LABEL[groupBucket(g)]).join(' · ')}</span>
                    <span className="add-next-step__group-count">{count} option{count === 1 ? '' : 's'}</span>
                  </button>
                );
              })}
            </div>
            </>
          ) : showGroupPicker ? (
            <div className="add-next-step__group-picker">
              {countriesPresent.length > 1 && (
                <button type="button" className="add-next-step__back" onClick={() => setCountryFilter(null)}>
                  ← Back
                </button>
              )}
              {groupsPresent
                .filter((group) => countryFilter === null || groupCountry(group) === countryFilter)
                .map((group) => {
                  const count = options.filter((o) => stepGroupKey(o) === group).length;
                  const subtitle = groupSubtitle(group);
                  return (
                    <button key={group} type="button" className="add-next-step__group-card" onClick={() => pickGroup(group)}>
                      <span className="add-next-step__group-header">
                        <span className="add-next-step__group-name">{countryFilter ? TYPE_BUCKET_LABEL[groupBucket(group)] : groupLabel(group)}</span>
                        <span className="add-next-step__group-flag" aria-hidden="true">
                          {COUNTRY_FLAG[groupCountry(group)]}
                        </span>
                      </span>
                      {subtitle && <span className="add-next-step__group-subtitle">{subtitle}</span>}
                      <span className="add-next-step__group-count">{count} option{count === 1 ? '' : 's'}</span>
                    </button>
                  );
                })}
            </div>
          ) : showModePicker ? (
            <div className="add-next-step__group-picker">
              {/* A start with a single group (such as CIMP or Matrikulasi) goes straight to how to find it: still two ways to start. */}
              {withSearch && !useGroups && <h4 className="add-next-step__section-title">Build your path here</h4>}
              {useGroups && (
                <button type="button" className="add-next-step__back" onClick={backToGroupPicker}>
                  ← Back
                </button>
              )}
              <button type="button" className="add-next-step__group-card" onClick={() => setMode('fos')}>
                <span className="add-next-step__group-name">Choose by Field of Study</span>
                <span className="add-next-step__group-subtitle">Browse programmes by subject area</span>
              </button>
              <button
                type="button"
                className="add-next-step__group-card"
                onClick={() => {
                  setMode('university');
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
              >
                <span className="add-next-step__group-name">Choose by University</span>
                <span className="add-next-step__group-subtitle">Browse by institution first</span>
                <span className="add-next-step__group-count">
                  {universityOptions.length} universit{universityOptions.length === 1 ? 'y' : 'ies'}
                </span>
              </button>
            </div>
          ) : showFosView ? (
            <>
              {hasInstitutionDimension ? (
                <button type="button" className="add-next-step__back" onClick={backToModePicker}>
                  ← Back
                </button>
              ) : (
                useGroups && (
                  <button type="button" className="add-next-step__back" onClick={backToGroupPicker}>
                    ← Back
                  </button>
                )
              )}
              {showFilter && fieldChips.length > 1 && (
                <div className="add-next-step__chips">
                  <button
                    type="button"
                    className={`add-next-step__chip${query === '' ? ' add-next-step__chip--active' : ''}`}
                    onClick={() => setQuery('')}
                  >
                    All
                  </button>
                  {fieldChips.map((field) => (
                    <button
                      key={field.id}
                      type="button"
                      className={`add-next-step__chip${activeFieldName === field.name.toLowerCase() ? ' add-next-step__chip--active' : ''}`}
                      onClick={() => setQuery((q) => (q.trim().toLowerCase() === field.name.toLowerCase() ? '' : field.name))}
                    >
                      {field.name}
                    </button>
                  ))}
                </div>
              )}
              {showFilter && (
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') closeMenu();
                    if (e.key === 'Enter' && filtered.length > 0) pick(filtered[0]);
                  }}
                  placeholder="Or type to filter…"
                  className="add-next-step__filter"
                />
              )}
              <div className="add-next-step__options">
                {filtered.length === 0 ? (
                  <p className="add-next-step__empty">No matches.</p>
                ) : (
                  filtered.map((option) => (
                    <button
                      key={option.edge.id}
                      type="button"
                      className="add-next-step__option"
                      onClick={() => pick(option)}
                    >
                      <span className="add-next-step__option-type">
                        {mixedScope ? `${COUNTRY_FLAG[option.node.countryDestination]} ` : ''}
                        {TYPE_LABEL[option.node.type]}
                      </span>
                      <span className="add-next-step__option-name">{option.node.name}</span>
                    </button>
                  ))
                )}
              </div>
            </>
          ) : showUniversityList ? (
            <>
              <button type="button" className="add-next-step__back" onClick={backToModePicker}>
                ← Back
              </button>
              {showUniversitySearch && (
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') closeMenu();
                    if (e.key === 'Enter' && filteredUniversities.length > 0) {
                      setUniversityId(filteredUniversities[0].node.id);
                      setQuery('');
                    }
                  }}
                  placeholder="Search universities…"
                  className="add-next-step__filter"
                />
              )}
              <div className="add-next-step__options">
                {filteredUniversities.length === 0 ? (
                  <p className="add-next-step__empty">No matches.</p>
                ) : (
                  filteredUniversities.map((u) => (
                    <button
                      key={u.node.id}
                      type="button"
                      className="add-next-step__option add-next-step__option--logo"
                      onClick={() => {
                        setUniversityId(u.node.id);
                        setQuery('');
                        requestAnimationFrame(() => inputRef.current?.focus());
                      }}
                    >
                      <UniLogo name={u.node.name} reserveSpace />
                      <span className="add-next-step__option-text">
                        <span className="add-next-step__option-type">
                          {mixedScope ? `${COUNTRY_FLAG[u.node.countryDestination]} ` : ''}
                          {u.count} option{u.count === 1 ? '' : 's'}
                        </span>
                        <span className="add-next-step__option-name">{u.node.name}</span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </>
          ) : showUniversityFields ? (
            <>
              <button type="button" className="add-next-step__back" onClick={backToUniversityList}>
                ← Choose another university
              </button>
              {chosenUniversity && (
                <div className="add-next-step__chosen-uni">
                  <UniLogo name={chosenUniversity.node.name} reserveSpace />
                  <span className="add-next-step__option-name">{chosenUniversity.node.name}</span>
                </div>
              )}
              {showUniversityFieldsSearch && (
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') closeMenu();
                    if (e.key === 'Enter' && filteredUniversityFieldOptions.length > 0) {
                      pick(filteredUniversityFieldOptions[0], universityId as string);
                    }
                  }}
                  placeholder="Search…"
                  className="add-next-step__filter"
                />
              )}
              <div className="add-next-step__chips">
                {filteredUniversityFieldOptions.length === 0 ? (
                  <p className="add-next-step__empty">No matches.</p>
                ) : (
                  filteredUniversityFieldOptions.map((option) => (
                    <button
                      key={option.edge.id}
                      type="button"
                      className="add-next-step__chip"
                      onClick={() =>
                        isCourseLevelGraphNodeId(option.node.id) && option.node.field
                          ? setCoursePickerOption(option)
                          : pick(option, universityId as string)
                      }
                    >
                      {bubbleLabel(option)}
                    </button>
                  ))
                )}
              </div>
            </>
          ) : null}
            </>
          )}
            </>
          )}
          {onRecommended && (
            // Pinned below whatever list is showing, so it is in view without scrolling.
            <div className="add-next-step__recommend">
              <span className="add-next-step__recommend-text">
                <strong>Not sure where to start?</strong>
              </span>
              <button
                type="button"
                className="add-next-step__recommend-button"
                onClick={() => onRecommended()}
              >
                ✨ Try Recommended Pathways
              </button>
            </div>
          )}
        </div>
      )}
      {coursePickerOption && coursePickerInstitution && coursePickerOption.node.field && (
        <CoursePickerModal
          graphNodeId={coursePickerOption.node.id}
          fieldId={coursePickerOption.node.field}
          fieldDisplayName={
            FIELD_NAMES_BY_COUNTRY[coursePickerOption.node.countryDestination][coursePickerOption.node.field] ??
            coursePickerOption.node.name
          }
          level={courseLevelForNode(coursePickerOption.node.id)}
          institutionGraphNodeId={coursePickerInstitution.node.id}
          institutionName={coursePickerInstitution.node.name}
          offering={
            coursePickerInstitution.edge.offeringDurationMonths !== undefined &&
            coursePickerInstitution.edge.offeringCostMYR !== undefined
              ? { durationMonths: coursePickerInstitution.edge.offeringDurationMonths, costMYR: coursePickerInstitution.edge.offeringCostMYR }
              : null
          }
          offeringCourseName={coursePickerInstitution.edge.offeringCourseName ?? null}
          onSelect={(courseId) => {
            pick(coursePickerOption, universityId as string, courseId);
            setCoursePickerOption(null);
          }}
          onClose={() => setCoursePickerOption(null)}
          twinning={
            coursePickerOption.node.id.startsWith('degree-') && coursePickerOption.node.countryDestination === 'MY'
              ? {
                  options: twinningOptionsFor(index, coursePickerInstitution.node.id, coursePickerOption.node.field),
                  selectedKey: null,
                  onSelect: (twin) => {
                    // The stage is created with the twinning attached, and the programme's general course.
                    pick(coursePickerOption, universityId as string, buildCourseId(coursePickerOption.node.id, coursePickerInstitution.node.id, 'general'), transferSpecFor(twin));
                    setCoursePickerOption(null);
                  },
                  onClear: () => undefined,
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

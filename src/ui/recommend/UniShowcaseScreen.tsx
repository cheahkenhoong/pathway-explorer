import { useMemo, useState } from 'react';
import fields from '../../pathway-data/fields.json';
import { FOS_GROUPS } from '../../data/recommendPlaceholders';
import type { UniShowcase } from '../../data/uniShowcases';
import { campusImageFor } from '../../data/campusImages';
import { SHOWCASE_LEVEL_DESCRIPTION, SHOWCASE_LEVEL_LABEL, showcaseFieldIds, showcaseLevelsFor, showcaseListingFor } from '../../graph/showcaseProgrammes';
import type { ShowcaseLevel, ShowcaseProgramme } from '../../graph/showcaseProgrammes';
import { showcaseRoutesFor } from '../../graph/showcaseRoutes';
import type { ShowcaseRoute } from '../../graph/showcaseRoutes';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { GraphIndex } from '../../graph/traversal';
import { formatYears } from '../../engines/recommendReportView';
import { formatMYR } from '../../utils/format';
import { Chip, ChipGroup } from './controls';
import { PathwayCard, PathwayLogo } from './PathwayCard';
import { RelatedArticleCard } from './RelatedArticleCard';
import { TopListShell } from './TopListShell';
import { useStudentCandidates } from './useStudentCandidates';
import { TickToAddNote } from './TickToAddNote';

const fieldName = (id: string) => fields.find((f) => f.id === id)?.name ?? id;
const ROUTES_SHOWN = 3;

interface Props {
  uni: UniShowcase;
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

/** A University Showcase screen (APU, Universiti Malaya, Taylor's …): the university's hero (and article when it
 * has one) on top, then pick a field of study, specialisation and study level to see the programmes it offers,
 * choose one, tick the ways to get there and add them to the canvas. */
export function UniShowcaseScreen({ uni, index, rootGraphNodeId, onBack, onClose, onApply, onPlaced }: Props) {
  const [groupId, setGroupId] = useState<string | null>(null);
  const [fieldId, setFieldId] = useState<string | null>(null);
  const [level, setLevel] = useState<ShowcaseLevel | null>(null);
  const [programmeId, setProgrammeId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Map<string, ShowcaseRoute>>(new Map());
  const [showAll, setShowAll] = useState(false);

  const instName = index.graph.nodes[uni.instId]?.name ?? uni.fullName;
  const campusPhoto = campusImageFor(instName);
  const offered = useMemo(() => new Set(showcaseFieldIds(index, uni.instId)), [index, uni.instId]);
  const groups = useMemo(
    () => FOS_GROUPS.map((g) => ({ ...g, fieldIds: g.fieldIds.filter((id) => offered.has(id)) })).filter((g) => g.fieldIds.length > 0),
    [offered],
  );
  const group = groups.find((g) => g.id === groupId) ?? null;
  const levels = useMemo(() => (fieldId ? showcaseLevelsFor(index, uni.instId, fieldId) : []), [index, uni.instId, fieldId]);
  const listing = useMemo(() => (fieldId && level ? showcaseListingFor(index, uni, fieldId, level) : null), [index, uni, fieldId, level]);
  const chosen = listing?.programmes.find((p) => p.id === programmeId) ?? listing?.programmes[0] ?? null;

  const { data, supported } = useStudentCandidates(index, rootGraphNodeId, fieldId);
  const routes = useMemo<ShowcaseRoute[]>(() => {
    if (!data || !fieldId || !level) return [];
    return showcaseRoutesFor(index, uni.instId, data.candidates, fieldId, level, rootGraphNodeId);
  }, [data, index, uni.instId, fieldId, level, rootGraphNodeId]);

  const resetChoice = () => {
    setProgrammeId(null);
    setSelected(new Map());
    setShowAll(false);
  };
  const pickField = (id: string | null) => {
    setFieldId(id);
    // Keep the study level only if the university teaches the new field at it; a single level is chosen for the student.
    const available = id ? showcaseLevelsFor(index, uni.instId, id) : [];
    setLevel((prev) => (prev && available.includes(prev) ? prev : available.length === 1 ? available[0] : null));
    resetChoice();
  };
  const pickGroup = (id: string | null) => {
    const g = groups.find((x) => x.id === id);
    setGroupId(id);
    pickField(g && g.fieldIds.length === 1 ? g.fieldIds[0] : null);
  };
  /** Every field the university teaches with the study levels it offers: the "All" view. */
  const overview = useMemo(
    () => groups.map((g) => ({ id: g.id, name: g.name, fields: g.fieldIds.map((id) => ({ id, levels: showcaseLevelsFor(index, uni.instId, id) })) })),
    [groups, index, uni.instId],
  );
  const openField = (areaId: string, id: string) => {
    setGroupId(areaId);
    pickField(id);
  };
  const pickLevel = (next: ShowcaseLevel) => {
    setLevel(next);
    resetChoice();
  };
  const toggle = (route: ShowcaseRoute) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(route.id)) next.delete(route.id);
      else next.set(route.id, route);
      return next;
    });

  /** The ticked routes, each with the chosen programme set on its final step (where the canvas has a course choice). */
  const chains = useMemo<ChainStep[][]>(() => {
    if (!chosen) return [];
    return [...selected.values()].map((r) =>
      r.chain.map((step, i) => (i === r.chain.length - 1 && chosen.courseId ? { ...step, courseId: chosen.courseId } : step)),
    ) as ChainStep[][];
  }, [selected, chosen]);
  const apply = () => {
    if (chains.length > 0 && onApply(chains)) onPlaced();
  };
  const shownRoutes = showAll ? routes : routes.slice(0, ROUTES_SHOWN);

  return (
    <TopListShell title={uni.shortName} onBack={onBack} onClose={onClose}>
      {uni.article && <RelatedArticleCard article={uni.article} />}

      <div className="showcase-hero">
        {!uni.article && campusPhoto && (
          <figure className="showcase-hero__figure">
            <img className="showcase-hero__photo" src={campusPhoto.url} alt="" style={{ objectPosition: campusPhoto.position }} />
            {campusPhoto.credit && (
              <figcaption className="showcase-hero__credit">
                Photo: {campusPhoto.credit}, {campusPhoto.license}
              </figcaption>
            )}
          </figure>
        )}
        <div className="showcase-hero__row">
          {uni.wordmarkUrl ? (
            <img className="showcase-hero__logo" src={uni.wordmarkUrl} alt={`${uni.shortName} logo`} />
          ) : (
            <PathwayLogo name={instName} size="xl" />
          )}
          <div className="showcase-hero__text">
            {uni.sponsored && <span className="showcase-sponsored">Sponsored</span>}
            <strong className="showcase-hero__name">{uni.fullName}</strong>
            <span className="showcase-hero__tagline">{uni.tagline}</span>
          </div>
        </div>
      </div>

      <ChipGroup label="Field of study">
        <Chip active={groupId === null} onClick={() => pickGroup(null)}>
          All
        </Chip>
        {groups.map((g) => (
          <Chip key={g.id} active={groupId === g.id} onClick={() => pickGroup(g.id)}>
            {g.name}
          </Chip>
        ))}
      </ChipGroup>
      {group && group.fieldIds.length > 1 && (
        <ChipGroup label="Specialisation">
          {group.fieldIds.map((id) => (
            <Chip key={id} active={fieldId === id} onClick={() => pickField(id)}>
              {fieldName(id)}
            </Chip>
          ))}
        </ChipGroup>
      )}
      {fieldId && (
        <ChipGroup label="Study level">
          {levels.map((l) => (
            <Chip key={l} active={level === l} onClick={() => pickLevel(l)}>
              {SHOWCASE_LEVEL_LABEL[l]}
            </Chip>
          ))}
        </ChipGroup>
      )}

      {!fieldId && (
        <section className="showcase-overview" aria-label={`Everything ${uni.shortName} teaches`}>
          <p className="recommend-note">
            {groupId === null ? `Everything ${uni.shortName} teaches.` : `${uni.shortName}'s programmes in this area.`} Tap one to see its programmes, fees and ways in.
          </p>
          {overview
            .filter((a) => groupId === null || a.id === groupId)
            .map((a) => (
              <div key={a.id} className="showcase-overview__area">
                <h4 className="showcase-overview__title">{a.name}</h4>
                <div className="showcase-overview__fields">
                  {a.fields.map((f) => (
                    <button key={f.id} type="button" className="showcase-overview__field" onClick={() => openField(a.id, f.id)}>
                      <span className="showcase-overview__name">{fieldName(f.id)}</span>
                      <span className="showcase-overview__levels">{f.levels.map((l) => SHOWCASE_LEVEL_LABEL[l]).join(' · ')}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </section>
      )}
      {fieldId && !listing && <p className="recommend-note">Choose a study level to see {uni.shortName}'s programmes.</p>}
      {listing && chosen && (
        <section className="showcase-programmes" aria-label={`${uni.shortName} ${SHOWCASE_LEVEL_LABEL[listing.level]} programmes in ${listing.fieldName}`}>
          <h3 className="showcase-programmes__title">
            {SHOWCASE_LEVEL_LABEL[listing.level]} · {listing.fieldName} at {uni.shortName} <span className="recommend-proto-badge">sample programme details</span>
          </h3>
          <p className="recommend-note">
            {listing.programmes.length > 1 ? 'Choose the programme you want, then tick how you would get there.' : 'Tick how you would get there.'}
          </p>
          {listing.programmes.map((p) => (
            <ProgrammeCard key={p.id} programme={p} chosen={chosen.id === p.id} selectable={listing.programmes.length > 1} onChoose={() => setProgrammeId(p.id)} />
          ))}

          <div className="showcase-routes">
            <h4 className="showcase-routes__title">Ways to get there</h4>
            {!supported && <p className="recommend-note recommend-note--warn">Pathways aren't available yet for your starting point.</p>}
            {supported && routes.length === 0 && <p className="recommend-note">No pathway to this programme from your starting point.</p>}
            <div className="recommend-routes">
              {shownRoutes.map((r) => (
                <RouteCard key={r.id} route={r} programme={chosen} checked={selected.has(r.id)} onToggle={() => toggle(r)} />
              ))}
            </div>
            {routes.length > ROUTES_SHOWN && (
              <button type="button" className="recommend-link" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show fewer pathways' : `Show all ${routes.length} pathways`}
              </button>
            )}
          </div>

          {listing.entryRoutes.length > 0 && (
            <div className="showcase-entry">
              <span className="showcase-entry__label">Entry programmes at {uni.shortName}</span>
              {listing.entryRoutes.map((r) => (
                <span key={r.kind} className="showcase-entry__route">
                  <strong>{r.kind}</strong> {r.name} · {formatYears(r.months / 12)} · {formatMYR(r.feeMYR)}
                </span>
              ))}
            </div>
          )}

          <div className="recommend-toplist__footer">
            <span className="recommend-dashboard__problems">
              {chains.length === 0 ? 'Tick a pathway above to add it to your canvas' : 'Adds to your canvas; nothing already there is removed'}
            </span>
            <div className="recommend-add-group">
              <button type="button" className="recommended-pathways-modal__confirm" disabled={chains.length === 0} onClick={apply}>
                Add {chains.length || ''} pathway{chains.length === 1 ? '' : 's'} to canvas
              </button>
              <TickToAddNote />
            </div>
          </div>
        </section>
      )}
    </TopListShell>
  );
}

/** One way to reach the university; the final stage is named after the programme chosen above where the level has a course choice. */
function RouteCard({ route, programme, checked, onToggle }: { route: ShowcaseRoute; programme: ShowcaseProgramme; checked: boolean; onToggle: () => void }) {
  const stages = route.stages.map((s, i) => ({
    name: i === route.stages.length - 1 && programme.courseId ? programme.name : s.name,
    label: SHOWCASE_LEVEL_LABEL[s.level],
    provider: s.provider,
    country: 'MY' as const,
    years: s.years,
    fee: formatMYR(s.costMYR),
  }));
  const saved = route.netMYR !== null ? route.grossMYR - route.netMYR : 0;
  const scholarship = route.netMYR !== null && route.waiverPct !== null ? { pct: route.waiverPct, amount: formatMYR(saved), net: formatMYR(route.netMYR) } : null;
  const last = route.stages[route.stages.length - 1];
  return (
    <PathwayCard
      degreeFrom={{ name: last.provider, country: 'MY' }}
      title={route.stages.map((s) => SHOWCASE_LEVEL_LABEL[s.level]).join(' + ')}
      stages={stages}
      totalYears={route.totalYears}
      totalFee={formatMYR(route.grossMYR)}
      scholarship={scholarship}
      details={
        route.notes.length > 0 &&
        route.notes.map((n) => (
          <span key={n} className="pathway-card__note">
            {n}
          </span>
        ))
      }
      checked={checked}
      onToggle={onToggle}
    />
  );
}

function ProgrammeCard({ programme: p, chosen, selectable, onChoose }: { programme: ShowcaseProgramme; chosen: boolean; selectable: boolean; onChoose: () => void }) {
  return (
    <button type="button" className={`showcase-programme${chosen ? ' showcase-programme--chosen' : ''}`} aria-pressed={chosen} onClick={onChoose} disabled={!selectable}>
      <span className="showcase-programme__head">
        <span className="showcase-programme__title">
          <span className="showcase-programme__level">{SHOWCASE_LEVEL_DESCRIPTION[p.level]}</span>
          <span className="showcase-programme__name">{p.name}</span>
        </span>
        <span className="showcase-programme__fee">
          <strong>{formatMYR(p.feeMYR)}</strong>
          <span>total tuition</span>
        </span>
      </span>

      <span className="showcase-programme__facts">
        <span className="showcase-programme__fact">
          <span aria-hidden="true">⏱</span> {formatYears(p.months / 12)}
        </span>
        <span className="showcase-programme__fact">
          <span aria-hidden="true">📅</span> Intakes: {p.intakes}
        </span>
        {p.focus && (
          <span className="showcase-programme__fact">
            <span aria-hidden="true">🎯</span> Focus: {p.focus}
          </span>
        )}
      </span>

      <span className="showcase-programme__panels">
        <span className="showcase-programme__panel showcase-programme__panel--about">
          <span className="showcase-programme__panel-title">
            <span aria-hidden="true">📘</span> About this course
          </span>
          <span className="showcase-programme__panel-text">{p.intro}</span>
        </span>
        <span className="showcase-programme__panel showcase-programme__panel--entry">
          <span className="showcase-programme__panel-title">
            <span aria-hidden="true">✅</span> Minimum entry
          </span>
          <span className="showcase-programme__panel-text">{p.entry}</span>
        </span>
      </span>

      {selectable && (
        <span className="showcase-programme__choose">
          <span className="showcase-programme__radio" aria-hidden="true" />
          {chosen ? 'Chosen programme' : 'Choose this programme'}
        </span>
      )}
    </button>
  );
}

import { useState } from 'react';
import { announcePathwaysPlaced } from '../../graph/pathwaysPlacedEvent';
import type { GraphIndex } from '../../graph/traversal';
import type { ChainStep } from '../../graph/recommendedPathways';
import { TRANSFER_CATEGORIES } from '../../graph/transferPathways';
import { TransferPathwayPicker } from './TransferPathwayPicker';
import { QsRankedScreen } from '../recommend/QsRankedScreen';
import { QsSubjectScreen } from '../recommend/QsSubjectScreen';
import { FieldSearchScreen } from '../recommend/FieldSearchScreen';
import { UniFieldsScreen } from '../recommend/UniFieldsScreen';
import { ProgrammeScreen } from '../recommend/ProgrammeScreen';
import { BrowseFieldScreen, BrowseUniScreen, INITIAL_BROWSE_STATE, PickTrackScreen } from '../recommend/PickChooseScreens';
import type { BrowseState } from '../recommend/PickChooseScreens';
import { TemplateScreen } from '../recommend/TemplateScreen';
import { screenForTarget } from '../recommend/recommendMenu';
import type { RecommendTarget } from '../recommend/recommendMenu';
import { ReadyMadeScreen } from '../recommend/ReadyMadeScreen';
import { TopFieldScreen } from '../recommend/TopFieldScreen';
import { UniShowcaseScreen } from '../recommend/UniShowcaseScreen';
import { PathwayLogo } from '../recommend/PathwayCard';
import { StartInstitutionContext } from '../recommend/startInstitution';
import { RECOMMEND_CATEGORIES } from '../recommend/recommendMenu';
import type { CategoryKey, MenuCategory, ScreenKey } from '../recommend/recommendMenu';
import { topFieldListById } from '../../data/topLists';
import { showcaseById } from '../../data/uniShowcases';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { ModalDoneFooter } from './ModalDoneFooter';

/** Every screen this modal renders opts its whole subtree out of the ambient click-budget wall —
 * see WALL_GARDEN_EXEMPT_ATTR's doc comment for why a checkbox-heavy shortlist can't tolerate the
 * gate popping up mid-selection. Spread onto each root `.modal-overlay` div below. */
const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

const HIDE_ADDED_INFO_KEY = 'pathway-explorer:hideRecommendedPathwaysAddedInfo';

/** Plain get/set on localStorage, no JSON envelope — this is a single boolean flag, not
 * structured data, so it follows useTheme.ts's lighter direct-localStorage convention rather
 * than persistence/localStorageAdapter.ts's versioned-envelope machinery (built for
 * collections/records, overkill for one flag). Wrapped in try/catch like useTheme.ts — private
 * browsing / storage-disabled contexts should degrade to "always show the message", not crash. */
function getHideAddedInfo(): boolean {
  try {
    return localStorage.getItem(HIDE_ADDED_INFO_KEY) === 'true';
  } catch {
    return false;
  }
}
function setHideAddedInfo(): void {
  try {
    localStorage.setItem(HIDE_ADDED_INFO_KEY, 'true');
  } catch {
    // Storage unavailable — the message just reappears next time, no worse than not persisting.
  }
}

interface RecommendedPathwaysModalProps {
  index: GraphIndex;
  /** The pathway's current root graph node id — the student's starting qualification, which decides
   * which routes the recommendation screens can build. */
  rootGraphNodeId: string;
  /** Where the student already studies their starting programme (a graph institution id), or null when they kept it generic. */
  rootInstitutionId?: string | null;
  /** Adds the chosen routes beside what is already on the canvas. Returns false when nothing was placed, so the modal
   * stays open rather than closing on a no-op. */
  onApply: (chains: ChainStep[][]) => boolean;
  onClose: () => void;
  /** What the student searched for in Add next stage: a field (its routes), a university (its fields) or both: the box opens straight there. */
  initialTarget?: RecommendTarget | null;
  /** Opens the starting-point box from the field's routes ("Routes from SPM · Change"). */
  onChangeStart?: () => void;
}

/** Where the modal is: the home menu, one category's options, or a screen (remembering its category for Back). */
type Place = { kind: 'home' } | { kind: 'category'; category: CategoryKey } | { kind: 'screen'; screen: ScreenKey; category: CategoryKey; trail?: ScreenKey[] };

/**
 * "Uni Enrol's University Pathway Recommendations" — opens on a home menu of six
 * categories (see ui/recommend/recommendMenu.ts). A category opens its list of options, each leading into its
 * own screen; a category with a single option opens that screen straight away. Confirming places only the pathways the student actually ticked (never a bulk
 * auto-populate) — see useGraphState.ts's applyRecommendedPathways, shared across every category.
 * After a successful add, swaps to a one-time "what to do next" message (see `justAdded` below)
 * instead of just closing, unless the student has previously dismissed it for good.
 */
export function RecommendedPathwaysModal(props: RecommendedPathwaysModalProps) {
  return (
    <StartInstitutionContext.Provider value={props.rootInstitutionId ?? null}>
      <RecommendedPathwaysBox {...props} />
    </StartInstitutionContext.Provider>
  );
}

function RecommendedPathwaysBox({ index, rootGraphNodeId, onApply, onClose, initialTarget = null, onChangeStart }: RecommendedPathwaysModalProps) {
  const [place, setPlace] = useState<Place>(() => {
    const screen = initialTarget ? screenForTarget(initialTarget) : null;
    return screen ? { kind: 'screen', screen, category: 'fos' } : { kind: 'home' };
  });
  const [justAdded, setJustAdded] = useState(false);
  const [browse, setBrowse] = useState<BrowseState>(INITIAL_BROWSE_STATE);
  const updateBrowse = (next: Partial<BrowseState>) => setBrowse((prev) => ({ ...prev, ...next }));
  /** Opens a screen on top of the one showing, so Back returns to it. */
  const goTo = (screen: ScreenKey) => setPlace((p) => ({ kind: 'screen', screen, category: 'fos', trail: p.kind === 'screen' ? [...(p.trail ?? []), p.screen] : [] }));

  /** Shared by every category's confirm button — checks getHideAddedInfo() so a student who's
   * dismissed the message for good just closes straight back to the canvas regardless of which
   * category placed the pathways. */
  const handlePlaced = () => {
    announcePathwaysPlaced();
    if (getHideAddedInfo()) onClose();
    else setJustAdded(true);
  };

  // From inside a screen, the ✕ and Done step back to the menu; only the home menu's own ✕ and Done close the whole box.
  const goHome = () => setPlace({ kind: 'home' });
  const categoryOf = (key: CategoryKey) => RECOMMEND_CATEGORIES.find((c) => c.key === key)!;
  const openCategory = (cat: MenuCategory) =>
    setPlace(cat.options.length === 1 ? { kind: 'screen', screen: cat.options[0].screen, category: cat.key } : { kind: 'category', category: cat.key });
  /** Back from a screen: to its category's options, or home when the category only has that one screen. */
  const backFromScreen = () => {
    if (place.kind !== 'screen') return goHome();
    const trail = place.trail ?? [];
    if (trail.length > 0) return setPlace({ ...place, screen: trail[trail.length - 1], trail: trail.slice(0, -1) });
    if (place.screen === 'browse' || place.screen === 'template') return onClose();
    // A field's routes at a university opened from the search box go back to that university's fields; a field or a university's fields on its
    // own have no menu behind them: Back returns to the canvas.
    if (place.screen.startsWith('field:') && place.screen.includes('@')) return setPlace({ kind: 'screen', screen: `uni:${place.screen.split('@')[1]}`, category: 'fos' });
    if (place.screen.startsWith('field:') || place.screen.startsWith('uni:') || place.screen.startsWith('programme:')) return onClose();
    const cat = categoryOf(place.category);
    setPlace(cat.options.length > 1 ? { kind: 'category', category: cat.key } : { kind: 'home' });
  };

  if (justAdded) {
    return (
      <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
        <div className="modal-surface pathway-added" role="dialog" aria-label="Pathway added" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="modal-surface__close pathway-added__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
          <div className="pathway-added__hero">
            <span className="pathway-added__tick" aria-hidden="true">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <h2 className="pathway-added__title">Pathway added</h2>
            <small className="pathway-added__note">Your Pathway Is Not Complete</small>
          </div>
          <ol className="pathway-added__steps">
            <li>
              <span className="pathway-added__number">1</span>
              <span>
                <strong>Enter your results</strong>
                <small>See scholarships and net fees</small>
              </span>
            </li>
            <li>
              <span className="pathway-added__number">2</span>
              <span>
                <strong>Choose your course</strong>
                <small>Or change university</small>
              </span>
            </li>
          </ol>
          <button type="button" className="pathway-added__done" autoFocus onClick={onClose}>
            Got it
          </button>
          <button
            type="button"
            className="pathway-added__dismiss"
            onClick={() => {
              setHideAddedInfo();
              onClose();
            }}
          >
            Don't show this again
          </button>
        </div>
      </div>
    );
  }

  if (place.kind === 'home' || place.kind === 'category') {
    const category = place.kind === 'category' ? categoryOf(place.category) : null;
    return (
      <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
        <div className="modal-surface recommended-pathways-modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-surface__header">
            <span className="modal-surface__title">{category ? category.title : "Uni Enrol's University Pathway Recommendations"}</span>
            <button type="button" className="modal-surface__close" onClick={category ? goHome : onClose} aria-label={category ? 'Back to all categories' : 'Close'}>
              ✕
            </button>
          </div>
          <div className="modal-surface__body">
            {category ? (
              <>
                <div className="recommend-dashboard__toolbar">
                  <button type="button" className="entry-point-selector__back" onClick={goHome}>
                    ← Back
                  </button>
                </div>
                <p className="recommend-menu__intro">
                  <span aria-hidden="true">{category.icon}</span> {category.hint}
                </p>
                <div className="recommend-menu__options">
                  {category.options.map((o) => (
                    <button
                      key={o.screen}
                      type="button"
                      className={`recommend-menu__option recommend-menu__option--${category.key}${o.sponsored ? ' recommend-menu__option--sponsored' : ''}`}
                      onClick={() => setPlace({ kind: 'screen', screen: o.screen, category: category.key })}
                    >
                      <span className="recommend-menu__option-icon" aria-hidden="true">
                        {o.logo ? (
                          o.logo.wordmarkUrl ? <img className="recommend-menu__wordmark" src={o.logo.wordmarkUrl} alt="" /> : <PathwayLogo name={o.logo.name} size="lg" />
                        ) : (
                          o.icon
                        )}
                      </span>
                      <span className="recommend-menu__option-text">
                        <span className="recommend-menu__option-title">
                          {o.title}
                          {o.sponsored && <span className="recommended-pathways-modal__sponsored-pill recommend-menu__pill">Sponsored</span>}
                        </span>
                        <span className="recommend-menu__option-hint">{o.hint}</span>
                      </span>
                      <span className="recommend-menu__chevron" aria-hidden="true">
                        ›
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="recommended-pathways-modal__categories">
                  {RECOMMEND_CATEGORIES.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      className={`recommended-pathways-modal__category-option recommended-pathways-modal__category-option--${cat.key}`}
                      onClick={() => openCategory(cat)}
                    >
                      <span className="recommended-pathways-modal__category-option-icon" aria-hidden="true">
                        {cat.icon}
                      </span>
                      <span className="recommended-pathways-modal__category-option-title">{cat.title}</span>
                      <span className="recommended-pathways-modal__category-option-hint">{cat.hint}</span>
                      {cat.options.length > 1 && <span className="recommend-menu__count">{cat.options.length} options</span>}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <ModalDoneFooter onClose={category ? goHome : onClose} />
        </div>
      </div>
    );
  }

  const screen = place.screen;
  // In Pick and Choose, ✕ and Done close the whole box (Back is the way to step back); elsewhere they step back, as before.
  const browsing = screen.startsWith('browse') || screen === 'template' || (place.trail?.length ?? 0) > 0;
  const common = { index, rootGraphNodeId, onBack: backFromScreen, onClose: browsing ? onClose : backFromScreen, onApply, onPlaced: handlePlaced };
  if (screen === 'template') return <TemplateScreen {...common} onChangeStart={onChangeStart} />;
  if (screen === 'browse') return <PickTrackScreen {...common} onTrack={(track) => goTo(track === 'field' ? 'browse:field' : 'browse:uni')} />;
  const browseProps = { ...common, state: browse, onState: updateBrowse, onChangeStart };
  if (screen === 'browse:field') return <BrowseFieldScreen {...browseProps} onPickField={(fieldId, level) => (updateBrowse({ level }), goTo(`field:${fieldId}`))} onPickProgramme={(nodeId) => goTo(`programme:${nodeId}`)} />;
  if (screen === 'browse:uni') {
    return <BrowseUniScreen {...browseProps} onPickUni={(uniId, fieldId) => (updateBrowse({ level: 'degree' }), goTo(fieldId ? `field:${fieldId}@${uniId}` : `uni:${uniId}`))} />;
  }
  if (screen === 'fos-browse') return <ReadyMadeScreen {...common} />;
  if (screen.startsWith('field:')) {
    const [fieldId, uniId] = screen.slice(6).split('@');
    // Picked from "by field" at a shorter level, the field opens on that level's courses.
    const from = place.trail?.at(-1);
    const fromBrowse = from !== undefined && (from === 'browse:field' || from.startsWith('uni:'));
    return <FieldSearchScreen key={screen} {...common} fieldId={fieldId} uniId={uniId} initialLevel={fromBrowse ? (fieldId === 'acca' ? 'professional' : browse.level) : undefined} preuNodeId={fromBrowse && browse.level === 'preu-degree' ? (browse.preu ?? undefined) : undefined} onChangeStart={onChangeStart} />;
  }
  if (screen.startsWith('programme:')) {
    const [programmeId, atUni] = screen.slice(10).split('@');
    return <ProgrammeScreen key={screen} {...common} programmeId={programmeId} uniId={atUni} onChangeStart={onChangeStart} />;
  }
  if (screen.startsWith('uni:')) {
    const uniId = screen.slice(4);
    return (
      <UniFieldsScreen
        key={screen}
        {...common}
        uniId={uniId}
        level={browse.level}
        onLevel={(level) => updateBrowse({ level })}
        preu={browse.preu}
        onPreu={(preu) => updateBrowse({ preu })}
        onPickField={(fieldId, level) => (updateBrowse({ level }), goTo(`field:${fieldId}@${uniId}`))}
        onPickProgramme={(ids) => goTo(`programme:${ids}@${uniId}`)}
        onChangeStart={onChangeStart}
      />
    );
  }
  if (screen === 'qs-subject') return <QsSubjectScreen {...common} />;
  if (screen === 'qs:MY' || screen === 'qs:UK' || screen === 'qs:AU') return <QsRankedScreen key={screen} {...common} dest={screen.slice(3) as 'MY' | 'UK' | 'AU'} topN={10} />;
  if (screen.startsWith('top:')) {
    const list = topFieldListById(screen.slice(4));
    if (list) return <TopFieldScreen key={screen} {...common} list={list} />;
  }
  if (screen.startsWith('showcase:')) {
    const uni = showcaseById(screen.slice(9));
    if (uni) return <UniShowcaseScreen key={screen} {...common} uni={uni} />;
  }

  const categoryMeta = TRANSFER_CATEGORIES.find((c) => c.key === screen);
  if (!categoryMeta) return null;
  return (
    <TransferPathwayPicker key={screen} categoryMeta={categoryMeta} index={index} onApply={onApply} onPlaced={handlePlaced} onBack={backFromScreen} onClose={backFromScreen} />
  );
}

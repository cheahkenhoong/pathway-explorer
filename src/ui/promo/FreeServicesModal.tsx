import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { whatsappLink } from '../../graph/counsellorContact';
import { ASSIGNED_COUNSELLOR } from '../../data/assignedCounsellor';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { FROM_OPTIONS, PHASES, SCENARIOS, scenarioById } from './freeServicesJourney';
import type { ScenarioId } from './freeServicesJourney';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

/** The tree's connecting lines, drawn in a 0–100 box that stretches to the row's width. The three leaves sit at 16.7 / 50 / 83.3 and
 * their two parents at 33.3 (Malaysian, over the first two leaves) and 83.3 (international); the lines on the chosen path light up. */
function TreeLines({ band, selected }: { band: 'top' | 'bottom'; selected: ScenarioId }) {
  const from = scenarioById(selected).from;
  const on = (active: boolean) => `free-services__line${active ? ' free-services__line--on' : ''}`;
  if (band === 'top') {
    return (
      <svg className="free-services__lines" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <path className={on(true)} d="M50 0 V8" />
        <path className={on(from === 'my')} d="M50 8 H33.3 V20" />
        <path className={on(from === 'intl')} d="M50 8 H83.3 V20" />
      </svg>
    );
  }
  return (
    <svg className="free-services__lines" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
      <path className={on(selected === 'my-local' || selected === 'my-overseas')} d="M33.3 0 V8" />
      <path className={on(selected === 'my-local')} d="M33.3 8 H16.7 V20" />
      <path className={on(selected === 'my-overseas')} d="M33.3 8 H50 V20" />
      <path className={on(selected === 'intl-my')} d="M83.3 0 V20" />
    </svg>
  );
}

/** "How Our Services Work", the pop-up opened by "See Our Free Services" under the Apply box on the canvas: a small decision tree (where
 * are you from, where do you want to study) whose three endings each show the steps Uni Enrol takes that student through. */
export function FreeServicesModal({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState<ScenarioId>('my-local');
  /** The step opened to read how it works (one at a time). */
  const [openStep, setOpenStep] = useState<string | null>(null);
  const choose = (id: ScenarioId) => {
    setSelected(id);
    setOpenStep(null);
  };
  const scenario = scenarioById(selected);
  const openStepData = scenario.steps.find((s) => s.title === openStep);
  const howRef = useRef<HTMLDivElement | null>(null);

  // Opening a service scrolls the box down to its description, so the student's eye is led to what it says (it sits below the steps).
  useEffect(() => {
    if (!openStep || !howRef.current) return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    howRef.current.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [openStep]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface free-services" role="dialog" aria-label="How our services work" onClick={(e) => e.stopPropagation()}>
        <div className="free-services__hero">
          <button type="button" className="free-services__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
          <span className="free-services__spark free-services__spark--a" aria-hidden="true">✨</span>
          <span className="free-services__spark free-services__spark--b" aria-hidden="true">🎉</span>
          <span className="free-services__spark free-services__spark--c" aria-hidden="true">⭐</span>
          <span className="free-services__gift" aria-hidden="true">🎁</span>
          <h2 className="free-services__headline">How Our Services Work</h2>
          <span className="free-services__pill">100% FREE for students</span>
        </div>

        <div className="modal-surface__body free-services__body">
          <p className="free-services__question">Start Here</p>

          <div className="free-services__tree">
            <TreeLines band="top" selected={selected} />
            <div className="free-services__parents">
              {/* Choosing who you are picks the first journey under it; a Malaysian student then chooses between the two below. */}
              <button
                type="button"
                aria-pressed={scenario.from === 'my'}
                className={`free-services__parent free-services__parent--my${scenario.from === 'my' ? ' free-services__parent--on' : ''}`}
                onClick={() => scenario.from !== 'my' && choose('my-local')}
              >
                <span aria-hidden="true">{FROM_OPTIONS.my.icon}</span> {FROM_OPTIONS.my.label}
              </button>
              <button
                type="button"
                aria-pressed={scenario.from === 'intl'}
                className={`free-services__parent free-services__parent--intl${scenario.from === 'intl' ? ' free-services__parent--on' : ''}`}
                onClick={() => choose('intl-my')}
              >
                <span aria-hidden="true">{FROM_OPTIONS.intl.icon}</span> {FROM_OPTIONS.intl.label}
              </button>
            </div>
            <TreeLines band="bottom" selected={selected} />
            <div className="free-services__leaves" role="radiogroup" aria-label="Where you will study">
              {SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={s.id === selected}
                  className={`free-services__leaf${s.id === selected ? ' free-services__leaf--on' : ''}`}
                  onClick={() => choose(s.id)}
                >
                  <span className="free-services__leaf-icon" aria-hidden="true">{s.icon}</span>
                  <span className="free-services__leaf-label">{s.label}</span>
                  <span className="free-services__leaf-sub">{s.sub}</span>
                </button>
              ))}
            </div>
          </div>

          <h3 className="free-services__journey-title">{scenario.heading}</h3>
          <ol className="free-services__phases" key={selected}>
            {PHASES.map((phase, i) => (
              <li key={phase.id} className={`free-services__phase-card free-services__phase-card--${phase.id}`} style={{ '--i': i } as CSSProperties}>
                <span className="free-services__phase-head">
                  <span className="free-services__phase-number" aria-hidden="true">{phase.number}</span>
                  <span className="free-services__phase-name">
                    <strong>{phase.title}</strong>
                    <span>{phase.blurb}</span>
                  </span>
                </span>
                <ul className="free-services__chips">
                  {scenario.steps
                    .filter((step) => step.phase === phase.id)
                    .map((step) => (
                      <li key={step.title} className={`free-services__chip${openStep === step.title ? ' free-services__chip--open' : ''}`}>
                        <button
                          type="button"
                          className="free-services__chip-button"
                          aria-expanded={openStep === step.title}
                          aria-controls="free-services-how"
                          onClick={() => setOpenStep(openStep === step.title ? null : step.title)}
                        >
                          <span aria-hidden="true">{step.icon}</span>
                          <span className="free-services__chip-title">{step.title}</span>
                          <span className="free-services__chip-chevron" aria-hidden="true">▾</span>
                        </button>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ol>
          {openStepData && (
            <div className={`free-services__how free-services__how--${openStepData.phase}`} id="free-services-how" key={openStepData.title} ref={howRef}>
              <p className="free-services__how-title">
                <span aria-hidden="true">{openStepData.icon}</span> {openStepData.title}
              </p>
              <p className="free-services__how-detail">{openStepData.detail}</p>
              <ul className="free-services__how-list">
                {openStepData.how.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="free-services__end">🎓 You’re enrolled. Welcome to campus!</p>
        </div>

        <ModalDoneFooter onClose={onClose} className="free-services__footer">
          <a
            className="free-services__cta"
            href={whatsappLink('Hi, I saw how your free services work and would like to speak with a counsellor.', ASSIGNED_COUNSELLOR.whatsappNumber)}
            target="_blank"
            rel="noopener noreferrer"
          >
            💬 Start with a free chat
          </a>
        </ModalDoneFooter>
      </div>
    </div>
  );
}

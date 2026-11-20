import { useState } from 'react';
import type { CSSProperties } from 'react';
import { useWallGarden } from '../../hooks/useWallGarden';
import { useStudentProfile } from '../../hooks/useStudentProfile';
import { RegistrationForm } from './RegistrationForm';
import type { RegistrationFormValues } from '../../types/studentProfile';

const BENEFITS: { icon: string; label: string }[] = [
  { icon: '🛤️', label: 'Unlimited Pathway Building' },
  { icon: '🎯', label: 'Pathway Recommendations' },
  { icon: '💾', label: 'Save & Compare Pathways' },
  { icon: '📊', label: 'Pathway Analysis Report' },
  { icon: '✨', label: 'See My Student Life' },
  { icon: '🧑‍🏫', label: 'Counsellor Support' },
];

const TITLE_BY_REASON = {
  save: 'Create Account To Save Your Pathways',
  clickLimit: 'Create Account To Continue Your Exploration',
  counsellor: 'Create Account To Access Counsellor Features',
  studentLife: 'Create Account To See Your Student Life',
  apply: 'Create Account To Submit Your Application',
} as const;

/**
 * The walled-garden simulation's nag — opened by useWallGarden() either after the ambient
 * 50-click budget runs out, or immediately on the always-premium Save action. The headline
 * reflects whichever one triggered it. The header X is always available — closing it never
 * itself unlocks anything: once the click budget is genuinely spent, the very next click anywhere
 * re-opens the same prompt (see registerClick), so a student who dismisses and keeps clicking
 * quickly discovers the limit is real rather than assuming it went away. "Reset" only re-arms the
 * click budget — it does NOT unlock Save, which stays gated until registration is completed.
 *
 * Two views share this one box: the benefits/intro view (default) and the registration form,
 * opened by "Create Account" — `view` is local, not part of useWallGarden, since nothing outside
 * this modal ever needs to know which one is showing. "Override" is a separate, form-free admin
 * shortcut living in the intro view alongside Reset/Create Account — same end effect as a
 * completed form (see useWallGarden's override), just without collecting anything.
 */
export function RegistrationGateModal() {
  const { promptOpen, promptReason, reset, createAccount, override, closePrompt } = useWallGarden();
  const { setIdentity } = useStudentProfile();
  const [view, setView] = useState<'intro' | 'form'>('intro');
  if (!promptOpen) return null;

  const title = TITLE_BY_REASON[promptReason ?? 'clickLimit'];

  const handleClose = () => {
    setView('intro');
    closePrompt();
  };

  const handleFormSubmit = (values: RegistrationFormValues) => {
    setIdentity(values);
    createAccount();
    setView('intro');
  };

  const handleOverride = () => {
    override();
    setView('intro');
  };

  return (
    <div className="modal-overlay modal-overlay--gate">
      <div className={`modal-surface registration-gate${view === 'form' ? ' registration-gate--form' : ''}`}>
        <div className="registration-gate__hero">
          <button type="button" className="registration-gate__hero-close" onClick={handleClose} aria-label="Close">
            ✕
          </button>
          <span className="registration-gate__spark registration-gate__spark--a" aria-hidden="true">✨</span>
          <span className="registration-gate__spark registration-gate__spark--b" aria-hidden="true">⭐</span>
          <span className="registration-gate__rocket" aria-hidden="true">{view === 'form' ? '📝' : '🚀'}</span>
          <h2 className="registration-gate__headline">{view === 'form' ? 'Create Your Account' : title}</h2>
          <span className="registration-gate__free-pill">Free · takes under a minute</span>
        </div>
        <div className="modal-surface__body">
          {view === 'form' ? (
            <RegistrationForm onSubmit={handleFormSubmit} onCancel={() => setView('intro')} />
          ) : (
            <>
              <p className="registration-gate__intro">Create a free Uni Enrol account to unlock these features:</p>
              <div className="registration-gate__benefits">
                {BENEFITS.map((benefit, i) => (
                  <div
                    key={benefit.label}
                    className="registration-gate__benefit-tile"
                    style={{ '--i': i, '--hue': `${(i * 52 + 340) % 360}` } as CSSProperties}
                  >
                    <span className="registration-gate__benefit-icon" aria-hidden="true">
                      {benefit.icon}
                    </span>
                    <span className="registration-gate__benefit-label">{benefit.label}</span>
                  </div>
                ))}
              </div>
              <div className="registration-gate__actions">
                <button type="button" className="registration-gate__override" onClick={handleOverride}>
                  Override
                </button>
                <button type="button" className="registration-gate__reset" onClick={reset}>
                  Reset
                </button>
                <button type="button" className="registration-gate__create" onClick={() => setView('form')}>
                  Create Account
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

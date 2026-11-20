import { useState } from 'react';
import type { ReactNode } from 'react';
import { useSavedPathways } from '../../hooks/useSavedPathways';
import { SavedPathwaysLibrary } from '../panels/SavedPathwaysLibrary';
import { CompareTable } from '../panels/CompareTable';
import { StudentProfilePanel } from '../panels/StudentProfilePanel';
import { useWallGarden } from '../../hooks/useWallGarden';
import { useTheme } from '../../hooks/useTheme';
import { useIsMobileView } from '../../hooks/useViewMode';
import { ViewSwitch } from './ViewSwitch';
import { openAssistant } from '../../assistant/store';

type Workspace = 'student' | 'counsellor';

interface AppShellProps {
  children: ReactNode;
  activeWorkspace: Workspace;
  onSwitchWorkspace: (workspace: Workspace) => void;
}

const THEME_ICON = { system: '🖥️', dark: '🌙', light: '☀️' } as const;
const THEME_LABEL = { system: 'System theme', dark: 'Night theme', light: 'Day theme' } as const;

/**
 * The "From" country select moved into StartingPointModal (opened from the pathway's root card —
 * see GraphCanvas.tsx/StartHereCard.tsx), which is where `originCountry` itself is set. PTPTN's
 * family-income question used to be a top-bar control too, but per explicit user request now
 * lives contextually inside "3. See Fees & Scholarships" instead (see FeesScholarshipsButton.tsx's
 * PtptnLoanRows / PtptnStatusPicker.tsx) — still the same global usePtptnSettings() context
 * either way, just opened from wherever a student actually needs it instead of an always-visible
 * top-bar slot.
 */
export function AppShell({ children, activeWorkspace, onSwitchWorkspace }: AppShellProps) {
  const { snapshots, setPreferenceRank, setNote, moveSnapshot, libraryOpen, setLibraryOpen } = useSavedPathways();
  const { registerClick, requireAccount } = useWallGarden();
  const { mode, cycle } = useTheme();
  const [compareIds, setCompareIds] = useState<string[] | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const isMobile = useIsMobileView();
  const [menuOpen, setMenuOpen] = useState(false);

  // Only the forward hop (student → counsellor's recommended pathway) is walled — stepping back to the student's own pathway is never gated.
  const switchWorkspace = () => {
    if (activeWorkspace === 'student' && !requireAccount('counsellor')) return;
    onSwitchWorkspace(activeWorkspace === 'student' ? 'counsellor' : 'student');
  };
  const workspaceLabel = activeWorkspace === 'student' ? 'Counsellor Recommendation' : '← Back to My Pathway';

  return (
    <div className="app-shell" onClickCapture={registerClick}>
      {isMobile ? (
        <header className="app-shell__top-bar app-shell__top-bar--mobile">
          <span className="app-shell__logo-mark" aria-hidden="true">
            UE
          </span>
          <div className="app-shell__title-wrap">
            <h1 className="app-shell__title app-shell__title--mobile">Pathway Explorer</h1>
            <span className="app-shell__subtitle">by Uni Enrol</span>
          </div>
          <ViewSwitch variant="icon" />
          <button type="button" className="app-shell__menu-btn" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          {menuOpen && (
            <>
              <button type="button" className="app-shell__menu-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
              <div className="app-shell__menu" role="menu">
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); switchWorkspace(); }}>
                  {workspaceLabel}
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setProfileOpen(true); }}>
                  Student Profile
                </button>
                <button type="button" role="menuitem" onClick={cycle}>
                  {THEME_ICON[mode]} {THEME_LABEL[mode]}
                </button>
              </div>
            </>
          )}
        </header>
      ) : (
        <header className="app-shell__top-bar">
          <h1 className="app-shell__title">Uni Enrol — Pathway Explorer</h1>
          <div className="app-shell__top-bar-actions">
            <button type="button" className="app-shell__workspace-switch" onClick={switchWorkspace}>
              {workspaceLabel}
            </button>
            {activeWorkspace === 'student' && (
              <button type="button" className="app-shell__assistant-btn" onClick={openAssistant}>
                <span aria-hidden="true">✦</span> Pathway Assistant
              </button>
            )}
            <button type="button" className="app-shell__profile-btn" onClick={() => setProfileOpen(true)}>
              <span className="app-shell__profile-icon" aria-hidden="true">
                ◐
              </span>
              Student Profile
            </button>
            <ViewSwitch variant="pill" />
            <button
              type="button"
              className="app-shell__theme-toggle"
              onClick={cycle}
              title={`${THEME_LABEL[mode]} — click to change`}
              aria-label={`Theme: ${THEME_LABEL[mode]}. Click to change.`}
            >
              {THEME_ICON[mode]}
            </button>
          </div>
        </header>
      )}
      {children}
      {libraryOpen && (
        <SavedPathwaysLibrary
          onClose={() => setLibraryOpen(false)}
          onCompare={(ids) => {
            setCompareIds(ids);
            setLibraryOpen(false);
          }}
        />
      )}
      {compareIds && (
        <CompareTable
          snapshots={snapshots.filter((s) => compareIds.includes(s.id))}
          onRemove={(id) => setCompareIds((prev) => (prev ? prev.filter((i) => i !== id) : prev))}
          onSetPreferenceRank={setPreferenceRank}
          onSetNote={setNote}
          onMoveSnapshot={moveSnapshot}
          onBack={() => {
            setCompareIds(null);
            setLibraryOpen(true);
          }}
          onClose={() => setCompareIds(null)}
        />
      )}
      {profileOpen && <StudentProfilePanel onClose={() => setProfileOpen(false)} />}
    </div>
  );
}

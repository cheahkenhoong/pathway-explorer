import { createContext, createElement, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { RegistrationFormValues, StudentProfileIdentity, StudentProfileTag } from '../types/studentProfile';
import { DEFAULT_STUDENT_PROFILE_IDENTITY } from '../types/studentProfile';
import { loadFromSessionStorage, saveToSessionStorage } from '../persistence/sessionStorageAdapter';
import { computeStudentProfileTags } from '../graph/studentProfileTags';
import { useSavedPathways } from './useSavedPathways';
import { usePtptnSettings } from './usePtptn';

const STUDENT_PROFILE_IDENTITY_KEY = 'studentProfileIdentity';

interface StudentProfileContextValue {
  identity: StudentProfileIdentity;
  /** Called once, by RegistrationGateModal, when the registration form is submitted — replaces
   * the whole identity (the form always collects every field together, so there's no partial-
   * update case to support). */
  setIdentity: (values: RegistrationFormValues) => void;
  /** Forgets the registered identity (used when the whole session is started over). */
  clearIdentity: () => void;
  /** Recomputed live off identity + saved pathways + PTPTN settings — see
   * graph/studentProfileTags.ts. Never stored itself. */
  tags: StudentProfileTag[];
}

const StudentProfileContext = createContext<StudentProfileContextValue | null>(null);

/**
 * Session-scoped "Student Profile" — identity captured at registration (see
 * RegistrationGateModal/RegistrationForm) persisted via sessionStorage so it survives a reload
 * but clears when the tab closes, matching this app's existing wall-garden simulation rather than
 * the localStorage-backed saved pathways/PTPTN settings it reads from. Mounted inside both
 * SavedPathwaysProvider and PtptnSettingsProvider (see App.tsx) since it reads both directly to
 * compute tags.
 */
export function StudentProfileProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentityState] = useState<StudentProfileIdentity>(() =>
    loadFromSessionStorage(STUDENT_PROFILE_IDENTITY_KEY, DEFAULT_STUDENT_PROFILE_IDENTITY),
  );
  const { snapshots } = useSavedPathways();
  const ptptnSettings = usePtptnSettings();

  const setIdentity = useCallback((values: RegistrationFormValues) => {
    setIdentityState(values);
    saveToSessionStorage(STUDENT_PROFILE_IDENTITY_KEY, values);
  }, []);

  const clearIdentity = useCallback(() => {
    setIdentityState(DEFAULT_STUDENT_PROFILE_IDENTITY);
    saveToSessionStorage(STUDENT_PROFILE_IDENTITY_KEY, DEFAULT_STUDENT_PROFILE_IDENTITY);
  }, []);

  const tags = useMemo(
    () => computeStudentProfileTags(identity, snapshots, ptptnSettings),
    [identity, snapshots, ptptnSettings],
  );

  const value = useMemo(() => ({ identity, setIdentity, clearIdentity, tags }), [identity, setIdentity, clearIdentity, tags]);
  return createElement(StudentProfileContext.Provider, { value }, children);
}

export function useStudentProfile(): StudentProfileContextValue {
  const ctx = useContext(StudentProfileContext);
  if (!ctx) throw new Error('useStudentProfile must be used within a StudentProfileProvider');
  return ctx;
}

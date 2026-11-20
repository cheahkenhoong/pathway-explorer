import { createContext, createElement, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { PtptnIncomeCategory, PtptnOriginCountry, PtptnSettings } from '../engines/ptptn';
import { loadFromStorage, saveToStorage } from '../persistence/localStorageAdapter';

const ORIGIN_COUNTRY_KEY = 'originCountry';
const PTPTN_INCOME_CATEGORY_KEY = 'ptptnIncomeCategory';

interface PtptnSettingsContextValue extends PtptnSettings {
  /** Always sets a real country, never back to null — once chosen, the "Choose country"
   * placeholder in StartingPointModal.tsx's <select> is disabled and unreachable again. */
  setOriginCountry: (country: PtptnOriginCountry) => void;
  setIncomeCategory: (category: PtptnIncomeCategory | null) => void;
}

const PtptnSettingsContext = createContext<PtptnSettingsContextValue | null>(null);

/** Global, not per-pathway — this describes the STUDENT using the app (where they're from,
 * their family's income bracket for PTPTN purposes), not any one card in the tree, so it lives
 * alongside AcademicResultsProvider rather than inside the working-pathway store. Persisted the
 * same way (see persistence/localStorageAdapter.ts) so it survives a reload like everything else
 * here does. */
export function PtptnSettingsProvider({ children }: { children: ReactNode }) {
  // Genuinely unset until the student picks one (StartingPointModal.tsx's "Choose country"
  // placeholder) — was previously defaulted to 'MY', which silently assumed Malaysia before the
  // student had said anything and let them skip past the PTPTN-relevance question entirely.
  const [originCountry, setOriginCountryState] = useState<PtptnOriginCountry | null>(() =>
    loadFromStorage<PtptnOriginCountry | null>(ORIGIN_COUNTRY_KEY, null),
  );
  const [incomeCategory, setIncomeCategoryState] = useState<PtptnIncomeCategory | null>(() =>
    loadFromStorage<PtptnIncomeCategory | null>(PTPTN_INCOME_CATEGORY_KEY, null),
  );

  const setOriginCountry = useCallback((country: PtptnOriginCountry) => {
    setOriginCountryState(country);
    saveToStorage(ORIGIN_COUNTRY_KEY, country);
  }, []);

  const setIncomeCategory = useCallback((category: PtptnIncomeCategory | null) => {
    setIncomeCategoryState(category);
    saveToStorage(PTPTN_INCOME_CATEGORY_KEY, category);
  }, []);

  const value = useMemo(
    () => ({ originCountry, incomeCategory, setOriginCountry, setIncomeCategory }),
    [originCountry, incomeCategory, setOriginCountry, setIncomeCategory],
  );
  return createElement(PtptnSettingsContext.Provider, { value }, children);
}

export function usePtptnSettings(): PtptnSettingsContextValue {
  const ctx = useContext(PtptnSettingsContext);
  if (!ctx) throw new Error('usePtptnSettings must be used within a PtptnSettingsProvider');
  return ctx;
}

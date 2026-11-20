import { useCallback, useState } from 'react';
import { EMPTY_FORM, sanitizeForm } from '../engines/recommendForm';
import type { RecommendForm } from '../engines/recommendForm';
import { loadFromStorage, saveToStorage } from '../persistence/localStorageAdapter';

const STORAGE_KEY = 'recommendForm';

/** The Recommend Pathways Input Dashboard's answers, persisted so a student who closes the tool
 * and comes back doesn't have to start over. Every edit goes through sanitizeForm so the form can
 * never hold an inconsistent combination (e.g. a priority for a preference that was cleared). */
export function useRecommendForm() {
  const [form, setFormState] = useState<RecommendForm>(() => sanitizeForm({ ...EMPTY_FORM, ...loadFromStorage<Partial<RecommendForm>>(STORAGE_KEY, {}) }));

  const update = useCallback((edit: (f: RecommendForm) => RecommendForm) => {
    setFormState((prev) => {
      const next = sanitizeForm(edit(prev));
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    saveToStorage(STORAGE_KEY, EMPTY_FORM);
    setFormState(EMPTY_FORM);
  }, []);

  return { form, update, reset };
}

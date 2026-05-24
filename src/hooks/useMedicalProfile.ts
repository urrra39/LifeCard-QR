import { useCallback, useEffect, useRef, useState } from 'react';

import type { MedicalProfile } from '@/types';
import { emptyProfile, loadDraft, saveDraft } from '@/utils/storage';

/**
 * Stateful container for the in-progress medical profile draft.
 *
 * - Hydrates from `localStorage` on mount (so reloading the form is non-destructive).
 * - Auto-saves every change with a debounced `requestIdleCallback` write.
 * - Exposes a `reset` action to clear the draft and start over.
 */
export function useMedicalProfile() {
  const [profile, setProfile] = useState<MedicalProfile>(() => loadDraft() ?? emptyProfile());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = useCallback((updater: (prev: MedicalProfile) => MedicalProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      // Debounced save (300 ms) — avoids hammering localStorage on every keystroke.
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveDraft(next);
      }, 300);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setProfile(emptyProfile());
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('lifecard.draft.v1');
    }
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  return { profile, update, reset, setProfile };
}

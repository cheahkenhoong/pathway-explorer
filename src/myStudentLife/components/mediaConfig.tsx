// =============================================================================
// Media slot registry — one shared store of "what's filled into which slot",
// scoped to a single open modal instance. Lets the "copy media config" button
// see every slot across all six screens regardless of which one is currently
// in view (all screens stay mounted in the swipe carousel, so this doesn't
// strictly need to survive an unmount, but centralising it here keeps
// MediaSlot itself a plain controlled component).
// =============================================================================
import { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';

export type MediaSlotValue =
  | { kind: 'file'; filename: string; previewUrl: string }
  /** `stock` is set for a stock photo supplied by the app (with its credit), absent for one the viewer added. */
  | { kind: 'image'; rawUrl: string; stock?: { credit: string; license: string; page: string; position?: string } }
  | { kind: 'error'; rawUrl: string; message: string };

interface MediaConfigContextValue {
  get: (key: string) => MediaSlotValue | undefined;
  set: (key: string, value: MediaSlotValue | undefined) => void;
  /** Only pasted-URL slots survive (kind !== 'file') — dropped local files die with the tab, so
   * exporting them would just produce a copy-pasteable blob: URL nobody can do anything with. */
  exportConfig: () => Record<string, string>;
  /** What stock photos are spread by (the university the story is about), so a different university gets different photos. */
  varietySeed: string;
}

const MediaConfigContext = createContext<MediaConfigContextValue | null>(null);

export function MediaConfigProvider({ children, varietySeed = '' }: { children: ReactNode; varietySeed?: string }) {
  // A plain mutable map behind a ref, not useState — slot values don't need to trigger a
  // re-render of anything except the one MediaSlot that owns them (each MediaSlot keeps its own
  // local render state and just mirrors it in here for the export button to read).
  const store = useRef<Map<string, MediaSlotValue>>(new Map());

  const get = useCallback((key: string) => store.current.get(key), []);
  const set = useCallback((key: string, value: MediaSlotValue | undefined) => {
    if (value === undefined) store.current.delete(key);
    else store.current.set(key, value);
  }, []);
  const exportConfig = useCallback(() => {
    const out: Record<string, string> = {};
    for (const [key, value] of store.current.entries()) {
      if (value.kind === 'file' || value.kind === 'error' || value.stock) continue;
      out[key] = value.rawUrl;
    }
    return out;
  }, []);

  const value = useMemo(() => ({ get, set, exportConfig, varietySeed }), [get, set, exportConfig, varietySeed]);
  return <MediaConfigContext.Provider value={value}>{children}</MediaConfigContext.Provider>;
}

export function useMediaConfig(): MediaConfigContextValue {
  const ctx = useContext(MediaConfigContext);
  if (!ctx) throw new Error('useMediaConfig must be used within a MediaConfigProvider');
  return ctx;
}

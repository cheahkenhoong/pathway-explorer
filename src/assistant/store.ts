import { useSyncExternalStore } from 'react';
import type { ApiMessage, AssistantError, Block, PendingQuestion, Proposal } from './types';

/**
 * The Pathway Assistant's conversation, kept in one small shared store (module state + useSyncExternalStore, like hooks/useViewMode.ts).
 * It lives outside React because the app remounts its providers when the starting point changes, and the chat must survive that. The
 * conversation is also kept in sessionStorage so a reload does not lose it; the "I have seen the intro" flag lives in localStorage.
 */
export interface AssistantState {
  open: boolean;
  busy: boolean;
  error: AssistantError | null;
  messages: ApiMessage[];
  /** A question from the assistant waiting for the student's answer. */
  pending: PendingQuestion | null;
  /** Tool results gathered in the same turn as the question; they go back with the answer. */
  held: Block[];
  proposals: Record<string, Proposal>;
  introSeen: boolean;
  /** Reopens the "how it works" card on demand. */
  showIntro: boolean;
}

const SESSION_KEY = 'pathway-explorer:assistant:v1';
const INTRO_KEY = 'pathway-explorer:assistantIntroSeen';

function readIntroSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

function readSession(): Pick<AssistantState, 'messages' | 'pending' | 'held' | 'proposals'> {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AssistantState>;
      if (Array.isArray(parsed.messages))
        return { messages: parsed.messages, pending: parsed.pending ?? null, held: parsed.held ?? [], proposals: parsed.proposals ?? {} };
    }
  } catch {
    // Storage unavailable or damaged: start fresh.
  }
  return { messages: [], pending: null, held: [], proposals: {} };
}

let state: AssistantState = { open: false, busy: false, error: null, showIntro: false, introSeen: readIntroSeen(), ...readSession() };
const listeners = new Set<() => void>();

function persist(): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ messages: state.messages, pending: state.pending, held: state.held, proposals: state.proposals }));
  } catch {
    // Not persisted: the chat still works for this visit.
  }
}

export function setAssistantState(patch: Partial<AssistantState>): void {
  state = { ...state, ...patch };
  if ('messages' in patch || 'pending' in patch || 'held' in patch || 'proposals' in patch) persist();
  listeners.forEach((l) => l());
}

export const getAssistantState = (): AssistantState => state;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAssistantState(): AssistantState {
  return useSyncExternalStore(subscribe, getAssistantState, getAssistantState);
}

export const openAssistant = (): void => setAssistantState({ open: true });
export const closeAssistant = (): void => setAssistantState({ open: false });

export function markIntroSeen(): void {
  try {
    localStorage.setItem(INTRO_KEY, '1');
  } catch {
    // Remembered for this visit only.
  }
  setAssistantState({ introSeen: true, showIntro: false });
}

/** Empties the conversation (the intro flag stays). */
export function resetAssistant(): void {
  setAssistantState({ messages: [], pending: null, held: [], proposals: {}, error: null, busy: false });
}

/** Test hook: a clean slate. */
export function __resetAssistantStoreForTests(): void {
  state = { open: false, busy: false, error: null, showIntro: false, introSeen: false, messages: [], pending: null, held: [], proposals: {} };
  listeners.forEach((l) => l());
}

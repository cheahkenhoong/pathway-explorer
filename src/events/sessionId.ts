const SESSION_STORAGE_KEY = 'pathway-explorer:session-id';

/**
 * One id per browser sitting (sessionStorage clears on tab close), distinguishing today's
 * visit from a later return visit — spec §14's `session_id` field.
 */
export function getSessionId(): string {
  if (typeof sessionStorage === 'undefined') return 'server';
  let id = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_STORAGE_KEY, id);
  }
  return id;
}

import type { ApiMessage, PendingQuestion, Proposal } from './types';

export type ChatItem =
  | { kind: 'user'; key: string; text: string }
  | { kind: 'assistant'; key: string; text: string }
  | { kind: 'question'; key: string; question: PendingQuestion; waiting: boolean }
  | { kind: 'proposal'; key: string; proposal: Proposal };

/**
 * What the chat shows, worked out from the raw conversation: the student's own messages and the answers they gave to questions, the
 * assistant's text, its questions (with answer chips while one is waiting) and its proposal cards. Tool calls and their results are
 * plumbing and never shown.
 */
export function toChatItems(messages: ApiMessage[], proposals: Record<string, Proposal>, pending: PendingQuestion | null): ChatItem[] {
  const askIds = new Set<string>();
  for (const m of messages) {
    if (m.role === 'assistant' && Array.isArray(m.content)) for (const b of m.content) if (b.type === 'tool_use' && b.name === 'ask_user') askIds.add(b.id);
  }
  const items: ChatItem[] = [];
  messages.forEach((m, i) => {
    if (typeof m.content === 'string') {
      items.push({ kind: m.role, key: `m${i}`, text: m.content });
      return;
    }
    m.content.forEach((b, j) => {
      const key = `m${i}.${j}`;
      if (m.role === 'assistant') {
        if (b.type === 'text' && b.text.trim()) items.push({ kind: 'assistant', key, text: b.text.trim() });
        if (b.type === 'tool_use' && b.name === 'ask_user') {
          const input = (b.input ?? {}) as { question?: string; options?: string[]; allow_free_text?: boolean };
          const question: PendingQuestion = {
            toolUseId: b.id,
            question: String(input.question ?? ''),
            options: Array.isArray(input.options) ? input.options.map(String) : [],
            allowFreeText: input.allow_free_text !== false,
          };
          items.push({ kind: 'question', key, question, waiting: pending?.toolUseId === b.id });
        }
        if (b.type === 'tool_use' && b.name === 'propose_pathway' && proposals[b.id]) items.push({ kind: 'proposal', key, proposal: proposals[b.id] });
      } else if (b.type === 'tool_result' && askIds.has(b.tool_use_id)) {
        items.push({ kind: 'user', key, text: b.content });
      }
    });
  });
  return items;
}

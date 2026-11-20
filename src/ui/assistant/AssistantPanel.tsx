import { useEffect, useMemo, useRef, useState } from 'react';
import { toChatItems } from '../../assistant/chatItems';
import { retryTurn, resetConversation, sendStudentMessage } from '../../assistant/runTurn';
import type { TurnDeps } from '../../assistant/runTurn';
import { closeAssistant, getAssistantState, markIntroSeen, setAssistantState, useAssistantState } from '../../assistant/store';
import type { AssistantEnv } from '../../assistant/tools';
import type { Proposal } from '../../assistant/types';
import { AssistantIntro } from './AssistantIntro';

export interface ApplyResult {
  ok: boolean;
  message?: string;
}

const NO_RETRY = new Set(['budget_reached', 'not_configured', 'declined', 'bad_request']);
const money = (n: number | null) => (n === null ? '—' : `RM${n.toLocaleString('en-MY')}`);

function ProposalCard({ proposal, onApply }: { proposal: Proposal; onApply: (p: Proposal) => ApplyResult }) {
  const [problem, setProblem] = useState<string | null>(null);
  const added = proposal.status === 'added';
  const add = () => {
    const result = onApply(proposal);
    if (result.ok) {
      setProblem(null);
      setAssistantState({ proposals: { ...getAssistantState().proposals, [proposal.id]: { ...proposal, status: 'added' } } });
    } else setProblem(result.message ?? 'Could not add it.');
  };
  return (
    <div className={`assistant-card${added ? ' assistant-card--added' : ''}`}>
      <div className="assistant-card__title">{proposal.title}</div>
      <p className="assistant-card__why">{proposal.rationale}</p>
      <ol className="assistant-card__stages">
        {proposal.stages.map((s, i) => (
          <li key={i}>
            <span className="assistant-card__stage-name">{s.name}</span>
            <span className="assistant-card__stage-meta">
              {[s.where, s.provider, s.years !== null ? `${s.years} yr` : null, s.tuitionRM !== null ? money(s.tuitionRM) : null].filter(Boolean).join(' · ')}
            </span>
          </li>
        ))}
      </ol>
      <div className="assistant-card__totals">
        <span>
          Tuition about <strong>{money(proposal.totals.netRM ?? proposal.totals.grossRM)}</strong>
          {proposal.totals.netRM !== null && proposal.totals.grossRM !== null && proposal.totals.netRM < proposal.totals.grossRM
            ? ` (${money(proposal.totals.grossRM)} before scholarship)`
            : ''}
        </span>
        {proposal.totals.years !== null && <span>{proposal.totals.years} years</span>}
        {proposal.entry !== 'unknown' && (
          <span className={`assistant-card__entry assistant-card__entry--${proposal.entry}`}>
            {proposal.entry === 'comfortable' ? 'Entry: comfortable' : 'Entry: just meets'}
          </span>
        )}
      </div>
      {proposal.caveats.length > 0 && (
        <ul className="assistant-card__caveats">
          {proposal.caveats.slice(0, 4).map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      {problem && <p className="assistant-card__problem">{problem}</p>}
      {added ? (
        <div className="assistant-card__done">Added to your pathways. You can see it on your canvas.</div>
      ) : (
        <div className="assistant-card__actions">
          <button type="button" className="assistant-card__add" onClick={add}>
            Add to my pathways
          </button>
        </div>
      )}
      <p className="assistant-card__fine">Estimates from this app&apos;s data. Confirm with a Uni Enrol counsellor before you decide.</p>
    </div>
  );
}

/**
 * The Pathway Assistant chat. A right-hand panel on desktop and a bottom sheet on mobile (same markup, see index.css and
 * mobile-journey.css). The student's whole conversation lives in assistant/store.ts; this only draws it and sends what they type.
 */
export function AssistantPanel({ getEnv, onApply }: { getEnv: () => AssistantEnv; onApply: (p: Proposal) => ApplyResult }) {
  const state = useAssistantState();
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const deps = useMemo<TurnDeps>(() => ({ getEnv }), [getEnv]);
  const items = useMemo(() => toChatItems(state.messages, state.proposals, state.pending), [state.messages, state.proposals, state.pending]);
  const showIntro = !state.introSeen || state.showIntro;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [items.length, state.busy, state.error, state.open]);

  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeAssistant();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.open]);

  if (!state.open) return null;

  const send = (value: string) => {
    if (!value.trim() || state.busy) return;
    setText('');
    void sendStudentMessage(value, deps);
  };
  const start = (first?: string) => {
    markIntroSeen();
    if (first) send(first);
  };

  return (
    <section className="assistant" role="dialog" aria-label="Pathway Assistant">
      <header className="assistant__header">
        <div className="assistant__title">
          <span className="assistant__badge" aria-hidden="true">
            ✦
          </span>
          Pathway Assistant
        </div>
        <div className="assistant__tools">
          <button type="button" className="assistant__link" onClick={() => setAssistantState({ showIntro: !state.showIntro })}>
            How it works
          </button>
          {state.messages.length > 0 && (
            <button type="button" className="assistant__link" onClick={resetConversation}>
              Start over
            </button>
          )}
          <button type="button" className="assistant__close" aria-label="Close" onClick={closeAssistant}>
            ✕
          </button>
        </div>
      </header>

      <div className="assistant__body">
        {showIntro ? (
          <AssistantIntro onStart={start} />
        ) : (
          <>
            {items.length === 0 && <p className="assistant__empty">Tell me what you&apos;d like to study and where, and I&apos;ll help you find a route.</p>}
            {items.map((item) => {
              if (item.kind === 'user')
                return (
                  <div key={item.key} className="assistant-msg assistant-msg--user">
                    {item.text}
                  </div>
                );
              if (item.kind === 'assistant')
                return (
                  <div key={item.key} className="assistant-msg assistant-msg--bot">
                    {item.text}
                  </div>
                );
              if (item.kind === 'question')
                return (
                  <div key={item.key} className="assistant-msg assistant-msg--bot">
                    {item.question.question}
                    {item.waiting && item.question.options.length > 0 && (
                      <div className="assistant-chips">
                        {item.question.options.map((option) => (
                          <button key={option} type="button" className="assistant-chip" disabled={state.busy} onClick={() => send(option)}>
                            {option}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              return <ProposalCard key={item.key} proposal={item.proposal} onApply={onApply} />;
            })}
            {state.busy && (
              <div className="assistant-msg assistant-msg--bot assistant-typing" aria-live="polite">
                Thinking<span aria-hidden="true">…</span>
              </div>
            )}
            {state.error && (
              <div className="assistant-error" role="alert">
                <p>{state.error.message}</p>
                {!NO_RETRY.has(state.error.code) && (
                  <button type="button" className="assistant-chip" onClick={() => void retryTurn(deps)}>
                    Try again
                  </button>
                )}
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {!showIntro && (
        <footer className="assistant__footer">
          <textarea
            className="assistant__input"
            rows={1}
            value={text}
            placeholder={state.pending ? (state.pending.allowFreeText ? 'Type your answer…' : 'Tap an answer above') : 'Ask about your study pathway…'}
            disabled={state.busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
          />
          <button type="button" className="assistant__send" disabled={state.busy || !text.trim()} onClick={() => send(text)}>
            Send
          </button>
          <p className="assistant__fine">I can see your starting point, results and pathways. Figures are estimates.</p>
        </footer>
      )}
    </section>
  );
}

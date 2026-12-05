import type { ReactNode } from 'react';

export function Chip({ active, onClick, children, title, disabled = false }: { active: boolean; onClick: () => void; children: ReactNode; title?: string; disabled?: boolean }) {
  return (
    <button type="button" className={`recommend-chip${active ? ' recommend-chip--active' : ''}${disabled ? ' recommend-chip--disabled' : ''}`} aria-pressed={active} onClick={onClick} title={title} disabled={disabled}>
      {children}
    </button>
  );
}

export function ChipGroup({ label, hint, badge, children }: { label: string; hint?: string; badge?: string; children: ReactNode }) {
  return (
    <div className="recommend-field">
      <span className="recommend-field__label">
        {label}
        {badge && (
          <span className="recommend-proto-badge" title={badge}>
            prototype data
          </span>
        )}
      </span>
      {hint && <span className="recommend-field__hint">{hint}</span>}
      <div className="recommend-chips">{children}</div>
    </div>
  );
}

export function SectionCard({ step, title, done, hint, children }: { step: number; title: string; done: boolean; hint?: string; children: ReactNode }) {
  return (
    <section className={`recommend-section${done ? ' recommend-section--done' : ''}`}>
      <header className="recommend-section__header">
        <span className="recommend-section__step" aria-hidden="true">
          {done ? '✓' : step}
        </span>
        <h3 className="recommend-section__title">{title}</h3>
      </header>
      {hint && <p className="recommend-section__hint">{hint}</p>}
      <div className="recommend-section__body">{children}</div>
    </section>
  );
}

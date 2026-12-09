import { useEffect, useRef, useState } from 'react';
import { PathwayLogo } from './PathwayCard';

export interface UniPickerItem {
  id: string;
  name: string;
  /** QS world ranking, when it has one. */
  qs?: number | null;
}

export interface UniPickerGroup {
  label?: string;
  items: UniPickerItem[];
}

interface Props {
  value: string | null;
  groups: UniPickerGroup[];
  placeholder: string;
  disabled?: boolean;
  onChange: (id: string) => void;
}

/** A drop-down of universities that shows each one's logo (a native <select> cannot draw images). */
export function UniPicker({ value, groups, placeholder, disabled, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chosen = groups.flatMap((g) => g.items).find((u) => u.id === value) ?? null;

  // Closes on a click anywhere else, or Escape.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  // Opening brings the list into view, with the chosen university in sight.
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    list?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    list?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open]);

  return (
    <div className="uni-picker" ref={rootRef}>
      <button type="button" className="formula__select uni-picker__button" aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => setOpen((o) => !o)}>
        {chosen ? (
          <>
            <PathwayLogo name={chosen.name} size="sm" />
            <span className="uni-picker__name">{chosen.name}</span>
          </>
        ) : (
          <span className="uni-picker__placeholder">{placeholder}</span>
        )}
        <span className="uni-picker__caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div className="uni-picker__list" role="listbox" ref={listRef}>
          {groups.map((g, i) => (
            <div key={g.label ?? i} role="group" aria-label={g.label}>
              {g.label && <div className="uni-picker__group">{g.label}</div>}
              {g.items.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  role="option"
                  aria-selected={u.id === value}
                  className="uni-picker__option"
                  onClick={() => {
                    setOpen(false);
                    onChange(u.id);
                  }}
                >
                  <PathwayLogo name={u.name} size="sm" />
                  <span className="uni-picker__name">{u.name}</span>
                  {u.qs ? <span className="uni-picker__qs">QS #{u.qs}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

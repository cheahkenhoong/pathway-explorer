// =============================================================================
// RealTalkToggle — the honest appendix at the foot of every screen. Collapsed
// by default, deliberately styled in contrast to the aspirational body copy
// above it (see index.css's .student-life-real-talk rules) — it should read
// as a plain list, not more marketing.
// =============================================================================
import { useState } from 'react';

export function RealTalkToggle({ lines }: { lines: string[] }) {
  const [open, setOpen] = useState(false);
  if (lines.length === 0) return null;
  return (
    <div className="student-life-real-talk">
      <button type="button" className="student-life-real-talk__toggle" onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide the honest version' : 'Read the honest version'}
      </button>
      {open && (
        <ul className="student-life-real-talk__list">
          {lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

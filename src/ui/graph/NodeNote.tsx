import { useState } from 'react';

interface NodeNoteProps {
  note: string;
  onChange: (note: string) => void;
}

/**
 * A subtle per-card note trigger, rendered as a sibling below NodeCard (see GraphCanvas.tsx's
 * PathwayBranch) rather than inside it or the detail panel — deliberately out-of-the-way until a
 * student needs it. Turns green (var(--eligible), the app's existing success color) once a note
 * exists, so a counsellor scanning the tree can spot cards with something to check.
 */
export function NodeNote({ note, onChange }: NodeNoteProps) {
  const [open, setOpen] = useState(false);
  const hasNote = note.trim().length > 0;

  return (
    <div className="node-note">
      <button
        type="button"
        className={`node-note__toggle${hasNote ? ' node-note__toggle--has-note' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        {hasNote ? '✓ Note added' : '+ Add note'}
      </button>
      {open && (
        <textarea
          className="node-note__field"
          value={note}
          autoFocus
          placeholder="Type a note or question about this programme…"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

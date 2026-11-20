/**
 * Opens a small, self-contained mock "full page" in a new tab — used by ProgrammeInfoButton.tsx's
 * "View full course page" / "View full university profile" links, which point at pages this
 * prototype doesn't actually have. Independent copy of counsellorContact.ts's own
 * escapeHtml/blob-URL-new-tab pattern (see this codebase's "independent literal copies over
 * coupling" convention) — same mechanism, different content shape (a titled page of sections
 * rather than an email draft).
 */

/** Exported for callers building their own `bodyHtml` (see MockPageSection) — anything dynamic
 * (a real field/institution name, an invented module name, ...) needs escaping before it's
 * concatenated into raw HTML, since this module only escapes title/subtitle/eyebrow/heading
 * itself, not caller-supplied section bodies. */
export function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export interface MockPageSection {
  heading: string;
  /** Pre-built HTML for this section's body — callers control their own markup (lists, tables,
   * paragraphs) rather than this module trying to model every possible content shape. */
  bodyHtml: string;
}

/** `eyebrow` is a small label above the title (e.g. "Course Profile" / "University Profile"). */
function mockPageHtml({ eyebrow, title, subtitle, sections }: { eyebrow: string; title: string; subtitle: string; sections: MockPageSection[] }): string {
  const sectionsHtml = sections
    .map(
      (s) => `
    <section class="section">
      <h2>${escapeHtml(s.heading)}</h2>
      ${s.bodyHtml}
    </section>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  :root {
    --bg: #f7f6f9; --surface: #fff; --border: #e2e0e7; --text: #3f3d45; --text-muted: #75727d;
    --accent: #6d3bff; --accent-bg: rgba(109, 59, 255, 0.08); --success: #2f8f5b; --success-bg: rgba(47, 143, 91, 0.12);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #131218; --surface: #1c1b23; --border: #322f3b; --text: #d4d2d9; --text-muted: #9591a0;
      --accent: #b09bff; --accent-bg: rgba(176, 155, 255, 0.12); --success: #4cae7d; --success-bg: rgba(76, 174, 125, 0.14);
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--text); padding: 40px 20px 60px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .page { width: 100%; max-width: 640px; margin: 0 auto; }
  .badge {
    display: inline-block; font-size: 10.5px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase;
    color: var(--success); background: var(--success-bg); padding: 3px 10px; border-radius: 999px; margin-bottom: 14px;
  }
  .hero { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 24px 26px; margin-bottom: 18px; }
  .eyebrow { font-size: 11.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent); margin: 0 0 6px; }
  h1 { font-size: 24px; margin: 0 0 6px; color: var(--text); }
  .subtitle { font-size: 14px; color: var(--text-muted); margin: 0; }
  .section { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px 22px; margin-bottom: 14px; }
  .section h2 { font-size: 14px; margin: 0 0 12px; color: var(--text); }
  .section p { font-size: 13.5px; line-height: 1.7; margin: 0 0 8px; color: var(--text); }
  .section ul { margin: 0; padding-left: 18px; font-size: 13.5px; line-height: 1.8; color: var(--text); }
  .fact-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 20px; }
  .fact-grid dt { font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--text-muted); margin: 0; }
  .fact-grid dd { font-size: 14px; font-weight: 600; margin: 2px 0 0; color: var(--text); }
  .note { font-size: 11.5px; color: var(--text-muted); text-align: center; margin-top: 18px; }
</style>
</head>
<body>
  <div class="page">
    <div class="hero">
      <span class="badge">Mock preview — prototype only</span>
      <p class="eyebrow">${escapeHtml(eyebrow)}</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="subtitle">${escapeHtml(subtitle)}</p>
    </div>
    ${sectionsHtml}
    <p class="note">This page doesn't exist on a live site yet — every figure here is a placeholder for demo purposes.</p>
  </div>
</body>
</html>`;
}

/** Opens the mock page in a new tab via a blob: URL — no server route or app UI involved. */
export function openMockPagePreview(params: { eyebrow: string; title: string; subtitle: string; sections: MockPageSection[] }): void {
  const blobUrl = URL.createObjectURL(new Blob([mockPageHtml(params)], { type: 'text/html' }));
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
}

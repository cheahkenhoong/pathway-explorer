/**
 * Placeholder contact details for Uni Enrol's counsellor team, used to build the WhatsApp deep
 * link and mailto: link behind every "Ask Counsellor" action in the app. These are NOT real —
 * replace both before this app is used outside a prototype/demo context.
 */

/** wa.me format: digits only, country code first, no leading '+', no spaces/dashes. */
export const COUNSELLOR_WHATSAPP_NUMBER = '60123456789';

export const COUNSELLOR_EMAIL = 'counsellor@uni-enrol.my';

export function whatsappLink(message: string, number: string = COUNSELLOR_WHATSAPP_NUMBER): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function mailtoLink(subject: string, body: string, to: string = COUNSELLOR_EMAIL): string {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** A small, self-contained HTML page mocking what the mailto: draft would look like in a real
 * email client. Standalone markup (own inline <style>, no dependency on index.css) since it's
 * opened as its own document via a blob: URL, not rendered inside the app's own React tree —
 * matches this app's --accent purple so it still reads as part of the same product. */
function mockEmailHtml({ subject, body, to }: { subject: string; body: string; to: string }): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(subject)}</title>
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
    margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: var(--bg); color: var(--text); padding: 32px 16px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .card {
    width: 100%; max-width: 520px; background: var(--surface); border: 1px solid var(--border);
    border-radius: 14px; box-shadow: 0 20px 50px -18px rgba(0, 0, 0, 0.35); overflow: hidden;
  }
  .bar { display: flex; align-items: center; gap: 8px; padding: 12px 18px; border-bottom: 1px solid var(--border); }
  .bar .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--border); }
  .bar-title { font-size: 12px; font-weight: 600; color: var(--text-muted); }
  .badge {
    margin-left: auto; font-size: 10px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase;
    color: var(--success); background: var(--success-bg); padding: 3px 8px; border-radius: 999px;
  }
  .meta { padding: 4px 20px; }
  .row { display: flex; gap: 14px; padding: 11px 0; border-bottom: 1px solid var(--border); font-size: 14px; }
  .row:last-child { border-bottom: none; }
  .row .label { width: 56px; flex-shrink: 0; font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
  .row .addr { color: var(--accent); font-family: ui-monospace, monospace; font-size: 13px; }
  .body { padding: 20px; font-size: 14.5px; line-height: 1.7; }
  .footer {
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
    padding: 14px 20px; border-top: 1px solid var(--border); background: var(--accent-bg);
  }
  .note { font-size: 11.5px; color: var(--text-muted); }
  .send { font-size: 13px; font-weight: 600; color: #fff; background: var(--accent); border: none; border-radius: 8px; padding: 8px 16px; }
</style>
</head>
<body>
  <div class="card">
    <div class="bar">
      <span class="dot"></span><span class="dot"></span><span class="dot"></span>
      <span class="bar-title">New Message</span>
      <span class="badge">Mock preview</span>
    </div>
    <div class="meta">
      <div class="row"><span class="label">To</span><span class="addr">${escapeHtml(to)}</span></div>
      <div class="row"><span class="label">Subject</span><span>${escapeHtml(subject)}</span></div>
    </div>
    <p class="body">${escapeHtml(body)}</p>
    <div class="footer">
      <span class="note">Prototype mock — no email is actually sent.</span>
      <button class="send" type="button" disabled>Send</button>
    </div>
  </div>
</body>
</html>`;
}

/**
 * A blob: URL for a mock of the email a real mailto: link would draft — used as an <a target="_
 * blank"> href in place of mailtoLink for actions where the point is for the *reviewer* to see
 * the drafted message inside this prototype's own browser, rather than hand off to whatever mail
 * app (or none) is installed. Deliberately an <a> href rather than an imperative window.open()
 * call: a plain anchor click is native browser navigation, not a popup, so it's never blocked the
 * way a script-triggered window.open() can be. Caller owns the URL's lifetime — revoke it with
 * URL.revokeObjectURL once no longer needed (see AskCounsellorMenu.tsx's own useEffect cleanup).
 */
export function mockEmailPreviewUrl(subject: string, body: string, to: string = COUNSELLOR_EMAIL): string {
  return URL.createObjectURL(new Blob([mockEmailHtml({ subject, body, to })], { type: 'text/html' }));
}

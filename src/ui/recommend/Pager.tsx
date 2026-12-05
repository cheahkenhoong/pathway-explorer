import { pageWindow } from '../../engines/fieldRoutesView';
import type { Page } from '../../engines/fieldRoutesView';

/** "Showing 1–5 of 48" with Previous / page numbers / Next, for a list that is read a page at a time. */
export function Pager({ page, onPage, noun = 'pathways' }: { page: Page<unknown>; onPage: (n: number) => void; noun?: string }) {
  return (
    <nav className="field-pager" aria-label="Pages">
      <span className="field-pager__count">
        Showing {page.from}–{page.to} of {page.total} {noun}
      </span>
      {page.pages > 1 && (
        <span className="field-pager__controls">
          <button type="button" className="field-pager__step" disabled={page.page <= 1} onClick={() => onPage(page.page - 1)} aria-label="Previous page">
            ‹
          </button>
          {pageWindow(page.page, page.pages).map((n, i) =>
            n === '…' ? (
              <span key={`gap-${i}`} className="field-pager__gap" aria-hidden="true">
                …
              </span>
            ) : (
              <button key={n} type="button" className={`field-pager__num${n === page.page ? ' field-pager__num--on' : ''}`} aria-current={n === page.page ? 'page' : undefined} onClick={() => onPage(n)}>
                {n}
              </button>
            ),
          )}
          <button type="button" className="field-pager__step" disabled={page.page >= page.pages} onClick={() => onPage(page.page + 1)} aria-label="Next page">
            ›
          </button>
        </span>
      )}
    </nav>
  );
}

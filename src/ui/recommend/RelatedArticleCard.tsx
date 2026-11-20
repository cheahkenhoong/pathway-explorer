import type { RelatedArticle } from '../../data/relatedArticles';

/** A thumbnail on the left, the article title and a short blurb beside it: a cross-link to related content
 * elsewhere on the Uni Enrol site. Renders as a plain preview until the article has a URL. */
export function RelatedArticleCard({ article }: { article: RelatedArticle }) {
  const body = (
    <>
      <span className="recommend-article__image" aria-hidden="true">
        {article.imageUrl ? <img src={article.imageUrl} alt="" /> : <span className="recommend-article__placeholder">📰</span>}
      </span>
      <span className="recommend-article__text">
        <span className="recommend-article__kicker">Related article</span>
        <span className="recommend-article__title">{article.title}</span>
        <span className="recommend-article__blurb">{article.blurb}</span>
        {!article.href && <span className="recommend-article__soon">Link coming soon</span>}
      </span>
    </>
  );

  return article.href ? (
    <a className="recommend-article" href={article.href} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  ) : (
    <div className="recommend-article recommend-article--static">{body}</div>
  );
}

import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="message-page">
      <title>Bulu · Page not found</title>
      <p className="message-page__code" aria-hidden="true">
        404
      </p>
      <h1 className="page-title">Page not found</h1>
      <p className="message-page__lead">This page isn't in our library. The plans are right this way.</p>
      <Link className="button" to="/">
        See plans
      </Link>
    </section>
  );
}

import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="confirmation">
      <title>Bulu · Page not found</title>
      <p className="confirmation__code" aria-hidden="true">
        404
      </p>
      <h1 className="page-title">Page not found</h1>
      <p className="confirmation__lead">This page isn't in our library. The plans are right this way.</p>
      <div className="confirmation__actions">
        <Link className="button" to="/">
          See plans
        </Link>
      </div>
    </section>
  );
}

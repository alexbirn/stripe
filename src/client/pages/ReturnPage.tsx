import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { SessionSummary } from '../../shared/plans';
import { ApiResponseError, createPortalSession, fetchSessionSummary } from '../api';
import { formatDate, formatMoney } from '../pricing';

type View = { state: 'loading' } | { state: 'notFound' } | { state: 'unavailable' } | { state: 'summary'; summary: SessionSummary };

// Where Embedded Checkout returns to. What it shows comes from Stripe on every load, never from the redirect (D-27): only
// a complete, paid session is a success. A StrictMode double request is harmless, as the lookup is read-only.
export function ReturnPage() {
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  // Keyed so a new session id starts from loading instead of showing the previous session's result.
  return <SessionView key={sessionId ?? ''} sessionId={sessionId} />;
}

function SessionView({ sessionId }: { sessionId: string | null }) {
  const [view, setView] = useState<View>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const region = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    fetchSessionSummary(sessionId).then(
      (summary) => active && setView({ state: 'summary', summary }),
      (error) => {
        // A malformed (400) or unknown (404) id won't get better on retry; anything else might (AC-6, AC-7).
        const notFound = error instanceof ApiResponseError && (error.status === 400 || error.status === 404);
        if (active) setView({ state: notFound ? 'notFound' : 'unavailable' });
      },
    );
    return () => {
      active = false;
    };
  }, [sessionId, attempt]);

  function retry() {
    region.current?.focus();
    setView({ state: 'loading' });
    setAttempt((n) => n + 1);
  }

  // No id: nothing to look up, so no request (AC-6).
  const current: View = sessionId ? view : { state: 'notFound' };

  return (
    <div ref={region} tabIndex={-1} aria-busy={current.state === 'loading'}>
      {current.state === 'loading' && <Loading />}
      {current.state === 'notFound' && (
        <Message title="Checkout not found" heading="We couldn't find that checkout" lead="The link may be incomplete.">
          <SeePlans />
        </Message>
      )}
      {current.state === 'unavailable' && (
        <Message
          title="Couldn't confirm"
          heading="We couldn't confirm your subscription right now"
          lead="If you completed payment, it's safe with Stripe. Try again in a moment."
        >
          <button type="button" className="button" onClick={retry}>
            Try again
          </button>
        </Message>
      )}
      {current.state === 'summary' && sessionId && <Summary sessionId={sessionId} summary={current.summary} onCheckAgain={retry} />}
    </div>
  );
}

interface SummaryProps {
  sessionId: string;
  summary: SessionSummary;
  onCheckAgain: () => void;
}

function Summary({ sessionId, summary, onCheckAgain }: SummaryProps) {
  switch (summary.state) {
    case 'complete':
      // Ended after a cancellation in the portal (D-31): the payment did go through, but there's nothing left to manage.
      if (summary.subscription === 'ended') {
        return (
          <Message title="Subscription ended" heading="Your subscription has ended" lead="Pick a plan to subscribe again.">
            <SeePlans />
          </Message>
        );
      }
      return <Subscribed sessionId={sessionId} summary={summary} />;
    case 'processing':
      return (
        <Message
          title="Payment processing"
          heading="Your payment is processing"
          lead={`We'll confirm your ${summary.planName ? `${summary.planName} ` : ''}subscription as soon as your bank does.`}
        >
          <button type="button" className="button" onClick={onCheckAgain}>
            Check again
          </button>
          <Link className="text-link" to="/">
            Back to Bulu
          </Link>
        </Message>
      );
    case 'open':
      return (
        <Message title="Payment not completed" heading="Your payment wasn't completed" lead="You haven't been charged.">
          {/* A new session for the same choice: simpler than resuming this one, and it can't double-charge. */}
          <Link className="button" to={`/checkout?plan=${summary.planId}&interval=${summary.interval}`}>
            Return to checkout
          </Link>
        </Message>
      );
    case 'expired':
      return (
        <Message title="Checkout expired" heading="This checkout has expired" lead="Nothing was charged. Pick a plan to start again.">
          <SeePlans />
        </Message>
      );
  }
}

// The plan, price and dates are the subscription as it is now, so a change in the portal shows on return (D-31).
function Subscribed({ sessionId, summary }: { sessionId: string; summary: Extract<SessionSummary, { state: 'complete' }> }) {
  const { planName, interval, amount, email, nextBillingDate, receiptUrl, cancelDate } = summary;
  const portal = usePortal(sessionId);
  // A plan canceled in the portal still runs to the period end, so say when it stops rather than welcome (D-31).
  const canceling = summary.subscription === 'canceling' && cancelDate;
  const lead = canceling
    ? `Your ${planName ? `${planName} ` : ''}plan stays active until ${formatDate(cancelDate)}.`
    : planName && `Welcome to ${planName}.`;
  return (
    <section className="confirmation" aria-labelledby="confirmation-title">
      <title>Bulu · You're subscribed</title>
      <span className="confirmation__check" aria-hidden="true" />
      <h1 id="confirmation-title" className="page-title">
        You're subscribed
      </h1>
      {lead && <p className="confirmation__lead">{lead}</p>}
      <dl className="confirmation__details">
        {planName && (
          <div>
            <dt>Plan</dt>
            <dd>{planName}</dd>
          </div>
        )}
        <div>
          <dt>Billing</dt>
          <dd>
            {formatMoney(amount)}
            {interval && ` billed ${interval === 'annual' ? 'yearly' : 'monthly'}`}
          </dd>
        </div>
        {email && (
          <div>
            <dt>Email</dt>
            <dd>{email}</dd>
          </div>
        )}
        {nextBillingDate && (
          <div>
            <dt>Next payment</dt>
            <dd>{formatDate(nextBillingDate)}</dd>
          </div>
        )}
        {cancelDate && summary.subscription === 'canceling' && (
          <div>
            <dt>Cancels on</dt>
            <dd>{formatDate(cancelDate)}</dd>
          </div>
        )}
      </dl>
      <div className="confirmation__actions">
        <button type="button" className="button" onClick={portal.open} disabled={portal.busy} aria-busy={portal.busy}>
          {portal.busy ? 'Opening…' : 'Manage subscription'}
        </button>
        <BackToBulu />
        {receiptUrl && (
          <a className="text-link" href={receiptUrl} target="_blank" rel="noopener">
            View receipt<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      {portal.failed && (
        <p role="alert" className="confirmation__error">
          We couldn't open subscription management. Try again.
        </p>
      )}
    </section>
  );
}

/** Opens Stripe's Customer Portal for this checkout (D-11): busy while the server asks Stripe, an inline error on failure (AC-8). */
function usePortal(sessionId: string) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Coming back from the portal with the browser's back button can restore this page from the back/forward cache,
  // still busy: reset it so the button works again.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) setBusy(false);
    }
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      window.location.assign(await createPortalSession(sessionId));
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  return { busy, failed, open };
}

/** The success card's outline while Stripe is asked, so nothing jumps and no other state flashes first (AC-8). */
function Loading() {
  return (
    <>
      <title>Bulu · Confirming your subscription</title>
      <h1 className="visually-hidden">Confirming your subscription</h1>
      <p className="visually-hidden" role="status">
        Confirming your subscription…
      </p>
      <div className="confirmation" aria-hidden="true">
        <span className="skeleton confirmation__check confirmation__check--skeleton" />
        <span className="skeleton skeleton--heading" />
        <span className="skeleton skeleton--line skeleton--short" />
        <div className="confirmation__details">
          <span className="skeleton skeleton--line" />
          <span className="skeleton skeleton--line" />
          <span className="skeleton skeleton--line" />
          <span className="skeleton skeleton--line" />
        </div>
        <span className="skeleton skeleton--button confirmation__button-skeleton" />
      </div>
    </>
  );
}

interface MessageProps {
  title: string;
  heading: string;
  lead: string;
  children: ReactNode;
}

/** The success card without the check mark, so every outcome looks equally deliberate. */
function Message({ title, heading, lead, children }: MessageProps) {
  const headingId = useId();
  return (
    <section className="confirmation" aria-labelledby={headingId}>
      <title>{`Bulu · ${title}`}</title>
      <h1 id={headingId} className="page-title">
        {heading}
      </h1>
      <p className="confirmation__lead">{lead}</p>
      <div className="confirmation__actions">{children}</div>
    </section>
  );
}

function BackToBulu() {
  return (
    <Link className="text-link" to="/">
      Back to Bulu
    </Link>
  );
}

function SeePlans() {
  return (
    <Link className="button" to="/">
      See plans
    </Link>
  );
}

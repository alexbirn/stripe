import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router';
import { CheckoutPage } from './pages/CheckoutPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlansPage } from './pages/PlansPage';

export function App() {
  const { pathname } = useLocation();

  // A new page starts at the top (the interval switch only changes the query, so it doesn't scroll).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container">
          <Link to="/" className="wordmark">
            Bulu
          </Link>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="container site-main">
        <Routes>
          <Route path="/" element={<PlansPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <div className="container">
          <p>Bulu is a fictional service built to demo Stripe Billing. Test mode: no real charges.</p>
        </div>
      </footer>
    </>
  );
}

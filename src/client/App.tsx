import { useEffect, useState } from 'react';

// Placeholder shell: proves the client → /api → Express wiring. Replaced by the plan picker,
// checkout and success pages once the roadmap's stories are implemented.
export function App() {
  const [api, setApi] = useState('checking…');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((body: { status: string }) => setApi(body.status))
      .catch(() => setApi('unreachable'));
  }, []);

  return (
    <main>
      <h1>Bulu</h1>
      <p>API: {api}</p>
    </main>
  );
}

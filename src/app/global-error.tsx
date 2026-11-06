'use client';

// Last resort when the root layout itself fails: it replaces <html>, so no
// global CSS is loaded and styles are inline.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'system-ui, sans-serif', background: '#fff', color: '#1f2937' }}>
        <main style={{ textAlign: 'center', padding: 16 }}>
          <h1 style={{ fontSize: 28 }}>Something went wrong</h1>
          <p style={{ color: '#4b5563' }}>An unexpected error occurred.</p>
          <button type="button" onClick={reset} style={{ marginTop: 12, padding: '10px 20px', border: 0, borderRadius: 8, background: '#2563eb', color: '#fff', fontSize: 16, cursor: 'pointer' }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="page"><div className="page-inner">
      <h1>Something went wrong</h1><p className="mt-3">Your saved chats are not affected.</p>
      <button type="button" className="btn mt-5" onClick={reset}>Try again</button>
    </div></main>
  );
}

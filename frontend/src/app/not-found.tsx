import type { Metadata } from 'next';
import Link from 'next/link';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Page Not Found',
  description: 'The page you are looking for could not be found on Senti.',
  robots: NOINDEX_ROBOTS,
};

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-24 text-center bg-[var(--bg)] text-[var(--text)]">
      <p className="text-sm font-semibold uppercase tracking-widest text-[var(--accent)]">404</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
        Page not found
      </h1>
      <p className="mt-4 max-w-md text-base text-[var(--muted)]">
        The page you requested does not exist or may have been moved.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/"
          className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Back to Home
        </Link>
        <Link
          href="/pricing"
          className="rounded-lg border border-[var(--border)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
        >
          View Pricing
        </Link>
      </div>
    </main>
  );
}

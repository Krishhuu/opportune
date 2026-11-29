import { Link } from 'react-router-dom';
import { Compass, Home, ArrowLeft } from 'lucide-react';
import { BrandMark } from '../components/navigation/BrandMark';
import { ThemeSwitcher } from '../components/navigation/ThemeSwitcher';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-op-bg text-op-text">
      <header className="border-b border-op-border bg-op-surface/60">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandMark to="/" />
          <ThemeSwitcher compact />
        </div>
      </header>

      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <span className="rounded-full border border-op-primary/35 bg-op-primary/14 px-3 py-1 text-xs font-semibold text-op-primary">
          404 · Page Not Found
        </span>
        <h1 className="mt-4 text-3xl font-bold text-op-text sm:text-4xl">
          This route does not exist yet
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-op-muted">
          The page you tried to open could not be found. Return to your dashboard
          or explore the demo opportunity catalogue.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/dashboard"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg hover:opacity-90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Go to Dashboard</span>
          </Link>
          <Link
            to="/discover"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-op-border bg-op-surface px-5 text-sm font-semibold text-op-text hover:bg-op-elevated"
          >
            <Compass className="h-4 w-4 text-op-secondary" aria-hidden="true" />
            <span>Explore Opportunities</span>
          </Link>
          <Link
            to="/"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-op-border bg-op-surface px-5 text-sm font-medium text-op-muted hover:text-op-text"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Landing Page</span>
          </Link>
        </div>
      </main>
    </div>
  );
}

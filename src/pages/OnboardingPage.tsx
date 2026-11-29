import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandMark } from '../components/navigation/BrandMark';
import { ThemeSwitcher } from '../components/navigation/ThemeSwitcher';
import { ProfileStepForm } from '../components/forms/ProfileStepForm';
import { useOpportune } from '../app/OpportuneContext';
import type { StudentProfile } from '../types/student';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { profile, updateProfile, showToast } = useOpportune();

  const handleComplete = (nextProfile: StudentProfile) => {
    updateProfile(nextProfile);
    navigate('/dashboard');
  };

  const handleSkipDemo = () => {
    showToast('Using pre-filled non-sensitive demo profile.');
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-op-bg text-op-text">
      <header className="border-b border-op-border bg-op-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandMark to="/" />
          <div className="flex items-center gap-3">
            <ThemeSwitcher compact />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-op-muted hover:text-op-text sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8">
          <span className="text-xs font-semibold uppercase tracking-wider text-op-primary">
            Student Onboarding
          </span>
          <h1 className="mt-2 text-2xl font-bold text-op-text sm:text-3xl">
            Set up your reusable student profile
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-op-muted">
            Answer three quick steps so Opportune can surface relevant
            opportunities and explain eligibility rules clearly. Optional fields
            can always be skipped.
          </p>
        </div>

        <ProfileStepForm
          initialProfile={profile}
          onComplete={handleComplete}
          onSkipDemo={handleSkipDemo}
        />
      </main>
    </div>
  );
}

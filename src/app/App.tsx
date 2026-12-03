import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ThemeProvider } from './ThemeContext';
import { AuthProvider } from './AuthContext';
import { OpportuneProvider } from './OpportuneContext';
import { LandingPage } from '../pages/LandingPage';
import { AuthPage } from '../pages/AuthPage';
import { AuthCallbackPage } from '../pages/AuthCallbackPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { DashboardPage } from '../pages/DashboardPage';
import { DiscoverPage } from '../pages/DiscoverPage';
import { OpportunityDetailPage } from '../pages/OpportunityDetailPage';
import { ReadinessPage } from '../pages/ReadinessPage';
import { PersonalLearningPage } from '../pages/PersonalLearningPage';
import { TrackerPage } from '../pages/TrackerPage';
import { ProfilePage } from '../pages/ProfilePage';
import { AppearancePage } from '../pages/AppearancePage';
import { AssistantPage } from '../pages/AssistantPage';
import { AdminPage } from '../pages/AdminPage';
import { NotFoundPage } from '../pages/NotFoundPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <OpportuneProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/signup" element={<AuthPage initialMode="signup" />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/opportunity/:id" element={<OpportunityDetailPage />} />
            <Route path="/readiness" element={<ReadinessPage />} />
            <Route path="/learning" element={<PersonalLearningPage />} />
            <Route path="/tracker" element={<TrackerPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/appearance" element={<AppearancePage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </OpportuneProvider>
    </AuthProvider>
  </ThemeProvider>
  );
}

export default App;

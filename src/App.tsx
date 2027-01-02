import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { OfflineBanner } from './components/OfflineBanner';
import { AuthProvider } from './context/AuthContext';
import { BrandingProvider } from './context/BrandingContext';
import { CallProvider } from './context/CallContext';
import { NotificationProvider } from './context/NotificationContext';
import { SiteContentProvider } from './context/SiteContentContext';
import { testConnection } from './lib/firebase';
import { AboutPage } from './pages/AboutPage';
import { ActionsPage } from './pages/ActionsPage';
import { CandidaturesPage } from './pages/CandidaturesPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { TeamPage } from './pages/TeamPage';
import { PublicRoute } from './types';

function MainApp() {
  const [route, setRoute] = useState<PublicRoute>('accueil');

  useEffect(() => {
    testConnection();
  }, []);

  const handleNavigate = (next: PublicRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <NotificationProvider onNavigate={handleNavigate}>
      <CallProvider>
        <div className="min-h-screen flex flex-col bg-white text-[#141414]">
          <Navbar route={route} onNavigate={handleNavigate} />
          <OfflineBanner />

          <main className="flex-1">
            {route === 'accueil' && <HomePage onNavigate={handleNavigate} />}
            {route === 'apropos' && <AboutPage />}
            {route === 'actions' && <ActionsPage />}
            {route === 'candidatures' && <CandidaturesPage />}
            {route === 'contact' && <ContactPage />}
            {route === 'equipe' && <TeamPage />}
          </main>

          <Footer onNavigate={handleNavigate} />
        </div>
      </CallProvider>
    </NotificationProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrandingProvider>
          <SiteContentProvider>
            <MainApp />
          </SiteContentProvider>
        </BrandingProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

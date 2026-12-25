import React, { useState, useEffect, useCallback, useRef } from 'react';
import CinematicIntro from './components/CinematicIntro';
import Sidebar from './components/layout/Sidebar';
import DemoStoryTour from './components/DemoStoryTour';
import NarrativeChainNav from './components/NarrativeChainNav';
import CitizenLiteracyModal from './components/CitizenLiteracyModal';
import ArchitectureModal from './components/ArchitectureModal';
import AuthModal from './components/auth/AuthModal';
import RagAssistant from './components/assistant/RagAssistant';
import LanguageSelectorModal from './components/common/LanguageSelectorModal';
import { useAuth } from './context/AuthContext';
import { useLanguage } from './i18n/LanguageContext';

// 10 Primary Section Pages + Admin Console
import HomePage from './pages/Home/HomePage';
import IndicatorsPage from './pages/Indicators/IndicatorsPage';
import FinancialMarketsPage from './pages/FinancialMarkets/FinancialMarketsPage';
import ForecastsPage from './pages/Forecasts/ForecastsPage';
import RelationshipsPage from './pages/Relationships/RelationshipsPage';
import EvidenceRoomPage from './pages/EvidenceRoom/EvidenceRoomPage';
import ScenariosPage from './pages/Scenarios/ScenariosPage';
import RegionalAnalysisPage from './pages/RegionalAnalysis/RegionalAnalysisPage';
import ExplainableAIPage from './pages/ExplainableAI/ExplainableAIPage';
import LearnPage from './pages/Learn/LearnPage';
import AboutPage from './pages/About/AboutPage';
import AdminDashboardPage from './pages/Admin/AdminDashboardPage';

const PROTECTED_TABS = new Set(['admin']);

const TAB_ALIASES = {
  pulse: 'home',
  macro_pulse: 'indicators',
  market_pulse: 'markets',
  explorer: 'relationships',
  xray: 'relationships',
  forecast: 'forecasts',
  forecasting: 'forecasts',
  policy: 'scenarios',
  scenario: 'scenarios',
  insights: 'explainable-ai',
  evidence: 'evidence',
  claim: 'evidence',
  claims: 'evidence',
  transparency: 'evidence',
  inequality: 'regional',
  atlas: 'regional',
  adaptive: 'explainable-ai',
  storylines: 'learn',
  'research-desk': 'about',
};

const VALID_TABS = new Set([
  'home',
  'indicators',
  'markets',
  'forecasts',
  'relationships',
  'evidence',
  'scenarios',
  'regional',
  'explainable-ai',
  'learn',
  'about',
  'admin',
]);

function resolveTabFromHash() {
  if (typeof window === 'undefined') return 'home';
  const raw = (window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
  if (!raw || raw === 'intro') return 'home';
  const normalized = TAB_ALIASES[raw] || raw;
  if (!VALID_TABS.has(normalized) || normalized === 'admin') return 'home';
  return normalized;
}

export default function App() {
  const {
    isAuthenticated,
    isAdmin,
    loading: authLoading,
    logoutCounter,
    refreshSession,
    closeAuthModal,
  } = useAuth();
  const {
    hasSelectedLanguage,
    manualModalOpen,
    closeLanguageSelector,
    t,
  } = useLanguage();

  // Intro state: strictly in-memory startup lifecycle state
  // On every browser page load or refresh (F5 / Ctrl+R / reload button), this starts as true.
  // During internal SPA navigation, this remains false.
  const [showIntro, setShowIntro] = useState(true);

  // Navigation state (preserves deep-linked/refreshed hash route after CinematicIntro completes)
  const [currentTab, setCurrentTab] = useState(() => resolveTabFromHash());
  const [prevTab, setPrevTab] = useState(null);
  const [selectedState, setSelectedState] = useState('');
  const [selectedIndicator, setSelectedIndicator] = useState(null);
  const [timeHorizon, setTimeHorizon] = useState('5Y');

  // Refs to enforce session-aware browser history / Back-Forward protection
  const authEpochRef = useRef(0);
  const wasAuthenticatedRef = useRef(false);
  const lastLogoutCounterRef = useRef(0);
  const isAuthenticatedRef = useRef(isAuthenticated);
  const isAdminRef = useRef(isAdmin);
  const currentTabRef = useRef(currentTab);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
    isAdminRef.current = isAdmin;
  }, [isAuthenticated, isAdmin]);

  useEffect(() => {
    currentTabRef.current = currentTab;
  }, [currentTab]);

  // UI state
  const [evidenceMode, setEvidenceMode] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  // Theme state: Bright ('light') vs Dark ('dark') with localStorage persistence
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('economic_pulse_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('economic_pulse_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Modals & Guided Tour state
  const [demoTourActive, setDemoTourActive] = useState(false);
  const [demoStep, setDemoStep] = useState(1);
  const [literacyModalOpen, setLiteracyModalOpen] = useState(false);
  const [archModalOpen, setArchModalOpen] = useState(false);

  const pushDashboardHistoryState = useCallback((tab, { replace = false } = {}) => {
    if (typeof window === 'undefined') return;
    const state = {
      epIntro: false,
      tab,
      authRequired: isAuthenticatedRef.current,
      epGuest: !isAuthenticatedRef.current,
      authEpoch: authEpochRef.current,
    };
    const nextHash = `#${tab}`;
    const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
    if (replace) {
      window.history.replaceState(state, '', nextUrl);
    } else {
      window.history.pushState(state, '', nextUrl);
    }
  }, []);

  const redirectToIntro = useCallback(({ replaceHistory = true } = {}) => {
    setDemoTourActive(false);
    setLiteracyModalOpen(false);
    setArchModalOpen(false);
    closeAuthModal();
    setPrevTab(null);
    setCurrentTab('home');
    setShowIntro(true);
    if (typeof window !== 'undefined') {
      const introState = {
        epIntro: true,
        tab: 'home',
        authEpoch: authEpochRef.current,
        signedOut: true,
      };
      const introUrl = `${window.location.pathname}${window.location.search}#intro`;
      if (replaceHistory) {
        window.history.replaceState(introState, '', introUrl);
      } else {
        window.history.pushState(introState, '', introUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [closeAuthModal]);

  // Handle explicit Sign Out -> revoke authEpoch, clear protected state, and redirect to Intro
  useEffect(() => {
    if (logoutCounter > lastLogoutCounterRef.current) {
      lastLogoutCounterRef.current = logoutCounter;
      authEpochRef.current += 1;
      wasAuthenticatedRef.current = false;
      redirectToIntro({ replaceHistory: true });
    }
  }, [logoutCounter, redirectToIntro]);

  // Track login / unexpected session expiration transitions
  useEffect(() => {
    if (isAuthenticated) {
      if (!wasAuthenticatedRef.current) {
        authEpochRef.current += 1;
      }
      wasAuthenticatedRef.current = true;
    } else if (!authLoading && wasAuthenticatedRef.current) {
      // Session disappeared (e.g., expired or signed out from another tab)
      authEpochRef.current += 1;
      wasAuthenticatedRef.current = false;
      redirectToIntro({ replaceHistory: true });
    }
  }, [isAuthenticated, authLoading, redirectToIntro]);

  // Guard protected tabs against unauthorized render or URL state
  useEffect(() => {
    if (authLoading) return;
    if (PROTECTED_TABS.has(currentTab) && (!isAuthenticated || !isAdmin)) {
      if (!isAuthenticated) {
        redirectToIntro({ replaceHistory: true });
      } else {
        setCurrentTab('home');
        pushDashboardHistoryState('home', { replace: true });
      }
    }
  }, [authLoading, currentTab, isAuthenticated, isAdmin, redirectToIntro, pushDashboardHistoryState]);

  // Prevent browser Back/Forward/bfcache navigation from reopening protected or pre-logout views
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = (event) => {
      const state = event.state || {};
      const hashTab = (window.location.hash || '').replace(/^#/, '');
      const targetTab = state.tab || (hashTab && hashTab !== 'intro' ? hashTab : 'home');
      const wantsIntro = Boolean(state.epIntro) || hashTab === 'intro' || (!state.tab && !hashTab);

      if (wantsIntro) {
        setCurrentTab('home');
        setShowIntro(true);
        return;
      }

      const staleAuthEntry = Boolean(state.authRequired) && (
        !isAuthenticatedRef.current || state.authEpoch !== authEpochRef.current
      );
      const unauthorizedProtected = PROTECTED_TABS.has(targetTab) && (
        !isAuthenticatedRef.current || !isAdminRef.current
      );

      if (staleAuthEntry || unauthorizedProtected) {
        redirectToIntro({ replaceHistory: true });
        return;
      }

      setShowIntro(false);
      setCurrentTab(targetTab);
    };

    const handlePageShow = (event) => {
      if (event.persisted) {
        refreshSession().then((sessionData) => {
          const stillAuth = Boolean(sessionData && sessionData.authenticated && sessionData.user);
          const stillAdmin = Boolean(sessionData?.user?.roles?.includes('admin'));
          if (!stillAuth && (wasAuthenticatedRef.current || PROTECTED_TABS.has(currentTabRef.current))) {
            authEpochRef.current += 1;
            wasAuthenticatedRef.current = false;
            redirectToIntro({ replaceHistory: true });
          } else if (PROTECTED_TABS.has(currentTabRef.current) && !stillAdmin) {
            setCurrentTab('home');
          }
        });
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [redirectToIntro, refreshSession]);

  // Handle tab navigation with backward compatibility mapping
  const handleTabChange = useCallback((tab) => {
    setPrevTab(currentTab);
    const targetTab = TAB_ALIASES[tab] || tab;
    if (PROTECTED_TABS.has(targetTab) && (!isAuthenticated || !isAdmin)) {
      if (!isAuthenticated) {
        redirectToIntro({ replaceHistory: true });
        return;
      }
      setCurrentTab('home');
      pushDashboardHistoryState('home');
      return;
    }
    setCurrentTab(targetTab);
    pushDashboardHistoryState(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentTab, isAuthenticated, isAdmin, pushDashboardHistoryState, redirectToIntro]);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
    pushDashboardHistoryState(currentTabRef.current || 'home');
  }, [pushDashboardHistoryState]);

  const startDemoTour = () => {
    setDemoTourActive(true);
    setDemoStep(1);
    setCurrentTab('home');
  };

  const renderActiveView = () => {
    const commonProps = {
      setCurrentTab: handleTabChange,
      evidenceMode,
      selectedState,
      setSelectedState,
      selectedIndicator,
      setSelectedIndicator,
    };

    switch (currentTab) {
      case 'home':
        return <HomePage {...commonProps} />;
      case 'indicators':
        return <IndicatorsPage {...commonProps} />;
      case 'markets':
        return <FinancialMarketsPage {...commonProps} />;
      case 'forecasts':
        return <ForecastsPage {...commonProps} />;
      case 'relationships':
        return <RelationshipsPage {...commonProps} />;
      case 'evidence':
        return <EvidenceRoomPage {...commonProps} />;
      case 'scenarios':
        return <ScenariosPage {...commonProps} />;
      case 'regional':
        return <RegionalAnalysisPage {...commonProps} />;
      case 'explainable-ai':
        return <ExplainableAIPage {...commonProps} />;
      case 'learn':
        return <LearnPage {...commonProps} />;
      case 'about':
        return <AboutPage {...commonProps} />;
      case 'admin':
        return <AdminDashboardPage {...commonProps} />;
      default:
        return <HomePage {...commonProps} />;
    }
  };

  return (
    <>
      {/* Cinematic Intro (Seen on first launch) */}
      {showIntro && (
        <CinematicIntro
          onComplete={handleIntroComplete}
          theme={theme}
          toggleTheme={toggleTheme}
        />
      )}

      {/* Main App Container */}
      <div
        className="min-h-screen flex flex-col"
        style={{ backgroundColor: 'var(--warm-white)' }}
      >
        {/* Top Header & Left Navigation Rail */}
        <Sidebar
          currentTab={currentTab}
          setCurrentTab={handleTabChange}
          evidenceMode={evidenceMode}
          setEvidenceMode={setEvidenceMode}
          onStartDemoTour={startDemoTour}
          demoTourActive={demoTourActive}
          expanded={sidebarExpanded}
          setExpanded={setSidebarExpanded}
          theme={theme}
          toggleTheme={toggleTheme}
        />

        {/* Guided Tour Banner (when active) */}
        {demoTourActive && (
          <div className={`fixed top-[58px] left-0 right-0 z-40 transition-all duration-300 ${sidebarExpanded ? 'md:left-[260px]' : 'md:left-[72px]'}`}>
            <DemoStoryTour
              currentStep={demoStep}
              setCurrentStep={setDemoStep}
              setCurrentTab={handleTabChange}
              onClose={() => setDemoTourActive(false)}
            />
          </div>
        )}

        {/* Main Content Area — Offset for Sidebar Rail & Header */}
        <main
          className={`flex-1 pt-[58px] pb-10 md:pb-0 transition-all duration-300 ${
            sidebarExpanded ? 'md:pl-[260px]' : 'md:pl-[72px]'
          }`}
          style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}
          id="main-content"
          aria-label="Main content"
        >
          {/* Global Evidence Mode Status Banner */}
          {evidenceMode && (
            <div
              className="mx-4 sm:mx-6 mt-4 mb-0 px-4 py-2.5 rounded-xl text-xs font-mono flex items-center justify-between bg-pale-olive border border-soft-olive text-deep-olive shadow-2xs"
              role="status"
            >
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded-md bg-olive-700 text-white font-bold text-[10px] tracking-wide">
                  {t('nav.evidenceModeActive')}
                </span>
                <span className="text-charcoal hidden sm:inline">
                  {t('nav.evidenceModeDesc')}
                </span>
              </div>
              <button
                onClick={() => setEvidenceMode(false)}
                className="text-muted-grey hover:text-deep-olive text-xs font-medium ml-4 px-2 py-1 rounded hover:bg-light-olive transition"
              >
                ✕ {t('nav.exitMode')}
              </button>
            </div>
          )}

          {/* Page Container with Entrance Animation */}
          <div
            key={currentTab}
            className="page-enter max-w-7xl mx-auto px-4 sm:px-6 py-6"
            role="region"
            aria-label={`${currentTab} section`}
          >
            {renderActiveView()}
          </div>
        </main>

        {/* The Economic Evidence Chain Navigation Footer */}
        <div className={`transition-all duration-300 ${sidebarExpanded ? 'md:pl-[260px]' : 'md:pl-[72px]'}`}>
          <NarrativeChainNav currentTab={currentTab} setCurrentTab={handleTabChange} />
        </div>

        {/* Global Informational Modals */}
        <CitizenLiteracyModal
          isOpen={literacyModalOpen}
          onClose={() => setLiteracyModalOpen(false)}
        />
        <ArchitectureModal
          isOpen={archModalOpen}
          onClose={() => setArchModalOpen(false)}
        />
        <AuthModal />
        <LanguageSelectorModal
          isOpen={
            (!showIntro && isAuthenticated && !authLoading && !hasSelectedLanguage) ||
            manualModalOpen
          }
          allowDismiss={hasSelectedLanguage}
          onClose={closeLanguageSelector}
        />
      </div>

      {/* RAG AI Assistant (Only inside main app for signed-in Registered Users & Admins) */}
      {!showIntro && isAuthenticated && (
        <RagAssistant onNavigateTab={handleTabChange} />
      )}
    </>
  );
}

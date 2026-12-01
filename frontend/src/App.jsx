import React, { useState, useEffect, useCallback } from 'react';
import CinematicIntro from './components/CinematicIntro';
import Sidebar from './components/layout/Sidebar';
import DemoStoryTour from './components/DemoStoryTour';
import NarrativeChainNav from './components/NarrativeChainNav';
import CitizenLiteracyModal from './components/CitizenLiteracyModal';
import ArchitectureModal from './components/ArchitectureModal';
import AuthModal from './components/auth/AuthModal';
import { useAuth } from './context/AuthContext';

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

export default function App() {
  // Intro state: strictly in-memory startup lifecycle state
  // On every browser page load or refresh (F5 / Ctrl+R / reload button), this starts as true.
  // During internal SPA navigation, this remains false.
  const [showIntro, setShowIntro] = useState(true);

  // Navigation state (Default to 'home')
  const [currentTab, setCurrentTab] = useState('home');
  const [prevTab, setPrevTab] = useState(null);
  const [selectedState, setSelectedState] = useState('');
  const [timeHorizon, setTimeHorizon] = useState('5Y');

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

  // Handle tab navigation with backward compatibility mapping
  const handleTabChange = useCallback((tab) => {
    setPrevTab(currentTab);
    const normalizedMap = {
      'pulse': 'home',
      'macro_pulse': 'indicators',
      'market_pulse': 'markets',
      'explorer': 'relationships',
      'xray': 'relationships',
      'forecast': 'forecasts',
      'forecasting': 'forecasts',
      'policy': 'scenarios',
      'scenario': 'scenarios',
      'insights': 'explainable-ai',
      'evidence': 'evidence',
      'claim': 'evidence',
      'claims': 'evidence',
      'transparency': 'evidence',
      'inequality': 'regional',
      'atlas': 'regional',
      'adaptive': 'explainable-ai',
      'storylines': 'learn',
      'research-desk': 'about'
    };
    const targetTab = normalizedMap[tab] || tab;
    setCurrentTab(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentTab]);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleReplayIntro = useCallback(() => {
    setShowIntro(true);
  }, []);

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
      setSelectedState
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
          onReplayIntro={handleReplayIntro}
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
                  EVIDENCE MODE ACTIVE
                </span>
                <span className="text-charcoal hidden sm:inline">
                  Primary sources, statistical confidence scores, base year vintages, and model assumptions are exposed.
                </span>
              </div>
              <button
                onClick={() => setEvidenceMode(false)}
                className="text-muted-grey hover:text-deep-olive text-xs font-medium ml-4 px-2 py-1 rounded hover:bg-light-olive transition"
              >
                ✕ Exit Mode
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
      </div>
    </>
  );
}

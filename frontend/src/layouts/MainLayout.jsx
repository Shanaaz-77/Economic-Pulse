import React from 'react';
import Sidebar from '../components/layout/Sidebar';
import NarrativeChainNav from '../components/NarrativeChainNav';

export default function MainLayout({
  children,
  currentTab,
  setCurrentTab,
  evidenceMode,
  setEvidenceMode,
  onStartDemoTour,
  demoTourActive
}) {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--warm-white)' }}
    >
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        evidenceMode={evidenceMode}
        setEvidenceMode={setEvidenceMode}
        onStartDemoTour={onStartDemoTour}
        demoTourActive={demoTourActive}
      />

      <main
        className="flex-1 pt-[58px] md:pl-[72px] pb-16 md:pb-0 transition-all duration-300"
        style={{ minHeight: '100vh', backgroundColor: '#FAFAF7' }}
        id="main-content"
        aria-label="Main content"
      >
        <div
          key={currentTab}
          className="page-enter max-w-7xl mx-auto px-4 sm:px-6 py-6"
          role="region"
        >
          {children}
        </div>
      </main>

      <div className="md:pl-[72px]">
        <NarrativeChainNav currentTab={currentTab} setCurrentTab={setCurrentTab} />
      </div>
    </div>
  );
}

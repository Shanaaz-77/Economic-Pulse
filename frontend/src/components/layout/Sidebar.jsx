import React, { useState, useEffect } from 'react';
import {
  Home, Activity, Landmark, GitBranch, Share2, Sliders,
  MapPin, Cpu, BookOpen, Info, ShieldCheck, Shield,
  ChevronRight, Search, Command, X, PlayCircle, Menu, ArrowRight,
  Sun, Moon, LogOut, User
} from 'lucide-react';
import AccountMenu from '../auth/AccountMenu';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';

export const PRIMARY_SECTIONS = [
  { id: 'home', label: 'Executive Pulse', icon: Home, shortcut: 'H', desc: 'Landing dashboard & executive overview' },
  { id: 'indicators', label: 'Economic Indicators', icon: Activity, shortcut: '1', desc: 'Two-indicator comparison & level explorer' },
  { id: 'markets', label: 'Financial Markets', icon: Landmark, shortcut: '2', desc: 'Equities, yields, currencies & commodities' },
  { id: 'relationships', label: 'Economic X-Ray', icon: Share2, shortcut: '3', desc: 'Causal transmission channels & elasticities' },
  { id: 'evidence', label: 'Evidence Room', icon: ShieldCheck, shortcut: '4', desc: 'Empirical claim verification & data pipeline' },
  { id: 'forecasts', label: 'Forecasting Observatory', icon: GitBranch, shortcut: '5', desc: 'ML/DL nowcasts & uncertainty bands' },
  { id: 'scenarios', label: 'Scenario Laboratory', icon: Sliders, shortcut: '6', desc: '"What-if?" policy stress testing lab' },
  { id: 'regional', label: 'Regional Economic Atlas', icon: MapPin, shortcut: '7', desc: '38 States/UTs, districts & economic hotspots' },
  { id: 'explainable-ai', label: 'Explainable AI', icon: Cpu, shortcut: '8', desc: 'SHAP & LIME model attributions' },
  { id: 'learn', label: 'Economic Storylines', icon: BookOpen, shortcut: '9', desc: 'Economic literacy & historic case studies' },
  { id: 'about', label: 'Research Desk', icon: Info, shortcut: '0', desc: 'Mission, transparency charter & methodology' }
];

const COMMAND_ITEMS = [
  { label: 'Executive Pulse — Landing Dashboard & Headline Metrics', tab: 'home', category: 'Executive', keywords: ['home', 'dashboard', 'overview', 'main', 'pulse'] },
  { label: 'Economic Indicators — Two-Indicator Comparison & Regional Level Explorer', tab: 'indicators', category: 'Macro Output', keywords: ['indicators', 'gdp', 'inflation', 'cpi', 'wpi', 'iip', 'debt', 'deficit', 'forex'] },
  { label: 'Financial Markets — Equities, Sovereign Yields, FX & Commodities', tab: 'markets', category: 'Markets', keywords: ['markets', 'nifty', 'sensex', 'bonds', 'yield', 'usdinr', 'gold', 'crude'] },
  { label: 'Economic X-Ray — Causal Transmission Mechanisms & SVAR', tab: 'relationships', category: 'Transmission', keywords: ['relationships', 'explorer', 'transmission', 'causality', 'correlation', 'xray'] },
  { label: 'Evidence Room — Empirical Fact-Checks & Data Pipeline Audit', tab: 'evidence', category: 'Evidence', keywords: ['evidence', 'claims', 'fact check', 'transparency', 'pipeline', 'audit'] },
  { label: 'Forecasting Observatory — ML/DL Predictions & Fan Charts', tab: 'forecasts', category: 'Forecasting', keywords: ['forecast', 'predict', 'nowcast', 'uncertainty', 'fan chart', 'xgboost', 'lstm', 'observatory'] },
  { label: 'Scenario Laboratory — "What-If" Counterfactual Policy Simulator', tab: 'scenarios', category: 'Simulation', keywords: ['scenarios', 'simulator', 'what if', 'policy', 'stress test', 'sliders', 'laboratory'] },
  { label: 'Regional Economic Atlas — 38 States/UTs, Districts & Hotspots', tab: 'regional', category: 'Geographic', keywords: ['regional', 'state', 'india', 'map', 'heatmap', 'district', 'atlas', 'maharashtra', 'karnataka'] },
  { label: 'Explainable AI — SHAP Waterfall & LIME Surrogates', tab: 'explainable-ai', category: 'Interpretability', keywords: ['ai', 'explainable', 'xai', 'shap', 'lime', 'feature importance', 'waterfall'] },
  { label: 'Economic Storylines — Literacy Curriculum & Historic Cases', tab: 'learn', category: 'Literacy', keywords: ['learn', 'literacy', 'concepts', 'storylines', 'repo rate', 'cpi wpi', 'case studies', 'quiz'] },
  { label: 'Research Desk — Institutional Charter & Data Provenance', tab: 'about', category: 'Governance', keywords: ['about', 'mission', 'methodology', 'data sources', 'team', 'transparency', 'research desk'] },
  // Common Concepts
  { label: 'Concept: What is the Policy Repo Rate?', tab: 'learn', category: 'Concepts', keywords: ['repo rate', 'interest rate', 'rbi', 'monetary'] },
  { label: 'Concept: CPI vs. WPI Inflation', tab: 'learn', category: 'Concepts', keywords: ['cpi', 'wpi', 'inflation difference'] },
  { label: 'Concept: Real GDP vs. Nominal GDP', tab: 'learn', category: 'Concepts', keywords: ['real gdp', 'nominal', 'price illusion'] }
];

export function CommandPalette({ onClose, onNavigate, isAdmin = false }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const inputRef = React.useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const localizedCommandItems = [
    { label: `${t('nav.home')} — ${t('nav.homeDesc')}`, tab: 'home', category: t('nav.home'), keywords: ['home', 'dashboard', 'overview', 'main', 'pulse'] },
    { label: `${t('nav.indicators')} — ${t('nav.indicatorsDesc')}`, tab: 'indicators', category: t('nav.indicators'), keywords: ['indicators', 'gdp', 'inflation', 'cpi', 'wpi', 'iip', 'debt', 'deficit', 'forex'] },
    { label: `${t('nav.markets')} — ${t('nav.marketsDesc')}`, tab: 'markets', category: t('nav.markets'), keywords: ['markets', 'nifty', 'sensex', 'bonds', 'yield', 'usdinr', 'gold', 'crude'] },
    { label: `${t('nav.relationships')} — ${t('nav.relationshipsDesc')}`, tab: 'relationships', category: t('nav.relationships'), keywords: ['relationships', 'explorer', 'transmission', 'causality', 'correlation', 'xray'] },
    { label: `${t('nav.evidence')} — ${t('nav.evidenceDesc')}`, tab: 'evidence', category: t('nav.evidence'), keywords: ['evidence', 'claims', 'fact check', 'transparency', 'pipeline', 'audit'] },
    { label: `${t('nav.forecasts')} — ${t('nav.forecastsDesc')}`, tab: 'forecasts', category: t('nav.forecasts'), keywords: ['forecast', 'predict', 'nowcast', 'uncertainty', 'fan chart', 'xgboost', 'lstm', 'observatory'] },
    { label: `${t('nav.scenarios')} — ${t('nav.scenariosDesc')}`, tab: 'scenarios', category: t('nav.scenarios'), keywords: ['scenarios', 'simulator', 'what if', 'policy', 'stress test', 'sliders', 'laboratory'] },
    { label: `${t('nav.regional')} — ${t('nav.regionalDesc')}`, tab: 'regional', category: t('nav.regional'), keywords: ['regional', 'state', 'india', 'map', 'heatmap', 'district', 'atlas', 'maharashtra', 'karnataka'] },
    { label: `${t('nav.explainableAi')} — ${t('nav.explainableAiDesc')}`, tab: 'explainable-ai', category: t('nav.explainableAi'), keywords: ['ai', 'explainable', 'xai', 'shap', 'lime', 'feature importance', 'waterfall'] },
    { label: `${t('nav.learn')} — ${t('nav.learnDesc')}`, tab: 'learn', category: t('nav.learn'), keywords: ['learn', 'literacy', 'concepts', 'storylines', 'repo rate', 'cpi wpi', 'case studies', 'quiz'] },
    { label: `${t('nav.about')} — ${t('nav.aboutDesc')}`, tab: 'about', category: t('nav.about'), keywords: ['about', 'mission', 'methodology', 'data sources', 'team', 'transparency', 'research desk'] },
    ...COMMAND_ITEMS.slice(11),
  ];

  const availableItems = isAdmin
    ? [
        ...localizedCommandItems,
        {
          label: `${t('nav.admin')} — ${t('nav.adminDesc')}`,
          tab: 'admin',
          category: t('nav.admin'),
          keywords: ['admin', 'users', 'roles', 'audit', 'security', 'status'],
        },
      ]
    : localizedCommandItems;

  const filtered = query.length > 0
    ? availableItems.filter(item =>
        item.label.toLowerCase().includes(query.toLowerCase()) ||
        item.keywords.some(k => k.includes(query.toLowerCase()))
      )
    : availableItems.slice(0, 8);

  return (
    <div className="command-palette-backdrop flex items-start justify-center pt-[15vh]" onClick={onClose}>
      <div className="command-palette w-full" onClick={e => e.stopPropagation()}>
        <div className="flex items-center px-4 py-3.5 border-b border-soft-olive bg-warm-white">
          <Search className="w-4 h-4 text-muted-grey shrink-0 mr-3" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('nav.searchPlaceholder')}
            className="flex-1 text-xs sm:text-sm text-charcoal placeholder-muted-grey outline-none bg-transparent font-sans"
            aria-label="Command palette search"
          />
          <kbd className="text-[10px] font-mono text-muted-grey border border-soft-olive px-2 py-0.5 rounded bg-white">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto custom-scrollbar py-2 bg-white">
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-muted-grey text-xs">{t('nav.noSearchMatches')}</div>
          )}
          {filtered.map((item, idx) => (
            <button
              key={idx}
              onClick={() => { onNavigate(item.tab); onClose(); }}
              className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-light-olive transition text-left group"
            >
              <div>
                <div className="text-xs sm:text-sm text-charcoal font-medium group-hover:text-deep-olive">{item.label}</div>
                <div className="text-[10px] text-muted-grey font-mono mt-0.5">{item.category}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-grey/60 group-hover:text-olive-700 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>

        <div className="border-t border-soft-olive px-4 py-2.5 flex items-center justify-between text-[11px] text-muted-grey font-mono bg-pale-olive">
          <span>{t('nav.paletteHint')}</span>
          <span>{t('nav.pressCtrlK')}</span>
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({
  currentTab,
  setCurrentTab,
  evidenceMode,
  setEvidenceMode,
  onStartDemoTour,
  demoTourActive,
  expanded: parentExpanded,
  setExpanded: parentSetExpanded,
  theme = 'light',
  toggleTheme
}) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const expanded = parentExpanded !== undefined ? parentExpanded : internalExpanded;
  const setExpanded = parentSetExpanded !== undefined ? parentSetExpanded : setInternalExpanded;

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const { isAuthenticated, isAdmin, user, openAuthModal, logout } = useAuth();
  const { t } = useLanguage();

  const sectionKeyMap = {
    home: 'nav.home',
    indicators: 'nav.indicators',
    markets: 'nav.markets',
    relationships: 'nav.relationships',
    evidence: 'nav.evidence',
    forecasts: 'nav.forecasts',
    scenarios: 'nav.scenarios',
    regional: 'nav.regional',
    'explainable-ai': 'nav.explainableAi',
    learn: 'nav.learn',
    about: 'nav.about',
  };

  const localizedPrimary = PRIMARY_SECTIONS.map((s) => ({
    ...s,
    label: t(sectionKeyMap[s.id] || 'nav.home'),
  }));

  const navigationSections = isAdmin
    ? [
        ...localizedPrimary,
        {
          id: 'admin',
          label: t('nav.admin'),
          icon: Shield,
          shortcut: 'A',
          desc: t('nav.adminDesc'),
        },
      ]
    : localizedPrimary;

  // Keyboard shortcut: Ctrl+K and 1-0 for tabs
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setCommandOpen(prev => !prev);
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <>
      {commandOpen && (
        <CommandPalette
          onClose={() => setCommandOpen(false)}
          onNavigate={setCurrentTab}
          isAdmin={isAdmin}
        />
      )}

      {/* ── TOP HEADER BAR (Frosted Glass) ── */}
      <header className="fixed top-0 left-0 right-0 z-40 glass-header border-b border-soft-olive dark:border-[#2E3A27] transition-colors duration-200">
        <div className="h-[2px] olive-accent-bar" />

        <div className="flex items-center justify-between px-3 sm:px-6 h-[58px]" style={{ minHeight: '58px' }}>
          {/* Logo & Platform Tagline */}
          <div className="flex items-center space-x-2.5 sm:space-x-3.5 min-w-0">
            <button
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileDrawerOpen(prev => !prev);
                } else {
                  setExpanded(prev => !prev);
                }
              }}
              className="p-1.5 rounded-lg text-charcoal hover:bg-light-olive hover:text-deep-olive dark:hover:bg-[#263220] transition active:scale-95 shrink-0"
              aria-label="Toggle navigation rail"
            >
              <Menu className="w-5 h-5 text-deep-olive" />
            </button>

            <div className="flex items-center space-x-2.5 cursor-pointer min-w-0" onClick={() => setCurrentTab('home')}>
              {/* Refined economic pulse logo mark */}
              <div className="w-8 h-8 rounded-lg bg-sidebar-olive flex items-center justify-center shrink-0 shadow-xs">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-white">
                  <path
                    d="M3 13H7L10 6L14 18L17 11H21"
                    stroke="#E1E5D8"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="min-w-0">
                <div className="flex items-center space-x-2">
                  <span
                    className="text-base font-bold tracking-wider uppercase leading-none font-serif text-deep-olive truncate"
                    style={{ letterSpacing: '0.06em' }}
                  >
                    ECONOMIC PULSE
                  </span>
                  <span className="hidden md:inline-block px-2 py-0.5 text-[10px] font-mono uppercase font-bold rounded bg-pale-olive text-olive-800 dark:text-[#BAC4AB] border border-soft-olive dark:border-[#2E3A27]">
                    {t('nav.intelligenceLayer')}
                  </span>
                </div>
                <div className="text-[11px] text-muted-grey mt-0.5 hidden xl:block italic font-serif truncate max-w-md">
                  {t('nav.tagline')}
                </div>
              </div>
            </div>
          </div>

          {/* Header Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Search Pill */}
            <button
              onClick={() => setCommandOpen(true)}
              className="hidden md:flex items-center space-x-2 bg-white dark:bg-[#192015] border border-soft-olive dark:border-[#2E3A27] hover:border-olive-400 dark:hover:border-olive-500 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs text-muted-grey hover:text-charcoal transition shadow-2xs"
            >
              <Search className="w-3.5 h-3.5 text-olive-700 dark:text-[#8EA764]" />
              <span className="hidden lg:inline">{t('nav.searchIndicatorsEllipsis')}</span>
              <span className="lg:hidden">{t('nav.searchShort')}</span>
              <kbd className="ml-1 text-[10px] font-mono text-muted-grey border border-soft-olive dark:border-[#2E3A27] bg-warm-white dark:bg-[#222B1D] px-1.5 py-0.5 rounded">
                Ctrl K
              </kbd>
            </button>

            {/* Evidence Mode Switcher */}
            <div className="evidence-toggle hidden md:flex">
              <button
                onClick={() => setEvidenceMode(false)}
                className={!evidenceMode ? 'active' : ''}
              >
                {t('nav.standard')}
              </button>
              <button
                onClick={() => setEvidenceMode(true)}
                className={evidenceMode ? 'active' : ''}
              >
                {t('nav.evidenceShort')}
              </button>
            </div>

            {/* Benchmark Live Pulse */}
            <div className="hidden xl:flex items-center space-x-2 px-3 py-1 rounded-full border border-soft-olive dark:border-[#2E3A27] bg-white dark:bg-[#192015] text-[11px] font-mono text-charcoal shadow-2xs">
              <span className="live-pulse" />
              <span>{t('nav.benchmarkSept2026')}</span>
            </div>

            {/* Guided Tour Trigger */}
            {onStartDemoTour && (
              <button
                onClick={onStartDemoTour}
                className={`hidden sm:flex items-center space-x-1.5 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-lg transition shadow-xs ${
                  demoTourActive
                    ? 'bg-olive-600 text-white ring-2 ring-olive-400/30'
                    : 'bg-sidebar-olive text-white hover:bg-olive-800'
                }`}
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('nav.tour')}</span>
              </button>
            )}

            {/* Bright / Dark Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="flex items-center justify-center w-8 h-8 rounded-lg border border-soft-olive dark:border-[#2E3A27] bg-white dark:bg-[#192015] text-charcoal dark:text-[#EBF0E6] hover:bg-pale-olive dark:hover:bg-[#222B1D] transition shadow-2xs active:scale-95"
              title={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
              aria-label={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400 transition-transform rotate-0 hover:rotate-45" />
              ) : (
                <Moon className="w-4 h-4 text-olive-800 transition-transform hover:-rotate-12" />
              )}
            </button>

            {/* User Account & Auth Control */}
            <AccountMenu onNavigateAdmin={() => setCurrentTab('admin')} />
          </div>
        </div>
      </header>

      {/* ── LEFT SIDEBAR RAIL (Desktop) ── */}
      <aside
        className={`sidebar-nav ${expanded ? 'expanded' : ''} fixed top-[58px] left-0 bottom-0 z-30 flex-col bg-sidebar-olive border-r border-[#343D27] hidden md:flex transition-all duration-300 shadow-md`}
        aria-label="Main platform navigation"
      >
        {expanded && (
          <div className="px-4 py-3 border-b border-[#4A5739] bg-[#38432B]/70">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#BAC4AB] font-semibold">
              {t('nav.primaryModules')}
            </div>
            <div className="text-xs text-[#E1E5D8]/80 font-serif italic mt-0.5 line-clamp-1">
              {t('nav.evidenceBasedPlatform')}
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto custom-scrollbar-dark py-3 px-2 space-y-1">
          {navigationSections.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setCurrentTab(tab.id)}
                title={!expanded ? tab.label : undefined}
                className={`w-full flex items-center rounded-xl px-2.5 py-2.5 transition-all text-left relative group ${
                  isActive
                    ? 'bg-[#51603F] text-white shadow-xs font-semibold'
                    : 'text-[#BAC4AB] hover:text-white hover:bg-[#485538]'
                }`}
              >
                {isActive && (
                  <div className="absolute left-0 top-2 bottom-2 w-1 bg-[#CBD3BD] rounded-r-full" />
                )}

                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition ${
                    isActive ? 'bg-[#3F4A30] text-[#E1E5D8]' : 'group-hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                {expanded && (
                  <div className="ml-3 flex-1 min-w-0 flex items-center justify-between">
                    <span className="text-xs tracking-tight truncate leading-tight">
                      {tab.label}
                    </span>
                    <span className="text-[10px] font-mono text-[#BAC4AB]/70 ml-2 px-1 rounded bg-[#353F28]/60">
                      {tab.shortcut}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Quick Nav */}
        <div className="border-t border-[#4A5739] py-3 px-2 space-y-1 bg-[#37422A]/50">
          <button
            onClick={() => setCommandOpen(true)}
            title={t('nav.quickJump')}
            className="w-full flex items-center px-2.5 py-2 rounded-xl text-[#BAC4AB] hover:text-white hover:bg-[#485538] transition"
          >
            <div className="w-8 h-8 flex items-center justify-center shrink-0">
              <Command className="w-4 h-4" />
            </div>
            {expanded && (
              <div className="ml-3 flex items-center justify-between flex-1">
                <span className="text-xs font-medium">{t('nav.quickNav')}</span>
                <kbd className="text-[9px] font-mono text-[#BAC4AB] border border-[#546340] px-1.5 py-0.5 rounded bg-[#353F28]">
                  Ctrl K
                </kbd>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* ── MOBILE DRAWER OVERLAY ── */}
      {mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-[280px] bg-sidebar-olive text-white h-full flex flex-col p-4 shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#4A5739]">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded bg-olive-700 flex items-center justify-center">
                  <Activity className="w-4 h-4 text-white" />
                </div>
                <span className="font-serif font-bold text-sm">ECONOMIC PULSE</span>
              </div>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto space-y-1">
              {navigationSections.map(tab => {
                const Icon = tab.icon;
                const isActive = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => { setCurrentTab(tab.id); setMobileDrawerOpen(false); }}
                    className={`w-full flex items-center px-3 py-2.5 rounded-xl text-xs transition ${
                      isActive ? 'bg-[#51603F] text-white font-bold' : 'text-[#BAC4AB] hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-3" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Mobile Actions: Account, Tour & Theme Switcher */}
            <div className="space-y-2 pt-2 border-t border-[#4A5739]">
              {isAuthenticated && user && (
                <div className="space-y-1.5 pb-2 border-b border-[#4A5739]">
                  <div className="px-2 text-[11px] text-[#E1E5D8] font-semibold truncate">
                    {user.full_name} ({isAdmin ? t('auth.roleAdmin') : t('auth.roleRegistered')})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => { openAuthModal('account'); setMobileDrawerOpen(false); }}
                      className="flex items-center justify-center space-x-1.5 py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#E1E5D8] text-xs font-semibold border border-[#4A5739]"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>{t('nav.account')}</span>
                    </button>
                    <button
                      onClick={async () => {
                        setMobileDrawerOpen(false);
                        await logout();
                      }}
                      className="flex items-center justify-center space-x-1.5 py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#E1E5D8] text-xs font-semibold border border-[#4A5739]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t('auth.signOut')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Theme Toggle Button */}
              <button
                onClick={toggleTheme}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#E1E5D8] text-xs font-semibold border border-[#4A5739] transition"
              >
                <div className="flex items-center space-x-2.5">
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#CBD3BD]" />
                  )}
                  <span>{theme === 'dark' ? t('nav.brightTheme') : t('nav.darkTheme')}</span>
                </div>
                <span className="text-[10px] font-mono text-[#BAC4AB] uppercase font-bold">
                  {theme === 'dark' ? t('nav.darkActive') : t('nav.brightActive')}
                </span>
              </button>

              {onStartDemoTour && (
                <button
                  onClick={() => { onStartDemoTour(); setMobileDrawerOpen(false); }}
                  className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-olive-700 hover:bg-olive-600 text-white text-xs font-semibold transition shadow-xs"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span>{t('nav.startGuidedTour')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

import React from 'react';
import { ArrowRight, Compass, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const NARRATIVE_STEPS = [
  { id: 'home', labelKey: 'nav.home', descKey: 'nav.homeDesc' },
  { id: 'indicators', labelKey: 'nav.indicators', descKey: 'nav.indicatorsDesc' },
  { id: 'markets', labelKey: 'nav.markets', descKey: 'nav.marketsDesc' },
  { id: 'forecasts', labelKey: 'nav.forecasts', descKey: 'nav.forecastsDesc' },
  { id: 'relationships', labelKey: 'nav.relationships', descKey: 'nav.relationshipsDesc' },
  { id: 'scenarios', labelKey: 'nav.scenarios', descKey: 'nav.scenariosDesc' },
  { id: 'regional', labelKey: 'nav.regional', descKey: 'nav.regionalDesc' },
  { id: 'explainable-ai', labelKey: 'nav.explainableAi', descKey: 'nav.explainableAiDesc' },
  { id: 'learn', labelKey: 'nav.learn', descKey: 'nav.learnDesc' },
  { id: 'about', labelKey: 'nav.about', descKey: 'nav.aboutDesc' }
];

export default function NarrativeChainNav({ currentTab, setCurrentTab }) {
  const { t } = useLanguage();
  const localizedSteps = NARRATIVE_STEPS.map((s, idx) => ({
    ...s,
    label: `${idx + 1}. ${t(s.labelKey)}`,
    question: t(s.descKey),
  }));
  const currentIndex = localizedSteps.findIndex(s => s.id === currentTab);
  const nextStep = localizedSteps[currentIndex + 1];

  return (
    <div className="bg-pale-olive text-charcoal mt-8 py-7 border-t border-soft-olive transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        
        {/* Narrative Flow Chain Header — Clean layout without harsh bottom dividing lines */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
          <div>
            <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-olive-600">
              <Compass className="w-4 h-4" />
              <span>THE ECONOMIC EVIDENCE CHAIN</span>
            </div>
            <h3 className="text-lg font-serif font-bold text-deep-olive mt-1">
              Every screen connects to the next logical economic question.
            </h3>
          </div>

          {nextStep && (
            <button
              onClick={() => setCurrentTab(nextStep.id)}
              className="inline-flex items-center space-x-2 bg-olive-600 hover:bg-olive-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm group shrink-0 active:scale-95"
            >
              <span>{t('nav.chainNext')}: {nextStep.question}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          )}
        </div>

        {/* Narrative Chain Breadcrumb Bar — Responsive grid, no truncation, cursor-touch preview tooltip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-10 gap-2.5 mt-5">
          {localizedSteps.map((step, idx) => {
            const isActive = step.id === currentTab;
            const isPast = idx < currentIndex;
            return (
              <button
                key={step.id}
                onClick={() => setCurrentTab(step.id)}
                title={step.question}
                className={`relative group p-2.5 rounded-xl text-left transition-all border flex flex-col justify-between min-h-[82px] hover:-translate-y-0.5 ${
                  isActive 
                    ? 'bg-card border-2 border-olive-600 text-charcoal shadow-sm' 
                    : isPast 
                      ? 'bg-card/90 border-soft-olive text-charcoal-700 hover:bg-card hover:border-olive-300' 
                      : 'bg-card/50 border-soft-olive text-muted-grey hover:bg-card/80'
                }`}
              >
                {/* Complete question tooltip preview when touched by cursor */}
                <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex group-focus-visible:flex flex-col z-50 w-56 sm:w-64 p-3 rounded-xl bg-olive-950 text-white text-xs shadow-2xl border border-olive-700 animate-fadeIn">
                  <span className="text-[10px] font-mono text-olive-300 font-bold uppercase tracking-wider">{step.label}</span>
                  <span className="font-sans font-medium text-white/95 mt-1 leading-snug">{step.question}</span>
                  <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-olive-950" />
                </div>

                <div className={`text-[10px] font-mono uppercase font-bold tracking-tight ${isActive || isPast ? 'text-olive-600' : 'text-muted-grey'}`}>
                  {step.label}
                </div>
                <div className="text-[11px] font-medium leading-snug mt-1 text-charcoal break-words">
                  {step.question}
                </div>
              </button>
            );
          })}
        </div>

        {/* Permanent Landing Philosophy Message — Subtle spacing without harsh dividing border */}
        <div className="mt-6 pt-3 text-center">
          <p className="text-sm font-serif italic text-muted-grey max-w-2xl mx-auto">
            “Economic Pulse does not tell you what to think about the economy.
            It helps you understand the evidence well enough to think for yourself.”
          </p>
          <div className="flex justify-center items-center space-x-2 mt-2.5 text-[11px] font-mono text-muted-grey">
            <ShieldCheck className="w-3.5 h-3.5 text-olive-600" />
            <span>NON-PARTISAN RESEARCH INTELLIGENCE — DEMO DATA NOTICE ACTIVE</span>
          </div>
        </div>
      </div>
    </div>
  );
}

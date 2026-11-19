import React from 'react';
import { ArrowRight, Compass, ShieldCheck } from 'lucide-react';

const NARRATIVE_STEPS = [
  { id: 'home', label: '1. HOME', question: 'What is happening in the economy?' },
  { id: 'indicators', label: '2. INDICATORS', question: 'How are all 16 metrics trending?' },
  { id: 'markets', label: '3. MARKETS', question: 'How are yields, FX & stocks reacting?' },
  { id: 'forecasts', label: '4. FORECASTS', question: 'What do models estimate will happen?' },
  { id: 'relationships', label: '5. RELATIONSHIPS', question: 'What are the transmission channels?' },
  { id: 'scenarios', label: '6. SCENARIOS', question: 'What if policy parameters change?' },
  { id: 'regional', label: '7. REGIONAL', question: 'Where is growth happening across states?' },
  { id: 'explainable-ai', label: '8. EXPLAINABLE AI', question: 'Why did the model predict that?' },
  { id: 'learn', label: '9. LEARN', question: 'What are the core economic mechanisms?' },
  { id: 'about', label: '10. ABOUT', question: 'What is the methodology & provenance?' }
];

export default function NarrativeChainNav({ currentTab, setCurrentTab }) {
  const currentIndex = NARRATIVE_STEPS.findIndex(s => s.id === currentTab);
  const nextStep = NARRATIVE_STEPS[currentIndex + 1];

  return (
    <div className="bg-[#F2F4EC] text-[#292D27] mt-12 py-8 border-t border-[#E1E5D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        
        {/* Narrative Flow Chain Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E1E5D8]">
          <div>
            <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#687747]">
              <Compass className="w-4 h-4" />
              <span>THE ECONOMIC EVIDENCE CHAIN</span>
            </div>
            <h3 className="text-lg font-serif font-bold text-[#3F4A30] mt-1">
              Every screen connects to the next logical economic question.
            </h3>
          </div>

          {nextStep && (
            <button
              onClick={() => setCurrentTab(nextStep.id)}
              className="inline-flex items-center space-x-2 bg-[#687747] hover:bg-[#546237] text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm group shrink-0 active:scale-95"
            >
              <span>Next: {nextStep.question}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          )}
        </div>

        {/* Narrative Chain Breadcrumb Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 mt-6">
          {NARRATIVE_STEPS.map((step, idx) => {
            const isActive = step.id === currentTab;
            const isPast = idx < currentIndex;
            return (
              <button
                key={step.id}
                onClick={() => setCurrentTab(step.id)}
                className={`p-2.5 rounded-xl text-left transition border ${
                  isActive 
                    ? 'bg-white border-2 border-[#687747] text-[#292D27] shadow-sm' 
                    : isPast 
                      ? 'bg-white/80 border-[#E1E5D8] text-[#555C4F] hover:bg-white' 
                      : 'bg-white/40 border-[#E1E5D8] text-[#74786E] hover:bg-white/70'
                }`}
              >
                <div className={`text-[10px] font-mono uppercase font-bold tracking-tight ${isActive || isPast ? 'text-[#687747]' : 'text-[#74786E]'}`}>
                  {step.label}
                </div>
                <div className="text-xs font-medium truncate mt-0.5 text-[#292D27]">
                  {step.question}
                </div>
              </button>
            );
          })}
        </div>

        {/* Permanent Landing Philosophy Message */}
        <div className="mt-8 pt-6 border-t border-[#E1E5D8] text-center">
          <p className="text-sm font-serif italic text-[#555C4F] max-w-2xl mx-auto">
            “Economic Pulse does not tell you what to think about the economy.
            It helps you understand the evidence well enough to think for yourself.”
          </p>
          <div className="flex justify-center items-center space-x-2 mt-3 text-[11px] font-mono text-[#74786E]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#687747]" />
            <span>NON-PARTISAN RESEARCH INTELLIGENCE — DEMO DATA NOTICE ACTIVE</span>
          </div>
        </div>
      </div>
    </div>
  );
}

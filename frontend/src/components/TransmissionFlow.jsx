import React from 'react';
import { ArrowRight, Sliders, ShieldAlert, CheckCircle2 } from 'lucide-react';

export default function TransmissionFlow({ scenario }) {
  if (!scenario) return null;

  return (
    <div className="card-premium p-6 space-y-6 bg-white border border-soft-olive">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-4 border-b border-soft-olive">
        <div>
          <div className="section-label text-olive-700">
            CAUSAL TRANSMISSION CHANNEL MAP
          </div>
          <h3 className="text-lg font-bold font-serif text-deep-olive mt-0.5">
            {scenario.name}
          </h3>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-mono bg-pale-olive text-deep-olive border border-soft-olive">
          Parameter: <strong>{scenario.parameter}</strong> &nbsp;({scenario.currentVal} → {scenario.simulatedVal})
        </span>
      </div>

      {/* Causal Transmission Node Flow */}
      <div className="space-y-3">
        <div className="section-label text-muted-grey">PRIMARY TRANSMISSION PATHWAY:</div>
        
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
          {scenario.transmissionNodes.map((node, idx) => (
            <React.Fragment key={node.id}>
              <div 
                className={`p-4 rounded-xl border text-xs flex flex-col justify-between transition-all ${
                  node.type === 'primary' 
                    ? 'bg-pale-olive border-olive-600 ring-1 ring-olive-600/20 text-charcoal' 
                    : node.type === 'outcome' 
                      ? 'bg-pale-olive/80 border-olive-500 text-charcoal' 
                      : 'bg-warm-white border-soft-olive text-charcoal'
                }`}
              >
                <div>
                  <div className="section-label text-olive-700">
                    STEP {idx + 1}
                  </div>
                  <div className="font-bold text-sm font-serif text-deep-olive mt-1 leading-snug">
                    {node.title}
                  </div>
                </div>
                <div className="text-[11px] text-muted-grey mt-2 leading-relaxed font-sans">
                  {node.desc}
                </div>
              </div>

              {idx < scenario.transmissionNodes.length - 1 && (
                <div className="hidden md:flex items-center justify-center text-olive-500">
                  <ArrowRight className="w-4 h-4 text-olive-600" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Counter-Effects & Trade-offs */}
      <div className="bg-pale-olive/60 p-4 rounded-xl border border-soft-olive space-y-2.5">
        <div className="section-label text-deep-olive flex items-center space-x-1.5">
          <ShieldAlert className="w-4 h-4 text-accent-amber" />
          <span>POTENTIAL COUNTER-EFFECTS & UNINTENDED TRADE-OFFS</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {scenario.counterEffects.map((item, idx) => (
            <div key={idx} className="p-3 bg-white rounded-xl border border-soft-olive text-charcoal space-y-1">
              <div className="font-bold text-deep-olive font-serif">{item.effect}</div>
              <div className="text-[11px] text-muted-grey leading-normal font-sans">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

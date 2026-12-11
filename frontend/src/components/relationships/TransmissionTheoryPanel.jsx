import React from 'react';
import { BookOpen, Compass, AlertCircle } from 'lucide-react';

export default function TransmissionTheoryPanel({ analysis }) {
  if (!analysis) return null;
  const tv = analysis.theory_vs_observed || {};

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-soft-olive">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <BookOpen className="w-3.5 h-3.5" />
            <span>ECONOMIC TRANSMISSION EXPLANATION</span>
          </div>
          <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
            Economic Theory vs Verified Empirical Evidence
          </h3>
        </div>
        {tv.verdict_label && (
          <span className="px-3 py-1 rounded-xl text-[10px] font-mono font-bold bg-pale-olive text-olive-800 border border-soft-olive self-start">
            {tv.verdict_label}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
            1. Economic Theory &amp; Expected Transmission Mechanism
          </div>
          <p className="text-xs font-sans text-charcoal leading-relaxed">{tv.economic_theory}</p>
          <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive text-[11px] font-mono text-deep-olive">
            <strong>Mechanism:</strong> {tv.expected_mechanism}
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
            2. Actual Observed Relationship vs Theory
          </div>
          <p className="text-xs font-sans text-charcoal leading-relaxed">{tv.observed_vs_theory}</p>
          {tv.regime_behavior && (
            <p className="text-xs font-sans text-muted-grey leading-relaxed pt-1 border-t border-soft-olive/60">
              {tv.regime_behavior}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-800">
            <Compass className="w-3.5 h-3.5 text-olive-700" />
            <span>3. Confounding Variables &amp; Alternative Explanations</span>
          </div>
          <ul className="space-y-1.5 text-xs font-sans text-charcoal list-disc pl-5">
            {(tv.confounding_variables || []).map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-2xl border border-soft-olive bg-pale-olive/45 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-800">
            <AlertCircle className="w-3.5 h-3.5 text-olive-700" />
            <span>4. Methodological &amp; Institutional Data Boundaries</span>
          </div>
          {tv.missing_domestic_note && (
            <p className="text-xs font-sans text-amber-950 font-medium">{tv.missing_domestic_note}</p>
          )}
          <ul className="space-y-1.5 text-xs font-sans text-charcoal list-disc pl-5">
            {(analysis.limitations || []).map((l, idx) => (
              <li key={idx}>{l}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

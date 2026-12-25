import React from 'react';
import { Scale, CheckSquare, Square, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

const EVIDENCE_STYLES = {
  EMPIRICAL_PROXY_AVAILABLE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PARTIAL_OFFICIAL_DATA: 'bg-sky-50 text-sky-900 border-sky-200',
  QUALITATIVE_ONLY_MISSING_DATA: 'bg-amber-50 text-amber-900 border-amber-200',
};

export default function PolicyDecisionArenaPanel({
  policyArena = [],
  selectedPolicies = [],
  onTogglePolicy,
}) {
  const { t, td } = useLanguage();
  if (!policyArena.length) return null;

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-pale-olive/50 border border-soft-olive text-xs flex items-start gap-2.5">
        <Scale className="w-4 h-4 text-olive-800 shrink-0 mt-0.5" />
        <div className="text-charcoal leading-relaxed">
          <strong className="font-serif text-deep-olive">{t('scenarios.policyArenaTitle', 'Policy Decision Arena (Neutral Conditional Comparison):')}</strong>{' '}
          {t('scenarios.policyArenaDesc', 'Select policy responses below to tag them into your Scenario Comparison & PDF Research Brief. Policies are NEVER automatically ranked or declared a universal winner—suitability depends strictly on fiscal space, inflation tolerance, and distributional goals.')}
        </div>
      </div>

      <div className="space-y-3">
        {policyArena.map((pol) => {
          const isChecked = selectedPolicies.includes(pol.policy_code) || pol.is_selected;
          return (
            <div
              key={pol.policy_code}
              className={`p-4 rounded-2xl border transition space-y-3 text-xs ${
                isChecked
                  ? 'bg-pale-olive/40 border-olive-600 shadow-xs'
                  : 'bg-card border-soft-olive'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-soft-olive">
                <button
                  type="button"
                  onClick={() => onTogglePolicy && onTogglePolicy(pol.policy_code)}
                  className="flex items-start gap-2 text-left group"
                >
                  {isChecked ? (
                    <CheckSquare className="w-4 h-4 text-olive-800 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-muted-grey group-hover:text-olive-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
                      {td(pol.policy_category)}
                    </div>
                    <div className="text-sm font-bold font-serif text-deep-olive">
                      {td(pol.policy_name)}
                    </div>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <span className={`px-2 py-0.5 rounded-lg border font-semibold ${EVIDENCE_STYLES[pol.evidence_availability] || ''}`}>
                    {td(pol.evidence_availability.replace(/_/g, ' '))}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg border border-soft-olive bg-warm-white text-charcoal">
                    {t('scenarios.uncertaintyLabel', 'Uncertainty')}: {td(pol.uncertainty_level)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div>
                    <span className="font-mono text-[10px] uppercase font-bold text-olive-800">{t('scenarios.objectiveLabel', 'Objective')}: </span>
                    <span className="text-charcoal">{td(pol.intended_objective)}</span>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase font-bold text-emerald-800">{t('scenarios.potentialBenefits', 'Potential Benefits:')}</span>
                    <ul className="list-disc pl-4 text-charcoal space-y-0.5 mt-0.5">
                      {pol.potential_benefits.map((b, i) => <li key={i}>{td(b)}</li>)}
                    </ul>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase font-bold text-rose-800">{t('scenarios.potentialCosts', 'Potential Costs:')}</span>
                    <ul className="list-disc pl-4 text-charcoal space-y-0.5 mt-0.5">
                      {pol.potential_costs.map((c, i) => <li key={i}>{td(c)}</li>)}
                    </ul>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
                    <strong className="text-deep-olive">{t('scenarios.fiscalImplications', 'Fiscal Implications:')}</strong> {td(pol.fiscal_implications)}
                  </div>
                  <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
                    <strong className="text-deep-olive">{t('scenarios.distributionalImplications', 'Distributional Implications:')}</strong> {td(pol.distributional_implications)}
                  </div>
                  <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
                    <strong className="text-deep-olive">{t('scenarios.shortVsLongTerm', 'Short vs Long-Term Trade-off:')}</strong> {td(pol.short_vs_long_term_tradeoffs)}
                  </div>
                  <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
                    <strong className="text-deep-olive">Implementation Challenges:</strong> {pol.implementation_challenges}
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-muted-grey pt-1 border-t border-soft-olive/60 space-y-0.5">
                <div>{pol.conditional_quantitative_note}</div>
                <div className="flex items-center gap-1 text-[10px]">
                  <ShieldAlert className="w-3 h-3 text-olive-700 shrink-0" />
                  <span>{pol.uncertainty_note} {pol.non_ranking_notice}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

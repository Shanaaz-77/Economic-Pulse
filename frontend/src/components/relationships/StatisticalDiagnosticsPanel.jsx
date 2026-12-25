import React from 'react';
import { AlertTriangle, BarChart3, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function StatisticalDiagnosticsPanel({ analysis }) {
  const { t, td } = useLanguage();
  if (!analysis) return null;
  const reg = analysis.regression || {};
  const sb = analysis.structural_break || {};

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-soft-olive">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{t('provenance.diagBadge')}</span>
          </div>
          <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
            {t('provenance.diagHeading')}
          </h3>
        </div>
        <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border border-soft-olive bg-pale-olive text-olive-800 self-start">
          Lag k = {analysis.selected_lag >= 0 ? `+${analysis.selected_lag}` : analysis.selected_lag} · N = {analysis.sample_size}
        </span>
      </div>

      {/* Mandatory Non-Causality Banner */}
      <div className="p-3.5 rounded-2xl border border-amber-300 bg-amber-50/75 text-xs text-amber-950 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="font-sans leading-snug font-medium">{td(analysis.causality_disclaimer)}</p>
      </div>

      {/* Plain-English Summary */}
      <div className="p-4 rounded-2xl bg-pale-olive/50 border border-soft-olive text-xs sm:text-sm font-sans text-charcoal leading-relaxed">
        {td(analysis.plain_english_summary)}
      </div>

      {analysis.status === 'AVAILABLE' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] text-muted-grey uppercase">Pearson Linear (r)</div>
              <div className="text-lg font-bold text-deep-olive">
                {analysis.pearson_r !== null ? analysis.pearson_r.toFixed(3) : 'N/A'}
              </div>
              <div className="text-[10px] text-muted-grey">
                {analysis.significance_reliable && analysis.pearson_p_value !== null
                  ? `p = ${analysis.pearson_p_value < 0.0001 ? '< 0.0001' : analysis.pearson_p_value.toFixed(4)}`
                  : 'p withheld (N < 10)'}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] text-muted-grey uppercase">Spearman Rank (ρ)</div>
              <div className="text-lg font-bold text-deep-olive">
                {analysis.spearman_rho !== null ? analysis.spearman_rho.toFixed(3) : 'N/A'}
              </div>
              <div className="text-[10px] text-muted-grey">
                {analysis.significance_reliable && analysis.spearman_p_value !== null
                  ? `p = ${analysis.spearman_p_value < 0.0001 ? '< 0.0001' : analysis.spearman_p_value.toFixed(4)}`
                  : 'Rank correlation'}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] text-muted-grey uppercase">95% Fisher CI</div>
              <div className="text-sm font-bold text-charcoal pt-0.5">
                {analysis.pearson_ci_95_low !== null && analysis.pearson_ci_95_high !== null
                  ? `[${analysis.pearson_ci_95_low.toFixed(2)}, ${analysis.pearson_ci_95_high.toFixed(2)}]`
                  : 'Withheld (N < 10)'}
              </div>
              <div className="text-[10px] text-muted-grey">Population r range</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] text-muted-grey uppercase">Strength &amp; Sign</div>
              <div className="text-sm font-bold text-charcoal capitalize pt-0.5">
                {analysis.strength} {analysis.direction.replaceAll('_', ' ')}
              </div>
              <div className="text-[10px] text-muted-grey">N = {analysis.sample_size} paired</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] text-muted-grey uppercase">OLS Slope (β)</div>
              <div className="text-lg font-bold text-charcoal">
                {reg.ols_appropriate && reg.slope_beta !== null ? reg.slope_beta.toFixed(3) : 'Suppressed'}
              </div>
              <div className="text-[10px] text-muted-grey">
                {reg.ols_appropriate && reg.r_squared !== null ? `R² = ${reg.r_squared.toFixed(3)}` : 'Non-causal guard'}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] text-muted-grey uppercase">AR(1) Persistence</div>
              <div className="text-xs font-bold text-charcoal pt-0.5">
                A: {reg.ar1_a ?? 'N/A'} · B: {reg.ar1_b ?? 'N/A'}
              </div>
              <div className="text-[10px] text-muted-grey">
                {reg.spurious_regression_risk ? 'Spurious level risk' : 'Stationarity check'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] font-mono font-bold uppercase text-olive-800 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-olive-700" />
                <span>Stationarity &amp; Spurious Regression Check</span>
              </div>
              <p className="font-sans text-charcoal leading-relaxed">{reg.stationarity_note}</p>
            </div>

            <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                Sub-Period Structural Break Exploration
              </div>
              <p className="font-sans text-charcoal leading-relaxed">{sb.summary}</p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

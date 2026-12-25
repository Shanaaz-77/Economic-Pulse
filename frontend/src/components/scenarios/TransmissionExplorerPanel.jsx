import React, { useState } from 'react';
import {
  GitBranch,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  ShieldAlert,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

const EVIDENCE_BADGES = {
  OBSERVED_STATISTICAL: {
    label: 'Observed Statistical Relationship',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  HYPOTHETICAL_ASSUMPTION: {
    label: 'User Hypothetical Assumption',
    cls: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  ECONOMIC_THEORY: {
    label: 'Economic Theory (Unverified Empirically Here)',
    cls: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  MODEL_ESTIMATE: {
    label: 'Model-Based Estimate',
    cls: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  CAUSAL_EVIDENCE: {
    label: 'Causal Evidence',
    cls: 'bg-purple-50 text-purple-900 border-purple-200',
  },
};

export default function TransmissionExplorerPanel({ nodes = [] }) {
  const { t, td } = useLanguage();
  const [selectedStep, setSelectedStep] = useState(nodes[0]?.step_order || 1);
  const activeNode = nodes.find((n) => n.step_order === selectedStep) || nodes[0];

  if (!nodes.length) {
    return (
      <div className="p-6 text-xs text-muted-grey font-mono">
        {t('scenarios.noTransmissionNodes', 'No transmission pathway nodes returned for this scenario.')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-pale-olive/50 border border-soft-olive text-xs flex items-start gap-2.5">
        <GitBranch className="w-4 h-4 text-olive-800 shrink-0 mt-0.5" />
        <div className="text-charcoal leading-relaxed">
          <strong className="font-serif text-deep-olive">{t('scenarios.transmissionExplorerTitle', 'Interactive Economic Transmission Explorer:')}</strong>{' '}
          {t('scenarios.transmissionExplorerDesc', 'Inspect each mechanism link below. Observed OLS sensitivity is explicitly separated from theoretical channels and missing domestic datasets—correlation never proves causal effect.')}
        </div>
      </div>

      {/* Node Chain Selector */}
      <div className="flex flex-col lg:flex-row items-stretch gap-2">
        {nodes.map((node, idx) => {
          const badge = EVIDENCE_BADGES[node.evidence_type] || EVIDENCE_BADGES.ECONOMIC_THEORY;
          const isSelected = activeNode?.step_order === node.step_order;
          return (
            <React.Fragment key={node.step_order}>
              <button
                type="button"
                onClick={() => setSelectedStep(node.step_order)}
                className={`flex-1 text-left p-3.5 rounded-2xl border transition space-y-1.5 ${
                  isSelected
                    ? 'bg-pale-olive border-olive-700 shadow-xs'
                    : 'bg-warm-white border-soft-olive hover:border-olive-500'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono uppercase">
                  <span className="font-bold text-olive-800">{t('scenarios.linkLabel', 'Link')} {node.step_order}</span>
                  {node.empirical_status === 'EMPIRICAL_COMPUTED' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  ) : node.empirical_status === 'UNAVAILABLE_MISSING_DATA' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                  ) : (
                    <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                  )}
                </div>
                <div className="text-xs font-bold font-serif text-deep-olive leading-snug">
                  {td(node.node_label)}
                </div>
                <div className={`inline-block px-2 py-0.5 rounded-lg border text-[9px] font-mono font-semibold ${badge.cls}`}>
                  {td(badge.label)}
                </div>
              </button>
              {idx < nodes.length - 1 && (
                <div className="hidden lg:flex items-center justify-center text-olive-700 px-0.5">
                  <ArrowRight className="w-4 h-4" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Active Node Evidence Inspector */}
      {activeNode && (
        <div className="p-4 rounded-2xl bg-card border border-soft-olive space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-soft-olive">
            <div>
              <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
                {t('scenarios.stepLabel', 'Step')} {activeNode.step_order} • {td(activeNode.channel_role)}
              </div>
              <h4 className="text-base font-bold font-serif text-deep-olive">
                {td(activeNode.node_label)}
              </h4>
            </div>
            <span
              className={`px-2.5 py-1 rounded-xl border text-[10px] font-mono font-bold ${
                (EVIDENCE_BADGES[activeNode.evidence_type] || EVIDENCE_BADGES.ECONOMIC_THEORY).cls
              }`}
            >
              {td((EVIDENCE_BADGES[activeNode.evidence_type] || EVIDENCE_BADGES.ECONOMIC_THEORY).label)}
            </span>
          </div>

          <p className="text-charcoal leading-relaxed">{td(activeNode.empirical_link_note)}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
            <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
              <div className="text-[9px] uppercase text-muted-grey">{t('scenarios.directionLabel', 'Direction')}</div>
              <div className="font-bold text-charcoal uppercase">{td(activeNode.direction)}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
              <div className="text-[9px] uppercase text-muted-grey">Pearson r</div>
              <div className="font-bold text-charcoal">
                {activeNode.pearson_r !== null && activeNode.pearson_r !== undefined
                  ? activeNode.pearson_r
                  : t('scenarios.naTheoryInput', 'N/A (Theory/Input)')}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
              <div className="text-[9px] uppercase text-muted-grey">{t('scenarios.fitRSampleN', 'Fit R² / Sample n')}</div>
              <div className="font-bold text-charcoal">
                {activeNode.r_squared !== null && activeNode.r_squared !== undefined
                  ? `R²=${activeNode.r_squared} (n=${activeNode.sample_size})`
                  : `n=${activeNode.sample_size || 0}`}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive">
              <div className="text-[9px] uppercase text-muted-grey">{t('scenarios.transmissionLag', 'Transmission Lag')}</div>
              <div className="font-bold text-charcoal">{activeNode.lag_periods} {t('scenarios.periodsUnit', 'periods')}</div>
            </div>
          </div>

          {activeNode.missing_indicators?.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-mono">
              {t('scenarios.missingOfficialIndicatorsLink', 'Missing Official Indicators Preventing Empirical Verification of Link:')}{' '}
              <strong>{activeNode.missing_indicators.join(', ')}</strong>
            </div>
          )}

          <div className="flex items-start gap-2 text-[11px] text-muted-grey pt-1">
            <ShieldAlert className="w-3.5 h-3.5 text-olive-700 shrink-0 mt-0.5" />
            <span>{td(activeNode.non_causality_note)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

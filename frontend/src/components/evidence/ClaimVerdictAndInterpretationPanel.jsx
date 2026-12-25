import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, Scale, XCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export function getOutcomeBadgeStyle(outcome) {
  switch (outcome) {
    case 'SUPPORTED':
      return 'bg-emerald-50 text-emerald-950 border-emerald-300';
    case 'PARTIALLY_SUPPORTED':
      return 'bg-amber-50 text-amber-950 border-amber-300';
    case 'MIXED_EVIDENCE':
      return 'bg-amber-100/80 text-amber-950 border-amber-300';
    case 'CONTRADICTED':
      return 'bg-red-50 text-red-950 border-red-300';
    case 'CAUSAL_CLAIM_REQUIRES_IDENTIFICATION':
      return 'bg-stone-100 text-stone-900 border-stone-300';
    case 'NOT_VERIFIABLE':
      return 'bg-stone-100 text-stone-800 border-stone-300';
    case 'INSUFFICIENT_EVIDENCE':
    default:
      return 'bg-pale-olive text-olive-900 border-soft-olive';
  }
}

export default function ClaimVerdictAndInterpretationPanel({ claim }) {
  const { td } = useLanguage();
  if (!claim) return null;

  const outcome = claim.verification_outcome || claim.verdict_status;
  const outcomeLabel = claim.verification_outcome_label || claim.classification_label || outcome;

  const formattedOverall =
    claim.overall_change !== null && claim.overall_change !== undefined
      ? `${Number(claim.overall_change) >= 0 ? '+' : ''}${Number(claim.overall_change).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${claim.change_unit_label || ''}`.trim()
      : 'N/A';

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-5">
      {/* Section B: Verification Verdict */}
      <div className="pb-4 border-b border-soft-olive space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-mono font-bold uppercase ${getOutcomeBadgeStyle(outcome)}`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>{td(outcomeLabel)}</span>
            </span>
            {claim.claim_category_label && (
              <span className="px-2.5 py-1 rounded-lg bg-warm-white border border-soft-olive text-[10px] font-mono font-semibold text-olive-800 uppercase">
                {claim.claim_category_label}
              </span>
            )}
          </div>
          {claim.domain && (
            <span className="text-[11px] font-mono font-semibold text-muted-grey">
              Domain: {claim.domain}
            </span>
          )}
        </div>

        <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
          &ldquo;{claim.claim_text}&rdquo;
        </h2>
        <p className="text-xs sm:text-sm font-sans text-charcoal leading-relaxed">
          {claim.verdict_summary}
        </p>

        {claim.clarification_prompt && (
          <div className="p-3.5 rounded-2xl border border-amber-300 bg-amber-50/75 text-xs text-amber-950 flex items-start gap-2">
            <HelpCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Clarification Requested:</strong> {claim.clarification_prompt}
            </div>
          </div>
        )}
      </div>

      {/* Part 4A: Claim Interpretation Breakdown */}
      <div className="space-y-2">
        <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
          Parsed Claim Interpretation
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
            <dt className="text-[10px] text-muted-grey uppercase">Parsed Indicator</dt>
            <dd className="mt-1 font-bold text-deep-olive break-words">
              {claim.indicator_title || claim.indicator_code || 'Unmapped'}
            </dd>
          </div>
          <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
            <dt className="text-[10px] text-muted-grey uppercase">Geography / Peer</dt>
            <dd className="mt-1 font-bold text-deep-olive">
              {claim.region_code}
              {claim.parsed_comparison_region_code ? ` vs ${claim.parsed_comparison_region_code}` : ''}
            </dd>
          </div>
          <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
            <dt className="text-[10px] text-muted-grey uppercase">Evaluated Period</dt>
            <dd className="mt-1 font-bold text-deep-olive">
              {claim.parsed_start_period && claim.parsed_end_period
                ? `${claim.parsed_start_period} to ${claim.parsed_end_period}`
                : `${claim.requested_years}Y Window`}
            </dd>
          </div>
          <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
            <dt className="text-[10px] text-muted-grey uppercase">Expected Assertion</dt>
            <dd className="mt-1 font-bold text-deep-olive">{claim.expected_direction || 'Unspecified'}</dd>
          </div>
        </dl>
      </div>

      {/* Summary Transition Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs font-mono">
        <div className="p-3 rounded-2xl bg-pale-olive/45 border border-soft-olive">
          <div className="text-[10px] text-muted-grey uppercase">Overall Change</div>
          <div className="mt-1 font-bold text-deep-olive text-xs">{formattedOverall}</div>
          {claim.overall_pct_change !== null && claim.overall_pct_change !== undefined && (
            <div className="text-[10px] text-olive-800">
              ({Number(claim.overall_pct_change) >= 0 ? '+' : ''}{Number(claim.overall_pct_change).toFixed(2)}%)
            </div>
          )}
        </div>
        <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
          <div className="text-[10px] text-muted-grey uppercase">Aligned / Increases</div>
          <div className="mt-1 text-base font-bold text-emerald-800">{claim.increases_count ?? 0}</div>
        </div>
        <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
          <div className="text-[10px] text-muted-grey uppercase">Diverged / Decreases</div>
          <div className="mt-1 text-base font-bold text-amber-900">{claim.decreases_count ?? 0}</div>
        </div>
        <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
          <div className="text-[10px] text-muted-grey uppercase">Unchanged</div>
          <div className="mt-1 text-base font-bold text-charcoal">{claim.unchanged_count ?? 0}</div>
        </div>
        <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
          <div className="text-[10px] text-muted-grey uppercase">Missing / Quarantined</div>
          <div className="mt-1 text-base font-bold text-red-800">
            {(claim.missing_periods_count ?? 0) + (claim.quarantined_periods_count ?? 0)}
          </div>
        </div>
      </div>

      {/* What Conclusions Can vs Cannot Be Drawn */}
      {(claim.conclusions_supported?.length > 0 || claim.conclusions_not_supported?.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-emerald-900">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>Conclusions Legitimately Supported</span>
            </div>
            {(claim.conclusions_supported || []).map((c, idx) => (
              <p key={idx} className="font-sans text-charcoal leading-relaxed">• {c}</p>
            ))}
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/40 border border-amber-200 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-amber-950">
              <XCircle className="w-3.5 h-3.5 text-amber-700" />
              <span>Conclusions That Cannot Be Drawn</span>
            </div>
            {(claim.conclusions_not_supported || []).map((c, idx) => (
              <p key={idx} className="font-sans text-charcoal leading-relaxed">• {c}</p>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

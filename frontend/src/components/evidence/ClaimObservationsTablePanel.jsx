import React from 'react';
import { CheckCircle2, FileSearch, Table2, XCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function ClaimObservationsTablePanel({ claim, onInspectObservation }) {
  const { t, td } = useLanguage();
  if (!claim) return null;

  const periodRows = Array.isArray(claim.period_rows) ? claim.period_rows : [];
  const supporting = Array.isArray(claim.supporting_evidence) ? claim.supporting_evidence : [];
  const contradicting = Array.isArray(claim.contradicting_evidence) ? claim.contradicting_evidence : [];
  const obsList = Array.isArray(claim.observations_examined) ? claim.observations_examined : [];

  return (
    <div className="space-y-6">
      {/* Section E: Supporting and Contradicting Evidence */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-card rounded-3xl border border-soft-olive p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-soft-olive">
            <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-emerald-900">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>{t('evidence.supportingEvidence', { count: supporting.length })}</span>
            </span>
          </div>
          {supporting.length === 0 ? (
            <div className="text-muted-grey font-mono text-[11px]">{t('evidence.noSupporting')}</div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
              {supporting.map((line, i) => (
                <div key={i} className="font-mono text-[11px] text-charcoal bg-emerald-50/40 border border-emerald-200/70 rounded-xl px-2.5 py-1.5">
                  {td(line)}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-card rounded-3xl border border-soft-olive p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-soft-olive">
            <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-amber-950">
              <XCircle className="w-3.5 h-3.5 text-amber-700" />
              <span>{t('evidence.contradictingEvidence', { count: contradicting.length })}</span>
            </span>
          </div>
          {contradicting.length === 0 ? (
            <div className="text-muted-grey font-mono text-[11px]">{t('evidence.noContradicting')}</div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
              {contradicting.map((line, i) => (
                <div key={i} className="font-mono text-[11px] text-charcoal bg-amber-50/50 border border-amber-200/70 rounded-xl px-2.5 py-1.5">
                  {td(line)}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section C: What the Data Shows (Period-by-Period Table) */}
      {(periodRows.length > 0 || obsList.length > 0) && (
        <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-soft-olive">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
                <Table2 className="w-3.5 h-3.5" />
                <span>{t('evidence.whatDataShowsBadge')}</span>
              </div>
              <h3 className="text-lg font-bold font-serif text-deep-olive mt-0.5">
                {t('evidence.traceableObsHeading', { count: periodRows.length || obsList.length })}
              </h3>
            </div>
            <span className="text-[10px] font-mono text-muted-grey">
              {t('evidence.inspectLineageHint')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-soft-olive text-[10px] text-muted-grey uppercase">
                <tr>
                  <th className="py-2 pr-3">Period</th>
                  <th className="py-2 pr-3">Value</th>
                  <th className="py-2 pr-3">Change</th>
                  <th className="py-2 pr-3">Assessment</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 text-right">Lineage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-olive/60">
                {periodRows.length > 0
                  ? periodRows.map((row, idx) => (
                      <tr
                        key={`${row.period_label}-${idx}`}
                        className={row.is_missing ? 'bg-amber-50/40' : 'hover:bg-pale-olive/30'}
                      >
                        <td className="py-2.5 pr-3 font-bold text-deep-olive whitespace-nowrap">
                          {row.period_label}
                        </td>
                        <td className="py-2.5 pr-3 text-charcoal whitespace-nowrap">
                          {row.formatted_value}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-charcoal">
                          {row.abs_change !== null && row.abs_change !== undefined ? (
                            <span>
                              {Number(row.abs_change) >= 0 ? '+' : ''}
                              {Number(row.abs_change).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                              {row.pct_change !== null && row.pct_change !== undefined
                                ? ` (${Number(row.pct_change) >= 0 ? '+' : ''}${Number(row.pct_change).toFixed(2)}%)`
                                : ''}
                            </span>
                          ) : (
                            <span className="text-muted-grey">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-sans text-[11px] text-charcoal">
                          {row.assessment}
                        </td>
                        <td className="py-2.5 pr-3 text-[11px] text-muted-grey">
                          {row.source_label}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          {row.observation_id ? (
                            <button
                              type="button"
                              onClick={() => onInspectObservation(row.observation_id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive text-[10px] font-semibold text-olive-800"
                            >
                              <FileSearch className="w-3 h-3" />
                              <span>Inspect</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-amber-800">Gap / Staging</span>
                          )}
                        </td>
                      </tr>
                    ))
                  : obsList.map((obs) => (
                      <tr key={obs.observation_id} className="hover:bg-pale-olive/30">
                        <td className="py-2.5 pr-3 font-bold text-deep-olive">{obs.period_label}</td>
                        <td className="py-2.5 pr-3 text-charcoal">{obs.value} {obs.unit_symbol || obs.unit_code}</td>
                        <td className="py-2.5 pr-3 text-muted-grey">—</td>
                        <td className="py-2.5 pr-3 font-sans text-[11px] text-charcoal">Verified Core Record</td>
                        <td className="py-2.5 pr-3 text-[11px] text-muted-grey">{obs.dataset_code || obs.vintage_tag}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectObservation(obs.observation_id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive text-[10px] font-semibold text-olive-800"
                          >
                            <FileSearch className="w-3 h-3" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

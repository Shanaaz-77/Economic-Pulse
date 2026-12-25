import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, CheckCircle2, AlertCircle, Database } from 'lucide-react';
import EconomyService from '../../services/economyService';
import { useLanguage } from '../../i18n/LanguageContext';

export default function ProvenanceModal({ observationId, onClose }) {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!observationId) return;
    let active = true;
    setLoading(true);
    setError('');
    EconomyService.getProvenance(observationId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load provenance lineage.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [observationId]);

  if (!observationId) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Observation Provenance Lineage"
    >
      <div className="bg-card border border-soft-olive rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-olive-700" />
            <h3 className="text-lg font-bold font-serif text-deep-olive">
              {t('provenance.lineageModalTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-pale-olive text-muted-grey hover:text-charcoal transition"
            aria-label="Close provenance modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading && (
          <div className="py-8 text-center text-xs font-mono text-muted-grey">
            {t('provenance.verifyingChecksum')}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {data && !loading && (
          <div className="space-y-3 text-xs font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive space-y-1">
                <div className="text-[10px] font-bold uppercase text-olive-800">Institution & Dataset</div>
                <div className="text-charcoal font-bold">{data.institution_name} ({data.institution_code})</div>
                <div className="text-[11px] text-muted-grey">{data.dataset_name} [{data.dataset_code}]</div>
                <div className="text-[10px] text-olive-700">License Status: {data.redistribution_status}</div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive space-y-1">
                <div className="text-[10px] font-bold uppercase text-olive-800">Observation & Vintage</div>
                <div className="text-charcoal font-bold">{data.indicator_title} — {data.region_name} ({data.reference_period_label})</div>
                <div className="text-[11px] text-charcoal">
                  Original: {data.original_value ?? 'NULL (Missing)'} {data.original_unit_code}
                </div>
                <div className="text-[10px] text-muted-grey">
                  Vintage: {data.vintage_tag} ({data.revision_status}) • Base: {data.base_year || 'N/A'} ({data.price_basis})
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-soft-olive bg-warm-white space-y-1.5">
              <div className="text-[10px] font-bold uppercase text-olive-800 flex items-center justify-between">
                <span>Raw Archive Integrity</span>
                {data.archive_checksum_verified === true ? (
                  <span className="inline-flex items-center gap-1 text-olive-700">
                    <CheckCircle2 className="w-3.5 h-3.5" /> SHA-256 Verified
                  </span>
                ) : (
                  <span className="text-muted-grey">DB Hash Recorded</span>
                )}
              </div>
              <div className="text-[11px] break-all text-charcoal">
                <strong>Source URL:</strong> {data.raw_source_url}
              </div>
              <div className="text-[11px] break-all text-muted-grey">
                <strong>SHA-256:</strong> {data.raw_payload_sha256}
              </div>
              <div className="text-[10px] text-muted-grey">
                Retrieved: {data.retrieved_at} • Validated: {data.validated_at}
              </div>
            </div>

            <div className="p-3 rounded-xl border border-soft-olive space-y-2">
              <div className="text-[10px] font-bold uppercase text-olive-800">
                Data Quality Gate Outcomes ({data.validation_status})
              </div>
              {data.validation_results.map((vr, idx) => (
                <div key={idx} className="text-[11px] border-t border-soft-olive pt-1.5 first:border-0 first:pt-0">
                  <span className="font-bold text-charcoal">{vr.rule_code}</span>{' '}
                  <span className="text-olive-700">[{vr.severity} / {vr.outcome}]</span>
                  <div className="text-muted-grey text-[10px]">{vr.diagnostic_detail}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity, AlertCircle, CheckCircle2, RefreshCw, ShieldAlert, XCircle
} from 'lucide-react';
import AdminService from '../../services/adminService';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AdminEtlPanel({ onActionBanner }) {
  const { t } = useLanguage();
  const [jobs, setJobs] = useState([]);
  const [quarantined, setQuarantined] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Outlier / Quarantine Review dialog state
  const [reviewItem, setReviewItem] = useState(null);
  const [reviewDecision, setReviewDecision] = useState('CONFIRMED_VALID_SHOCK');
  const [reviewReason, setReviewReason] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadEtlData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [jobsRes, qRes] = await Promise.all([
        AdminService.listEtlJobs({ page_size: 20 }),
        AdminService.listQuarantined({ dq_state: 'QUARANTINED', page_size: 20 }),
      ]);
      setJobs(jobsRes.items || []);
      setQuarantined(qRes.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load ETL & Data Quality state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEtlData();
  }, [loadEtlData]);

  const handleRetryJob = async (jobId) => {
    try {
      const res = await AdminService.retryEtlJob(jobId);
      onActionBanner?.({
        type: 'success',
        text: `Retried failed job ${jobId.slice(0, 8)} -> new job ${res.retry_job_id.slice(0, 8)} (${res.status}).`,
      });
      await loadEtlData();
    } catch (err) {
      onActionBanner?.({ type: 'error', text: err.message || 'Retry failed.' });
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewItem) return;
    if (reviewReason.trim().length < 8) {
      setReviewError('Please enter an analytical explanation of at least 8 characters.');
      return;
    }
    setSubmitting(true);
    setReviewError('');
    try {
      const res = await AdminService.reviewQuarantined(reviewItem.id, {
        decision: reviewDecision,
        explanation: reviewReason.trim(),
      });
      onActionBanner?.({
        type: 'success',
        text: `Resolved staging ${reviewItem.indicator_code} (${reviewItem.reference_period_label}) -> ${res.new_dq_state}.`,
      });
      setReviewItem(null);
      setReviewReason('');
      await loadEtlData();
    } catch (err) {
      setReviewError(err.message || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 rounded-3xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
        <span>{t('admin.loadingEtl')}</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center justify-between">
        <span className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </span>
        <button type="button" onClick={loadEtlData} className="underline font-mono font-bold">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Quarantined Observations & Outlier Review */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
              {t('admin.dqGateBadge')}
            </div>
            <h3 className="text-lg font-bold font-serif text-deep-olive">
              {t('admin.quarantinedTitle', { count: quarantined.length })}
            </h3>
          </div>
          <button
            type="button"
            onClick={loadEtlData}
            className="px-3 py-1.5 rounded-xl border border-soft-olive text-xs font-mono text-olive-800 hover:bg-pale-olive inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('common.refresh')}</span>
          </button>
        </div>

        {quarantined.length === 0 ? (
          <div className="text-xs font-mono text-muted-grey py-4 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-olive-700" />
            <span>{t('admin.noQuarantined')}</span>
          </div>
        ) : (
          <div className="space-y-3">
            {quarantined.map((item) => {
              const hasBlocking = item.validation_results.some(
                (v) => v.severity === 'ERROR' && v.outcome === 'FAILED'
              );
              return (
                <div key={item.id} className="p-4 rounded-2xl border border-callout-amber-border bg-callout-amber-bg/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="font-mono font-bold text-charcoal">
                      {item.indicator_code} • {item.region_code} • Period {item.reference_period_label}
                    </div>
                    <div className="font-mono text-sm font-bold text-deep-olive">
                      Value: {item.parsed_original_value ?? item.raw_value_text ?? 'NULL'} {item.original_unit_code}
                    </div>
                    {item.validation_results.map((vr) => (
                      <div key={vr.id} className="text-[11px] font-mono text-muted-grey">
                        [{vr.rule_code} / {vr.severity} / {vr.outcome}] {vr.diagnostic_detail}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setReviewItem(item);
                        setReviewDecision(hasBlocking ? 'CONFIRMED_BAD_DATA' : 'CONFIRMED_VALID_SHOCK');
                        setReviewReason('');
                        setReviewError('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-olive-800 text-white text-xs font-semibold hover:bg-olive-900 transition inline-flex items-center gap-1.5"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>{t('admin.reviewAndResolve')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Ingestion Jobs */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 space-y-4">
        <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
          {t('admin.rawJobHistory', { count: jobs.length })}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="border-b border-soft-olive text-[10px] text-muted-grey uppercase">
              <tr>
                <th className="py-2 pr-3">{t('admin.colDataset')}</th>
                <th className="py-2 pr-3">{t('admin.colTargetHint')}</th>
                <th className="py-2 pr-3">{t('admin.colStatus')}</th>
                <th className="py-2 pr-3">{t('admin.colCounts')}</th>
                <th className="py-2">{t('admin.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-olive/60">
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td className="py-2 pr-3 font-bold text-charcoal">{job.dataset_code}</td>
                  <td className="py-2 pr-3 text-muted-grey">{job.target_period_hint || '-'}</td>
                  <td className="py-2 pr-3">{job.status}</td>
                  <td className="py-2 pr-3">
                    {job.records_fetched} / {job.records_passed} / {job.records_quarantined}
                  </td>
                  <td className="py-2">
                    {job.status === 'failed' ? (
                      <button
                        type="button"
                        onClick={() => handleRetryJob(job.id)}
                        className="px-2.5 py-1 rounded-lg bg-olive-800 text-white text-[10px] font-semibold hover:bg-olive-900"
                      >
                        Safe Retry
                      </button>
                    ) : (
                      <span className="text-muted-grey text-[10px]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Review Decision Dialog */}
      {reviewItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={submitReview} className="bg-card border border-soft-olive rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-soft-olive">
              <h4 className="text-lg font-bold font-serif text-deep-olive">
                Analyst Data Quality Decision
              </h4>
              <button type="button" onClick={() => setReviewItem(null)} className="text-muted-grey hover:text-charcoal">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs font-mono text-charcoal">
              {reviewItem.indicator_code} ({reviewItem.region_code} / {reviewItem.reference_period_label}):{' '}
              <strong>{reviewItem.parsed_original_value ?? reviewItem.raw_value_text}</strong>
            </div>
            <div className="space-y-2 text-xs">
              <label className="block font-mono font-bold text-olive-800 uppercase text-[10px]">
                Decision
              </label>
              <select
                value={reviewDecision}
                onChange={(e) => setReviewDecision(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white font-mono text-xs"
              >
                <option value="CONFIRMED_VALID_SHOCK">CONFIRMED_VALID_SHOCK — Approve genuine macroeconomic shock to core</option>
                <option value="CONFIRMED_BAD_DATA">CONFIRMED_BAD_DATA — Reject erroneous observation cleanly</option>
              </select>
            </div>
            <div className="space-y-1.5 text-xs">
              <label className="block font-mono font-bold text-olive-800 uppercase text-[10px]">
                Audit Explanation (Mandatory)
              </label>
              <textarea
                rows={3}
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
                placeholder="Cite official press release or mathematical error verification..."
                className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs"
              />
            </div>
            {reviewError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {reviewError}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewItem(null)}
                className="px-4 py-2 rounded-xl border border-soft-olive text-xs font-mono"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-olive-800 text-white text-xs font-semibold hover:bg-olive-900 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Audited Decision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

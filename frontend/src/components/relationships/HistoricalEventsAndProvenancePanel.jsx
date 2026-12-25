import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Database, Info, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

function fmtStat(val, digits = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
  return Number(val).toFixed(digits);
}

function SeriesProvenanceCard({ label, series }) {
  const { t, td } = useLanguage();
  if (!series) return null;
  const rows = [
    [t('provenance.colCode'), series.indicator_code],
    [t('provenance.colSourceLayer'), series.source_layer],
    [t('provenance.colInstitution'), series.institution_name],
    [t('provenance.colDatasetCode'), series.dataset_code],
    [t('provenance.colUnit'), series.unit_symbol || series.unit_code],
    [t('provenance.colFrequency'), series.frequency_name || series.freq_code],
    [t('provenance.colTransform'), series.transform_label || series.transform_applied],
    [t('provenance.colBaseYear'), td(series.base_year || 'Not Applicable / Nominal')],
    [t('provenance.colMethodology'), td(series.methodology_code || 'Official Standard')],
    [t('provenance.colAlignment'), td(series.alignment_convention || 'Exact Period Match')],
    [t('provenance.colRawObs'), series.total_raw_observations != null ? String(series.total_raw_observations) : 'N/A'],
    [t('provenance.colRawSpan'), series.earliest_period && series.latest_period ? `${series.earliest_period} – ${series.latest_period}` : 'N/A'],
    [t('provenance.colRetrieved'), td(series.retrieved_at || 'PostgreSQL Core / Official Cache')],
  ];

  return (
    <div className="rounded-2xl border border-soft-olive bg-warm-white p-4 space-y-3">
      <div>
        <span className="inline-block rounded-lg bg-pale-olive border border-soft-olive px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
          {label}
        </span>
        <h4 className="mt-1.5 text-sm font-bold font-serif text-deep-olive">
          {series.title || series.short_label || series.indicator_code}
        </h4>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="border-b border-soft-olive/60 pb-1">
            <dt className="text-[10px] font-mono uppercase text-muted-grey">{k}</dt>
            <dd className="mt-0.5 break-words font-mono text-[11px] text-charcoal">{v || 'N/A'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function HistoricalEventsAndProvenancePanel({ analysis }) {
  const { t, td } = useLanguage();
  const [showProvenance, setShowProvenance] = useState(true);
  const [expandedEventCode, setExpandedEventCode] = useState(null);

  if (!analysis) return null;

  const events = Array.isArray(analysis.historical_events) ? analysis.historical_events : [];
  const seriesA = analysis.series_a;
  const seriesB = analysis.series_b;
  const labelA = seriesA?.short_label || seriesA?.indicator_code || 'Series A';
  const labelB = seriesB?.short_label || seriesB?.indicator_code || 'Series B';
  const unitA = seriesA?.unit_symbol ? ` ${seriesA.unit_symbol}` : '';
  const unitB = seriesB?.unit_symbol ? ` ${seriesB.unit_symbol}` : '';

  return (
    <div className="space-y-6">
      {/* Historical Macro Shock Windows */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-soft-olive">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              <Calendar className="w-3.5 h-3.5" />
              <span>{t('transmission.histBadge')}</span>
            </div>
            <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
              {t('transmission.histHeading')}
            </h3>
          </div>
          <span className="px-3 py-1 rounded-xl text-[10px] font-mono font-bold bg-pale-olive text-olive-800 border border-soft-olive self-start">
            {events.length === 1 ? t('transmission.episodeMatched') : t('transmission.episodesMatched', { count: events.length })}
          </span>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-soft-olive bg-warm-white p-4 text-xs font-sans text-muted-grey">
            {t('transmission.noOverlap', {
              start: analysis.common_start_period || 'N/A',
              end: analysis.common_end_period || 'N/A',
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => {
              const isExpanded = expandedEventCode === ev.event_code;
              return (
                <article
                  key={ev.event_code}
                  className="flex flex-col justify-between rounded-2xl border border-soft-olive bg-warm-white p-4 transition hover:border-olive-700/60"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-lg bg-amber-100/80 border border-amber-200 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                        {ev.date_window}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-muted-grey">
                        n = {ev.periods_matched}
                      </span>
                    </div>
                    <h4 className="mt-2.5 text-sm font-bold font-serif text-deep-olive">{td(ev.title)}</h4>
                    <p className={`mt-1.5 text-xs font-sans leading-relaxed text-charcoal ${isExpanded ? '' : 'line-clamp-3'}`}>
                      {td(ev.description)}
                    </p>
                  </div>

                  <div className="mt-3.5 space-y-2.5 border-t border-soft-olive/70 pt-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-card p-2.5 border border-soft-olive/80">
                        <div className="truncate text-[10px] font-mono text-muted-grey" title={labelA}>
                          {t('transmission.meanLabel', { label: labelA })}
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-deep-olive">
                          {fmtStat(ev.avg_value_a)}{ev.avg_value_a != null ? unitA : ''}
                        </div>
                      </div>
                      <div className="rounded-xl bg-card p-2.5 border border-soft-olive/80">
                        <div className="truncate text-[10px] font-mono text-muted-grey" title={labelB}>
                          {t('transmission.meanLabel', { label: labelB })}
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-deep-olive">
                          {fmtStat(ev.avg_value_b)}{ev.avg_value_b != null ? unitB : ''}
                        </div>
                      </div>
                    </div>

                    {ev.peak_or_trough_note && (
                      <div className="flex items-start gap-1.5 text-[11px] font-sans text-muted-grey">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-olive-700" />
                        <span>{ev.peak_or_trough_note}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedEventCode(isExpanded ? null : ev.event_code)}
                      className="text-[11px] font-mono font-bold text-olive-700 hover:text-deep-olive hover:underline"
                    >
                      {isExpanded ? t('transmission.showLess') : t('transmission.readContext')}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Alignment Methodology & Provenance */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs">
        <button
          type="button"
          onClick={() => setShowProvenance((prev) => !prev)}
          className="flex w-full items-center justify-between text-left gap-3"
        >
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              <Database className="w-3.5 h-3.5" />
              <span>{t('provenance.auditBadge')}</span>
            </div>
            <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
              {t('provenance.auditHeading')}
            </h3>
          </div>
          <span className="flex items-center gap-1.5 rounded-xl border border-soft-olive bg-pale-olive px-3 py-1.5 text-xs font-mono font-bold text-olive-800 shrink-0">
            {showProvenance ? (
              <>
                {t('provenance.hide')} <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                {t('provenance.inspect')} <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </span>
        </button>

        {showProvenance && (
          <div className="mt-5 space-y-4 border-t border-soft-olive pt-4">
            <div className="rounded-2xl border border-soft-olive bg-pale-olive/55 p-4 text-xs font-sans text-charcoal space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-deep-olive">
                <ShieldCheck className="h-4 w-4 text-olive-700" />
                <span>{t('provenance.protocolTitle')}</span>
              </div>
              <p className="leading-relaxed">
                {td(analysis.alignment_methodology) || t('provenance.defaultProtocol')}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-[11px] font-mono text-olive-800">
                <span>
                  {t('provenance.sharedFrequency')} <strong className="text-deep-olive">{analysis.shared_frequency || 'N/A'}</strong>
                </span>
                <span>
                  {t('provenance.pairedSample')} <strong className="text-deep-olive">{analysis.sample_size ?? 0}</strong> {t('provenance.obsUnit')}
                </span>
                <span>
                  {t('provenance.windowLabel')} <strong className="text-deep-olive">{analysis.common_start_period || '—'} – {analysis.common_end_period || '—'}</strong>
                </span>
                <span>
                  {t('provenance.selectedLag')} <strong className="text-deep-olive">{analysis.selected_lag ?? 0} {t('provenance.periodsUnit')}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SeriesProvenanceCard label={t('provenance.driverA')} series={seriesA} />
              <SeriesProvenanceCard label={t('provenance.responseB')} series={seriesB} />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

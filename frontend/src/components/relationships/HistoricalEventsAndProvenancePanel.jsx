import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Database, Info, ShieldCheck } from 'lucide-react';

function fmtStat(val, digits = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
  return Number(val).toFixed(digits);
}

function SeriesProvenanceCard({ label, series }) {
  if (!series) return null;
  const rows = [
    ['Indicator Code', series.indicator_code],
    ['Source Layer', series.source_layer],
    ['Institution', series.institution_name],
    ['Dataset Code', series.dataset_code],
    ['Unit', series.unit_symbol || series.unit_code],
    ['Frequency', series.frequency_name || series.freq_code],
    ['Transform Applied', series.transform_label || series.transform_applied],
    ['Base Year', series.base_year || 'Not Applicable / Nominal'],
    ['Methodology', series.methodology_code || 'Official Standard'],
    ['Alignment Convention', series.alignment_convention || 'Exact Period Match'],
    ['Raw Observations', series.total_raw_observations != null ? String(series.total_raw_observations) : 'N/A'],
    ['Raw Span', series.earliest_period && series.latest_period ? `${series.earliest_period} to ${series.latest_period}` : 'N/A'],
    ['Retrieved / Cached', series.retrieved_at || 'PostgreSQL Core / Official Cache'],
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
              <span>HISTORICAL REGIME &amp; SHOCK WINDOWS</span>
            </div>
            <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
              Observed Behaviour During Verified Macro Episodes
            </h3>
          </div>
          <span className="px-3 py-1 rounded-xl text-[10px] font-mono font-bold bg-pale-olive text-olive-800 border border-soft-olive self-start">
            {events.length} {events.length === 1 ? 'Episode Matched' : 'Episodes Matched'}
          </span>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-soft-olive bg-warm-white p-4 text-xs font-sans text-muted-grey">
            No curated macroeconomic shock windows overlap the paired sample window ({analysis.common_start_period || 'N/A'} to {analysis.common_end_period || 'N/A'}). Widen the date filter to examine crisis and policy episodes.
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
                    <h4 className="mt-2.5 text-sm font-bold font-serif text-deep-olive">{ev.title}</h4>
                    <p className={`mt-1.5 text-xs font-sans leading-relaxed text-charcoal ${isExpanded ? '' : 'line-clamp-3'}`}>
                      {ev.description}
                    </p>
                  </div>

                  <div className="mt-3.5 space-y-2.5 border-t border-soft-olive/70 pt-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-card p-2.5 border border-soft-olive/80">
                        <div className="truncate text-[10px] font-mono text-muted-grey" title={labelA}>
                          Mean {labelA}
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-deep-olive">
                          {fmtStat(ev.avg_value_a)}{ev.avg_value_a != null ? unitA : ''}
                        </div>
                      </div>
                      <div className="rounded-xl bg-card p-2.5 border border-soft-olive/80">
                        <div className="truncate text-[10px] font-mono text-muted-grey" title={labelB}>
                          Mean {labelB}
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
                      {isExpanded ? 'Show less' : 'Read full episode context'}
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
              <span>PROVENANCE &amp; ALIGNMENT AUDIT</span>
            </div>
            <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
              Alignment Methodology &amp; Official Dataset Metadata
            </h3>
          </div>
          <span className="flex items-center gap-1.5 rounded-xl border border-soft-olive bg-pale-olive px-3 py-1.5 text-xs font-mono font-bold text-olive-800 shrink-0">
            {showProvenance ? (
              <>
                Hide <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Inspect <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </span>
        </button>

        {showProvenance && (
          <div className="mt-5 space-y-4 border-t border-soft-olive pt-4">
            <div className="rounded-2xl border border-soft-olive bg-pale-olive/55 p-4 text-xs font-sans text-charcoal space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-deep-olive">
                <ShieldCheck className="h-4 w-4 text-olive-700" />
                <span>Pairing &amp; Alignment Protocol</span>
              </div>
              <p className="leading-relaxed">
                {analysis.alignment_methodology || 'Strict inner join on shared observation frequency and canonical period boundaries without synthetic interpolation.'}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-[11px] font-mono text-olive-800">
                <span>
                  Shared Frequency: <strong className="text-deep-olive">{analysis.shared_frequency || 'N/A'}</strong>
                </span>
                <span>
                  Paired Sample: <strong className="text-deep-olive">{analysis.sample_size ?? 0}</strong> obs
                </span>
                <span>
                  Window: <strong className="text-deep-olive">{analysis.common_start_period || '—'} to {analysis.common_end_period || '—'}</strong>
                </span>
                <span>
                  Selected Lag: <strong className="text-deep-olive">{analysis.selected_lag ?? 0} periods</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SeriesProvenanceCard label="Indicator A (Driver / X)" series={seriesA} />
              <SeriesProvenanceCard label="Indicator B (Response / Y)" series={seriesB} />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

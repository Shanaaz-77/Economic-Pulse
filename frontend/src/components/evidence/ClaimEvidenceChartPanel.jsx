import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  BarChart,
  Line,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import useThemeColors from '../../hooks/useThemeColors';
import { useLanguage } from '../../i18n/LanguageContext';

function fmtAxis(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '';
  const n = Number(val);
  if (Math.abs(n) >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (Math.abs(n) >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toFixed(1);
}

export default function ClaimEvidenceChartPanel({ claim }) {
  const themeColors = useThemeColors();
  const { t, td } = useLanguage();
  if (!claim) return null;

  const periodRows = Array.isArray(claim.period_rows) ? claim.period_rows : [];
  const compSeries = Array.isArray(claim.comparison_series) ? claim.comparison_series : [];
  const distRows = Array.isArray(claim.distribution_rows) ? claim.distribution_rows : [];
  const chartType = claim.chart_type || 'trend';

  const hasTrendData = periodRows.some((r) => r.value !== null && r.value !== undefined);
  const hasCompData = compSeries.length >= 2;
  const hasDistData = distRows.length >= 1;

  if (!hasTrendData && !hasCompData && !hasDistData) {
    return null;
  }

  const unitLabel = claim.unit_symbol || claim.unit_code || '';
  const sourceCaption = (claim.source_references || [])[0] || 'Official Verified Repository';

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-soft-olive">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{t('evidence.historicalVisualization', 'HISTORICAL EVIDENCE VISUALIZATION')} ({chartType.toUpperCase()})</span>
          </div>
          <h3 className="text-lg font-bold font-serif text-deep-olive mt-0.5">
            {td(claim.indicator_title || claim.claim_code)} {unitLabel ? `(${unitLabel})` : ''}
          </h3>
        </div>
        <span className="text-[10px] font-mono text-muted-grey">
          {t('evidence.missingPeriodsGap', 'Missing periods shown as gaps (never interpolated)')}
        </span>
      </div>

      <div className="h-[310px] w-full">
        {chartType === 'comparative' && hasCompData ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={compSeries} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
              <XAxis dataKey="period_label" tick={{ fontSize: 11, fill: themeColors.axisText }} />
              <YAxis tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: themeColors.axisText }} width={58} />
              <Tooltip
                contentStyle={{
                  backgroundColor: themeColors.tooltipBg,
                  borderColor: themeColors.tooltipBorder,
                  fontSize: '12px',
                  borderRadius: '12px',
                }}
                formatter={(v) => [Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }), unitLabel]}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Line
                type="monotone"
                dataKey="primary_value"
                name={compSeries[0]?.primary_label || claim.region_code}
                stroke="#3F4A30"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="comparison_value"
                name={compSeries[0]?.comparison_label || claim.parsed_comparison_region_code || 'Benchmark'}
                stroke="#B67E26"
                strokeWidth={2.2}
                strokeDasharray="5 3"
                dot={{ r: 3 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : chartType === 'distributional' && hasDistData ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={distRows} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
              <XAxis dataKey="period_label" tick={{ fontSize: 11, fill: themeColors.axisText }} />
              <YAxis tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: themeColors.axisText }} width={64} />
              <Tooltip
                contentStyle={{
                  backgroundColor: themeColors.tooltipBg,
                  borderColor: themeColors.tooltipBorder,
                  fontSize: '12px',
                  borderRadius: '12px',
                }}
                formatter={(v) => [Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }), unitLabel]}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="min_value" name={t('evidence.lowestReportingState', 'Lowest Reporting State')} fill="#A5B391" radius={[4, 4, 0, 0]} />
              <Bar dataKey="max_value" name={t('evidence.highestReportingState', 'Highest Reporting State')} fill="#3F4A30" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : chartType === 'continuous' ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={periodRows} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
              <XAxis dataKey="period_label" tick={{ fontSize: 11, fill: themeColors.axisText }} />
              <YAxis yAxisId="val" tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: themeColors.axisText }} width={58} />
              <YAxis yAxisId="chg" orientation="right" tickFormatter={fmtAxis} tick={{ fontSize: 10, fill: themeColors.axisText }} width={50} />
              <Tooltip
                contentStyle={{
                  backgroundColor: themeColors.tooltipBg,
                  borderColor: themeColors.tooltipBorder,
                  fontSize: '12px',
                  borderRadius: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <ReferenceLine yAxisId="chg" y={0} stroke="#888" strokeDasharray="3 3" />
              <Bar yAxisId="chg" dataKey="abs_change" name={`${t('evidence.periodChange', 'Period Change')} (${claim.change_unit_label || ''})`} barSize={22}>
                {periodRows.map((entry, idx) => (
                  <Cell
                    key={idx}
                    fill={
                      entry.abs_change === null || entry.abs_change === undefined
                        ? '#CBD5E1'
                        : entry.abs_change > 0
                          ? '#4D6B3C'
                          : '#B94A48'
                    }
                  />
                ))}
              </Bar>
              <Line
                yAxisId="val"
                type="monotone"
                dataKey="value"
                name={`${t('evidence.observedLevel', 'Observed Level')} (${unitLabel})`}
                stroke="#3F4A30"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={periodRows} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
              <XAxis dataKey="period_label" tick={{ fontSize: 11, fill: themeColors.axisText }} />
              <YAxis tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: themeColors.axisText }} width={58} />
              <Tooltip
                contentStyle={{
                  backgroundColor: themeColors.tooltipBg,
                  borderColor: themeColors.tooltipBorder,
                  fontSize: '12px',
                  borderRadius: '12px',
                }}
                formatter={(v) => [Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }), unitLabel]}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              {claim.threshold_min !== null && claim.threshold_min !== undefined && (
                <ReferenceLine
                  y={Number(claim.threshold_min)}
                  stroke="#B67E26"
                  strokeDasharray="4 4"
                  label={{ value: `${t('evidence.lower', 'Lower')} ${claim.threshold_min}%`, position: 'insideBottomLeft', fontSize: 10, fill: '#B67E26' }}
                />
              )}
              {claim.threshold_max !== null && claim.threshold_max !== undefined && (
                <ReferenceLine
                  y={Number(claim.threshold_max)}
                  stroke="#B94A48"
                  strokeDasharray="4 4"
                  label={{ value: `${t('evidence.ceiling', 'Ceiling')} ${claim.threshold_max}%`, position: 'insideTopLeft', fontSize: 10, fill: '#B94A48' }}
                />
              )}
              <Line
                type="monotone"
                dataKey="value"
                name={`${td(claim.indicator_title || claim.indicator_code)} (${unitLabel})`}
                stroke="#3F4A30"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="text-[11px] font-mono text-muted-grey pt-1 border-t border-soft-olive/60">
        {t('common.source', 'Source')}: {td(sourceCaption)} · {t('common.frequency', 'Frequency')}: {td(claim.frequency_code || 'Annual')}
      </div>
    </section>
  );
}

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Brush,
  ReferenceLine,
} from 'recharts';
import { Info } from 'lucide-react';
import useThemeColors from '../../hooks/useThemeColors';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatSeriesValue } from './comparisonPresets';

const COLOR_A = '#3F4A30'; // Deep forest olive (solid)
const COLOR_B = '#B67E26'; // Warm ochre-gold (distinct dashed contrast)

export default function ComparisonDualChart({ relationship, viewMode = 'actual', onChangeViewMode }) {
  const themeColors = useThemeColors();
  const { t } = useLanguage();

  const metaA = relationship?.indicator_a;
  const metaB = relationship?.indicator_b;
  const points = relationship?.aligned_points || [];
  const unitsDiffer = Boolean(relationship?.units_differ);

  const chartRows = useMemo(
    () =>
      points.map((p) => ({
        period: p.period_label,
        valueA: p.value_a,
        valueB: p.value_b,
        indexA: p.index_a,
        indexB: p.index_b,
        yoyA: p.yoy_a,
        yoyB: p.yoy_b,
        isMissingA: p.is_missing_a,
        isMissingB: p.is_missing_b,
      })),
    [points]
  );

  const missingGapCount = useMemo(
    () => chartRows.filter((r) => r.isMissingA || r.isMissingB).length,
    [chartRows]
  );

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    const row = payload[0]?.payload;
    if (!row) return null;

    return (
      <div className="bg-card/95 backdrop-blur-md border border-soft-olive p-3.5 rounded-xl shadow-lg text-xs font-mono space-y-2 max-w-[330px]">
        <div className="text-deep-olive font-bold pb-1 border-b border-soft-olive flex items-center justify-between gap-2">
          <span>{t('cards.periodLabel')} {label}</span>
          <span className="text-[10px] text-muted-grey">{relationship?.shared_frequency || ''}</span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-charcoal truncate" title={metaA?.title}>
              <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: COLOR_A }} />
              {metaA?.short_label}:
            </span>
            <span className="font-bold text-deep-olive shrink-0">
              {row.isMissingA
                ? 'Missing (NULL gap)'
                : viewMode === 'indexed' && row.indexA !== null
                  ? `${row.indexA.toFixed(2)} (idx)`
                  : formatSeriesValue(row.valueA, metaA?.unit_code, metaA?.unit_symbol)}
            </span>
          </div>
          {!row.isMissingA && (viewMode === 'indexed' || row.yoyA !== null) && (
            <div className="text-[10px] text-muted-grey text-right">
              {viewMode === 'indexed'
                ? `Actual: ${formatSeriesValue(row.valueA, metaA?.unit_code, metaA?.unit_symbol)}`
                : ''}
              {row.yoyA !== null
                ? `${viewMode === 'indexed' ? ' • ' : ''}YoY Δ: ${row.yoyA >= 0 ? '+' : ''}${row.yoyA.toFixed(2)}`
                : ''}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span className="text-charcoal truncate" title={metaB?.title}>
              <span className="inline-block w-2.5 h-0.5 mr-1.5 align-middle border-t-2 border-dashed" style={{ borderColor: COLOR_B }} />
              {metaB?.short_label}:
            </span>
            <span className="font-bold text-amber-900 shrink-0">
              {row.isMissingB
                ? 'Missing (NULL gap)'
                : viewMode === 'indexed' && row.indexB !== null
                  ? `${row.indexB.toFixed(2)} (idx)`
                  : formatSeriesValue(row.valueB, metaB?.unit_code, metaB?.unit_symbol)}
            </span>
          </div>
          {!row.isMissingB && (viewMode === 'indexed' || row.yoyB !== null) && (
            <div className="text-[10px] text-muted-grey text-right">
              {viewMode === 'indexed'
                ? `Actual: ${formatSeriesValue(row.valueB, metaB?.unit_code, metaB?.unit_symbol)}`
                : ''}
              {row.yoyB !== null
                ? `${viewMode === 'indexed' ? ' • ' : ''}YoY Δ: ${row.yoyB >= 0 ? '+' : ''}${row.yoyB.toFixed(2)}`
                : ''}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!relationship) return null;

  const isActualDual = viewMode === 'actual' && unitsDiffer;

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
        <div>
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            HISTORICAL CO-MOVEMENT VISUALIZATION • {relationship.region_name} ({relationship.region_code})
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
            {metaA?.short_label} vs {metaB?.short_label}
          </h2>
          <p className="text-xs font-mono text-muted-grey mt-0.5">
            {isActualDual
              ? `Dual Y-Axes (${metaA?.unit_symbol} left • ${metaB?.unit_symbol} right) — gaps reflect true missing observations`
              : viewMode === 'indexed'
                ? 'Indexed Movement (Common Start = 100) — measures proportional trajectory rather than absolute levels'
                : `Shared ${metaA?.unit_symbol} Scale — missing observations shown as explicit un-interpolated gaps`}
          </p>
        </div>

        {/* Viewing Mode Toggle: A. Actual Values vs B. Indexed Movement */}
        <div
          className="inline-flex rounded-xl border border-soft-olive bg-warm-white p-1 text-xs font-mono self-start md:self-auto"
          role="group"
          aria-label="Chart viewing mode"
        >
          <button
            type="button"
            onClick={() => onChangeViewMode?.('actual')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
              viewMode === 'actual'
                ? 'bg-olive-800 text-white shadow-2xs'
                : 'text-muted-grey hover:text-charcoal'
            }`}
          >
            A. Actual Values
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode?.('indexed')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
              viewMode === 'indexed'
                ? 'bg-olive-800 text-white shadow-2xs'
                : 'text-muted-grey hover:text-charcoal'
            }`}
          >
            B. Indexed (100)
          </button>
        </div>
      </div>

      {/* Indexing / Missing-Gap Clear Analytical Notes */}
      {viewMode === 'indexed' && (
        <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive text-xs font-sans text-charcoal flex items-start gap-2">
          <Info className="w-4 h-4 text-olive-700 shrink-0 mt-0.5" />
          <div>
            <strong className="font-mono text-[11px] uppercase text-olive-800 mr-1.5">
              Indexed Comparison (Relative Movement):
            </strong>
            <span>
              {relationship.index_methodology_note} Indexed charts show proportional change relative to the starting baseline, not absolute values.
            </span>
          </div>
        </div>
      )}

      {missingGapCount > 0 && viewMode === 'actual' && (
        <div className="p-2.5 px-3 rounded-xl bg-warm-white border border-soft-olive text-[11px] font-mono text-muted-grey flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-olive-700 shrink-0" />
          <span>
            {missingGapCount} period(s) in this window contain missing or quarantined observations and are shown as explicit line breaks (never zero-filled or interpolated).
          </span>
        </div>
      )}

      {chartRows.length === 0 ? (
        <div className="p-8 rounded-2xl border border-soft-olive bg-warm-white text-center text-xs font-mono text-muted-grey">
          {relationship.insufficiency_reason || 'No overlapping historical series available for the selected filter window.'}
        </div>
      ) : (
        <div className="w-full h-[410px] bg-warm-white rounded-2xl border border-soft-olive p-3 sm:p-4">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={chartRows} margin={{ top: 14, right: isActualDual ? 22 : 16, left: 14, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
              <XAxis
                dataKey="period"
                tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                minTickGap={22}
                tickMargin={6}
              />
              <YAxis
                yAxisId="left"
                width={82}
                tick={{ fill: COLOR_A, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                tickFormatter={(v) =>
                  viewMode === 'indexed'
                    ? Number(v).toFixed(0)
                    : Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })
                }
                label={
                  viewMode === 'actual'
                    ? {
                        value: metaA?.unit_symbol || '',
                        angle: -90,
                        position: 'insideLeft',
                        offset: 2,
                        style: { fill: COLOR_A, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }
                    : {
                        value: 'Index = 100',
                        angle: -90,
                        position: 'insideLeft',
                        offset: 2,
                        style: { fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }
                }
              />
              {isActualDual && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  width={82}
                  tick={{ fill: COLOR_B, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}
                  label={{
                    value: metaB?.unit_symbol || '',
                    angle: 90,
                    position: 'insideRight',
                    offset: 2,
                    style: { fill: COLOR_B, fontSize: 10, fontFamily: 'JetBrains Mono' },
                  }}
                />
              )}
              {viewMode === 'indexed' && (
                <ReferenceLine yAxisId="left" y={100} stroke={themeColors.axisStroke} strokeDasharray="4 4" />
              )}
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '6px' }} />

              <Line
                yAxisId="left"
                type="monotone"
                dataKey={viewMode === 'indexed' ? 'indexA' : 'valueA'}
                name={`${metaA?.short_label} (${viewMode === 'indexed' ? 'Index=100' : metaA?.unit_symbol})`}
                stroke={COLOR_A}
                strokeWidth={2.5}
                dot={{ r: 2.6, fill: COLOR_A }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
              <Line
                yAxisId={isActualDual ? 'right' : 'left'}
                type="monotone"
                dataKey={viewMode === 'indexed' ? 'indexB' : 'valueB'}
                name={`${metaB?.short_label} (${viewMode === 'indexed' ? 'Index=100' : metaB?.unit_symbol})`}
                stroke={COLOR_B}
                strokeWidth={2.3}
                strokeDasharray="6 3"
                dot={{ r: 2.4, fill: COLOR_B }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />

              {chartRows.length > 8 && (
                <Brush
                  dataKey="period"
                  height={22}
                  stroke="#687747"
                  fill="#F4F6EE"
                  travellerWidth={8}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  ComposedChart,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Brush,
  ReferenceLine,
} from 'recharts';
import { AlertTriangle, Info } from 'lucide-react';
import useThemeColors from '../../hooks/useThemeColors';
import { useLanguage } from '../../i18n/LanguageContext';

const COLOR_A = '#3F4A30';
const COLOR_B = '#B67E26';
const COLOR_REG = '#8C4A2D';

export default function TransmissionChartsPanel({ analysis }) {
  const themeColors = useThemeColors();
  const { t } = useLanguage();
  const [chartTab, setChartTab] = useState('timeseries'); // 'timeseries' | 'indexed' | 'scatter' | 'stability'

  const serA = analysis?.series_a;
  const serB = analysis?.series_b;
  const timeline = analysis?.timeline || [];
  const reg = analysis?.regression || {};
  const cross = analysis?.cross_correlations || [];
  const rolling = analysis?.rolling_correlations || [];

  const scatterData = useMemo(() => {
    const out = [];
    const lagK = analysis?.selected_lag || 0;
    const validRows = timeline.filter((pt) => pt.value_a !== null || pt.value_b !== null);
    for (let i = 0; i < validRows.length; i += 1) {
      const ti = i + lagK;
      if (ti < 0 || ti >= validRows.length) continue;
      const a = validRows[i];
      const b = validRows[ti];
      if (a.value_a !== null && b.value_b !== null) {
        out.push({
          period: lagK === 0 ? a.period_label : `${a.period_label} → ${b.period_label}`,
          x: a.value_a,
          y: b.value_b,
        });
      }
    }
    return out;
  }, [timeline, analysis?.selected_lag]);

  if (!analysis) return null;

  const isBlocked = analysis.status === 'INCOMPATIBLE_FREQUENCIES';
  const unitsDiffer = Boolean(analysis.units_differ);
  const gapCount = timeline.filter((p) => p.is_missing_a || p.is_missing_b).length;

  const unitLabelA =
    serA?.transform_applied === 'pct_change' || serA?.transform_applied === 'yoy_growth'
      ? '%'
      : serA?.transform_applied === 'index_100'
        ? 'Idx=100'
        : serA?.unit_symbol || '';
  const unitLabelB =
    serB?.transform_applied === 'pct_change' || serB?.transform_applied === 'yoy_growth'
      ? '%'
      : serB?.transform_applied === 'index_100'
        ? 'Idx=100'
        : serB?.unit_symbol || '';

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
        <div>
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            RELATIONSHIP VISUALIZATION • {analysis.region_name} ({analysis.region_code}) • {analysis.shared_frequency || 'Frequency Check'}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
            {serA?.short_label} vs {serB?.short_label}
          </h2>
          <p className="text-xs font-mono text-muted-grey mt-0.5">
            Paired N = {analysis.sample_size}
            {analysis.common_start_period && analysis.common_end_period
              ? ` (${analysis.common_start_period} to ${analysis.common_end_period})`
              : ''}
            {gapCount > 0 ? ` • ${gapCount} missing/leading gap(s) shown explicitly` : ''}
          </p>
        </div>

        {/* 4 Analytical Visualization Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-soft-olive bg-warm-white p-1 text-[11px] font-mono">
          {[
            { id: 'timeseries', label: `1. ${t('provenance.chartTimeSeries')}` },
            { id: 'indexed', label: `2. ${t('provenance.chartIndexed')}` },
            { id: 'scatter', label: `3. ${t('provenance.chartScatter')}` },
            { id: 'stability', label: `4. ${t('provenance.chartStability')}` },
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setChartTab(tabItem.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                chartTab === tabItem.id
                  ? 'bg-olive-800 text-white shadow-2xs'
                  : 'text-muted-grey hover:text-charcoal'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </div>

      {isBlocked || timeline.length === 0 ? (
        <div className="p-8 rounded-2xl border border-amber-300 bg-amber-50/70 text-center space-y-2">
          <div className="text-xs font-mono font-bold uppercase text-amber-950">
            {analysis.status} — Compatible Observations Required
          </div>
          <p className="text-xs font-sans text-amber-900 max-w-2xl mx-auto">
            {analysis.insufficiency_reason}
          </p>
        </div>
      ) : (
        <>
          {reg.spurious_regression_risk && (
            <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/80 text-xs text-amber-950 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{reg.stationarity_note}</span>
            </div>
          )}

          {/* TAB 1 & 2: TIME SERIES OR INDEXED=100 */}
          {(chartTab === 'timeseries' || chartTab === 'indexed') && (
            <div className="space-y-3">
              {chartTab === 'indexed' && (
                <div className="p-2.5 px-3 rounded-xl bg-pale-olive/60 border border-soft-olive text-xs font-sans text-charcoal flex items-center gap-2">
                  <Info className="w-4 h-4 text-olive-700 shrink-0" />
                  <span>
                    Indexed view anchors both series to 100 at their first overlapping observation in this window for proportional trajectory comparison (relative movement, not absolute magnitude).
                  </span>
                </div>
              )}
              <div className="w-full h-[395px] bg-warm-white rounded-2xl border border-soft-olive p-3 sm:p-4">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart
                    data={timeline}
                    margin={{ top: 14, right: chartTab === 'timeseries' && unitsDiffer ? 24 : 16, left: 16, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                    <XAxis
                      dataKey="period_label"
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      minTickGap={24}
                    />
                    <YAxis
                      yAxisId="left"
                      width={80}
                      tick={{ fill: COLOR_A, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) => Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}
                      label={{
                        value: chartTab === 'indexed' ? 'Index = 100' : unitLabelA,
                        angle: -90,
                        position: 'insideLeft',
                        style: { fill: COLOR_A, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }}
                    />
                    {chartTab === 'timeseries' && unitsDiffer && (
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        width={80}
                        tick={{ fill: COLOR_B, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                        tickFormatter={(v) => Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}
                        label={{
                          value: unitLabelB,
                          angle: 90,
                          position: 'insideRight',
                          style: { fill: COLOR_B, fontSize: 10, fontFamily: 'JetBrains Mono' },
                        }}
                      />
                    )}
                    {chartTab === 'indexed' && (
                      <ReferenceLine yAxisId="left" y={100} stroke={themeColors.axisStroke} strokeDasharray="4 4" />
                    )}
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0]?.payload;
                        if (!row) return null;
                        return (
                          <div className="bg-card/95 border border-soft-olive p-3 rounded-xl shadow-lg text-xs font-mono space-y-1">
                            <div className="font-bold text-deep-olive border-b border-soft-olive pb-1">
                              Period: {label}
                            </div>
                            <div className="text-deep-olive">
                              {serA?.short_label}:{' '}
                              <strong>
                                {row.value_a === null ? 'Missing (NULL)' : `${row.value_a.toFixed(2)} ${unitLabelA}`}
                              </strong>
                            </div>
                            <div className="text-amber-900">
                              {serB?.short_label}:{' '}
                              <strong>
                                {row.value_b === null ? 'Missing (NULL)' : `${row.value_b.toFixed(2)} ${unitLabelB}`}
                              </strong>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }} />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey={chartTab === 'indexed' ? 'index_a' : 'value_a'}
                      name={`${serA?.short_label} (${chartTab === 'indexed' ? 'Idx=100' : serA?.transform_label})`}
                      stroke={COLOR_A}
                      strokeWidth={2.3}
                      dot={timeline.length <= 45 ? { r: 2.3, fill: COLOR_A } : false}
                      connectNulls={false}
                    />
                    <Line
                      yAxisId={chartTab === 'timeseries' && unitsDiffer ? 'right' : 'left'}
                      type="monotone"
                      dataKey={chartTab === 'indexed' ? 'index_b' : 'value_b'}
                      name={`${serB?.short_label} (${chartTab === 'indexed' ? 'Idx=100' : serB?.transform_label})`}
                      stroke={COLOR_B}
                      strokeWidth={2.2}
                      strokeDasharray="6 3"
                      dot={timeline.length <= 45 ? { r: 2.2, fill: COLOR_B } : false}
                      connectNulls={false}
                    />
                    {timeline.length > 10 && (
                      <Brush dataKey="period_label" height={22} stroke="#687747" fill="#F4F6EE" travellerWidth={8} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 3: SCATTER PLOT + CONDITIONAL OLS LINE */}
          {chartTab === 'scatter' && (
            <div className="space-y-3">
              {!reg.ols_appropriate && (
                <div className="p-2.5 px-3 rounded-xl bg-warm-white border border-soft-olive text-xs font-sans text-muted-grey flex items-center gap-2">
                  <Info className="w-4 h-4 text-olive-700 shrink-0" />
                  <span>{reg.appropriateness_note}</span>
                </div>
              )}
              <div className="w-full h-[380px] bg-warm-white rounded-2xl border border-soft-olive p-3 sm:p-4">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ComposedChart margin={{ top: 14, right: 20, left: 16, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
                    <XAxis
                      type="number"
                      dataKey="x"
                      domain={['auto', 'auto']}
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      label={{
                        value: `${serA?.short_label} (${unitLabelA})`,
                        position: 'bottom',
                        offset: 2,
                        style: { fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      width={76}
                      domain={['auto', 'auto']}
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      label={{
                        value: `${serB?.short_label} (${unitLabelB})`,
                        angle: -90,
                        position: 'insideLeft',
                        style: { fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0]?.payload;
                        if (!d || d.x === undefined) return null;
                        return (
                          <div className="bg-card/95 border border-soft-olive p-3 rounded-xl shadow-md text-xs font-mono space-y-1">
                            {d.period && <div className="font-bold text-deep-olive border-b border-soft-olive pb-1">{d.period}</div>}
                            <div>A (X): <strong>{Number(d.x).toFixed(2)}</strong></div>
                            <div>B (Y): <strong>{Number(d.y !== undefined ? d.y : d.y_hat).toFixed(2)}</strong></div>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }} />
                    <Scatter name={`Paired Observations (N=${scatterData.length})`} data={scatterData} fill="#546237" fillOpacity={0.78} />
                    {reg.ols_appropriate && reg.line_points?.length === 2 && (
                      <Line
                        name={`OLS Fit (β=${reg.slope_beta}, R²=${reg.r_squared})`}
                        data={reg.line_points.map((pt) => ({ x: pt.x, y: pt.y_hat, y_hat: pt.y_hat }))}
                        dataKey="y_hat"
                        type="linear"
                        stroke={COLOR_REG}
                        strokeWidth={2.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 4: CROSS-CORRELATION LAG SPECTRUM & ROLLING STABILITY */}
          {chartTab === 'stability' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-warm-white rounded-2xl border border-soft-olive p-4 space-y-2">
                <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                  CROSS-CORRELATION ACROSS LAGS (−4 TO +4 PERIODS)
                </div>
                <div className="w-full h-[290px]">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={cross} margin={{ top: 10, right: 12, left: 6, bottom: 6 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                      <XAxis dataKey="lag_periods" tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                      <YAxis domain={[-1, 1]} width={46} tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                      <ReferenceLine y={0} stroke={themeColors.axisStroke} />
                      <Tooltip
                        formatter={(v) => (v !== null ? Number(v).toFixed(3) : 'Unavailable')}
                        labelFormatter={(l) => `Lag k = ${l >= 0 ? `+${l}` : l}`}
                      />
                      <Bar dataKey="pearson_r" name="Pearson r" fill="#546237" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-warm-white rounded-2xl border border-soft-olive p-4 space-y-2">
                <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                  ROLLING CORRELATION STABILITY {analysis.rolling_window_size ? `(${analysis.rolling_window_size}-PERIOD WINDOW)` : ''}
                </div>
                {rolling.length > 0 ? (
                  <div className="w-full h-[290px]">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <LineChart data={rolling} margin={{ top: 10, right: 12, left: 6, bottom: 6 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                        <XAxis dataKey="period_label" minTickGap={22} tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        <YAxis domain={[-1, 1]} width={46} tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                        <ReferenceLine y={0} stroke={themeColors.axisStroke} strokeDasharray="4 4" />
                        <Tooltip formatter={(v) => Number(v).toFixed(3)} />
                        <Line type="monotone" dataKey="rolling_r" name="Rolling r" stroke="#B67E26" strokeWidth={2.2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-[290px] flex items-center justify-center text-xs font-sans text-muted-grey text-center px-6">
                    {analysis.rolling_insufficiency_reason}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

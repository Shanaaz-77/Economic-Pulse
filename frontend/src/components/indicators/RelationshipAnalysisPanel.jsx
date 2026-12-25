import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  LineChart,
  Line,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { AlertTriangle, BarChart3, Clock, Info, TrendingUp } from 'lucide-react';
import useThemeColors from '../../hooks/useThemeColors';
import { formatSeriesValue } from './comparisonPresets';
import { useLanguage } from '../../i18n/LanguageContext';

function describeRelationshipPlainly(relationship, language = 'en') {
  const { pearson_r, spearman_rho, relationship_strength, trend_direction, sample_size, indicator_a, indicator_b } =
    relationship;
  const labelA = indicator_a?.short_label || 'Indicator A';
  const labelB = indicator_b?.short_label || 'Indicator B';
  if (pearson_r === null) {
    if (language === 'hi') return 'सह-गति का सारांश देने के लिए पर्याप्त युग्मित अवलोकन उपलब्ध नहीं हैं।';
    if (language === 'te') return 'సహ-చలనాన్ని సంగ్రహించడానికి తగినంత జత పరిశీలనలు లేవు.';
    return 'Insufficient paired observations to summarize co-movement.';
  }
  const rFixed = pearson_r.toFixed(3);
  if (language === 'hi') {
    const rankNote = spearman_rho !== null && Math.abs(pearson_r - spearman_rho) >= 0.18
      ? ` स्पीयरमैन सहसंबंध (ρ = ${spearman_rho.toFixed(3)}) पियर्सन r से अलग है, जो असामान्य अवधियों का संकेत देता है।`
      : '';
    return `${sample_size} सत्यापित अवधियों में ${labelA} और ${labelB} के बीच सांख्यिकीय संबंध (r = ${rFixed}) देखा गया।${rankNote} 0 के करीब मान दर्शाते हैं कि दोनों संकेतक अधिकांश समय स्वतंत्र रूप से बदलते हैं।`;
  }
  if (language === 'te') {
    const rankNote = spearman_rho !== null && Math.abs(pearson_r - spearman_rho) >= 0.18
      ? ` స్పియర్‌మన్ సహసంబంధం (ρ = ${spearman_rho.toFixed(3)}) పియర్సన్ r కంటే భిన్నంగా ఉంది.`
      : '';
    return `${sample_size} ధృవీకరించబడిన కాలావధులలో ${labelA} మరియు ${labelB} మధ్య గణాంక సంబంధం (r = ${rFixed}) కనిపించింది.${rankNote} 0 కి దగ్గరగా ఉన్న విలువలు రెండు సూచికలు స్వతంత్రంగా కదులుతాయని సూచిస్తాయి.`;
  }
  const dirLabel = trend_direction.replaceAll('_', ' ');
  const rankDiff = spearman_rho !== null ? Math.abs(pearson_r - spearman_rho) : 0;
  const rankNote =
    rankDiff >= 0.18
      ? ` Spearman rank correlation (ρ = ${spearman_rho.toFixed(3)}) differs notably from Pearson r, suggesting outlier episodes or non-linear threshold shifts.`
      : '';
  return `Across ${sample_size} overlapping verified periods, ${labelA} and ${labelB} exhibit a ${relationship_strength} ${dirLabel} linear association (r = ${rFixed}).${rankNote} Values near 0 mean both indicators move largely independently over the full sample, even if sharp short-term episodes diverge or align.`;
}

export default function RelationshipAnalysisPanel({ relationship }) {
  const themeColors = useThemeColors();
  const { language } = useLanguage();
  const metaA = relationship?.indicator_a;
  const metaB = relationship?.indicator_b;
  const aligned = relationship?.aligned_points || [];
  const lagged = relationship?.lagged_correlations || [];
  const rolling = relationship?.rolling_correlations || [];
  const rollingWin = relationship?.rolling_window_size;

  const scatterPoints = useMemo(
    () =>
      aligned
        .filter((p) => p.value_a !== null && p.value_b !== null)
        .map((p) => ({
          period: p.period_label,
          x: p.value_a,
          y: p.value_b,
        })),
    [aligned]
  );

  if (!relationship) return null;

  const canCorr = Boolean(relationship.can_compute_correlation);
  const sigReliable = Boolean(relationship.significance_reliable);

  const ScatterTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    const d = payload[0]?.payload;
    if (!d) return null;
    return (
      <div className="bg-card/95 border border-soft-olive p-3 rounded-xl shadow-md text-xs font-mono space-y-1">
        <div className="font-bold text-deep-olive border-b border-soft-olive pb-1">Period: {d.period}</div>
        <div>
          {metaA?.short_label}:{' '}
          <strong>{formatSeriesValue(d.x, metaA?.unit_code, metaA?.unit_symbol)}</strong>
        </div>
        <div>
          {metaB?.short_label}:{' '}
          <strong>{formatSeriesValue(d.y, metaB?.unit_code, metaB?.unit_symbol)}</strong>
        </div>
      </div>
    );
  };

  const RollingTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    const d = payload[0]?.payload;
    if (!d) return null;
    return (
      <div className="bg-card/95 border border-soft-olive p-3 rounded-xl shadow-md text-xs font-mono space-y-1">
        <div className="font-bold text-deep-olive border-b border-soft-olive pb-1">
          Window ending {d.period_label}
        </div>
        <div>
          {d.window_n}-period Rolling r: <strong>{d.rolling_r.toFixed(3)}</strong>
        </div>
      </div>
    );
  };

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-soft-olive">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>STATISTICAL RELATIONSHIP ANALYSIS</span>
          </div>
          <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
            Correlation, Lagged Timing &amp; Rolling Co-Movement
          </h3>
        </div>
        <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border border-soft-olive bg-pale-olive text-olive-800 self-start">
          Aligned N = {relationship.sample_size}
          {relationship.common_start_period && relationship.common_end_period
            ? ` (${relationship.common_start_period} – ${relationship.common_end_period})`
            : ''}
        </span>
      </div>

      {/* Mandatory Non-Causality Banner */}
      <div className="p-3.5 rounded-2xl border border-amber-300 bg-amber-50/75 text-xs text-amber-950 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="font-sans leading-snug font-medium">
          {relationship.causality_disclaimer ||
            'Correlation describes statistical association. It does not establish that one indicator causes changes in another.'}
        </p>
      </div>

      {!canCorr ? (
        <div className="p-5 rounded-2xl border border-soft-olive bg-warm-white space-y-2 text-xs">
          <div className="font-mono font-bold text-charcoal uppercase text-[11px]">
            Statistical Relationship Analysis Unavailable ({relationship.status})
          </div>
          <p className="font-sans text-muted-grey leading-relaxed">
            {relationship.insufficiency_reason ||
              'Insufficient aligned non-missing observations or incompatible frequencies prevent statistically valid correlation.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Metrics + Simple Explanation */}
            <div className="lg:col-span-5 space-y-3">
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                  <div className="text-[10px] text-muted-grey uppercase">Pearson Linear (r)</div>
                  <div className="text-xl font-bold text-deep-olive">
                    {relationship.pearson_r !== null ? relationship.pearson_r.toFixed(3) : 'N/A'}
                  </div>
                  <div className="text-[10px] text-muted-grey">
                    {sigReliable ? (
                      <>
                        p ={' '}
                        {relationship.pearson_p_value !== null
                          ? relationship.pearson_p_value < 0.0001
                            ? '< 0.0001'
                            : relationship.pearson_p_value.toFixed(4)
                          : 'N/A'}
                      </>
                    ) : (
                      'p withheld / low N'
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                  <div className="text-[10px] text-muted-grey uppercase">Spearman Rank (ρ)</div>
                  <div className="text-xl font-bold text-deep-olive">
                    {relationship.spearman_rho !== null ? relationship.spearman_rho.toFixed(3) : 'N/A'}
                  </div>
                  <div className="text-[10px] text-muted-grey">
                    {sigReliable ? (
                      <>
                        p ={' '}
                        {relationship.spearman_p_value !== null
                          ? relationship.spearman_p_value < 0.0001
                            ? '< 0.0001'
                            : relationship.spearman_p_value.toFixed(4)
                          : 'N/A'}
                      </>
                    ) : (
                      'p withheld / low N'
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                  <div className="text-[10px] text-muted-grey uppercase">Strength &amp; Direction</div>
                  <div className="text-sm font-bold text-charcoal capitalize">
                    {relationship.relationship_strength} {relationship.trend_direction.replaceAll('_', ' ')}
                  </div>
                  <div className="text-[10px] text-muted-grey">
                    Sample Size: N = {relationship.sample_size}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                  <div className="text-[10px] text-muted-grey uppercase">Same-Direction Moves</div>
                  <div className="text-sm font-bold text-charcoal">
                    {relationship.same_direction_pct !== null ? `${relationship.same_direction_pct}%` : 'N/A'}
                  </div>
                  <div className="text-[10px] text-muted-grey">
                    {relationship.common_start_period} – {relationship.common_end_period}
                  </div>
                </div>
              </div>

              {/* Plain-English Explanation */}
              <div className="p-3.5 rounded-2xl bg-pale-olive/55 border border-soft-olive text-xs font-sans text-charcoal space-y-1.5">
                <div className="text-[10px] font-mono font-bold uppercase text-olive-800 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-olive-700" />
                  <span>What These Statistics Mean</span>
                </div>
                <p className="leading-relaxed">{describeRelationshipPlainly(relationship, language)}</p>
                {relationship.significance_note && (
                  <p className="text-[11px] font-mono text-muted-grey pt-1 border-t border-soft-olive/60">
                    {relationship.significance_note}
                  </p>
                )}
              </div>
            </div>

            {/* Scatter Plot */}
            <div className="lg:col-span-7 bg-warm-white rounded-2xl border border-soft-olive p-3 sm:p-4 space-y-2">
              <div className="text-[10px] font-mono uppercase font-bold text-olive-800">
                ALIGNED SCATTER PLOT: {metaA?.short_label} (X) VS {metaB?.short_label} (Y)
              </div>
              <div className="w-full h-[290px]">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ScatterChart margin={{ top: 14, right: 18, left: 12, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name={metaA?.short_label}
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      label={{
                        value: `${metaA?.short_label} (${metaA?.unit_symbol})`,
                        position: 'bottom',
                        offset: 2,
                        style: { fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name={metaB?.short_label}
                      width={72}
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      label={{
                        value: metaB?.unit_symbol,
                        angle: -90,
                        position: 'insideLeft',
                        style: { fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }}
                    />
                    <ZAxis range={[45, 45]} />
                    <ReferenceLine y={0} stroke={themeColors.axisStroke} strokeDasharray="3 3" />
                    <Tooltip content={<ScatterTooltip />} cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter
                      name={`${metaA?.short_label} vs ${metaB?.short_label}`}
                      data={scatterPoints}
                      fill="#546237"
                      fillOpacity={0.82}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Lagged Correlation Exploration & Rolling Correlation Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-soft-olive">
            {/* Lagged Correlation Cards */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  <Clock className="w-3.5 h-3.5 text-olive-700" />
                  <span>LAGGED CORRELATION EXPLORATION (−2 TO +2 PERIODS)</span>
                </div>
              </div>
              <p className="text-[11px] font-sans text-muted-grey">
                Checks whether shifts in one series align with movements 1–2 periods earlier or later without skipping missing years. Temporal precedence suggests lead/lag timing, not causal proof.
              </p>
              <div className="space-y-2">
                {lagged.map((lag) => {
                  const isZero = lag.lag_periods === 0;
                  const barWidth = lag.pearson_r !== null ? Math.min(100, Math.round(Math.abs(lag.pearson_r) * 100)) : 0;
                  return (
                    <div
                      key={lag.lag_periods}
                      className={`p-2.5 rounded-xl border text-xs font-mono space-y-1 ${
                        isZero ? 'bg-pale-olive/60 border-olive-600' : 'bg-warm-white border-soft-olive'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-deep-olive truncate">{lag.lag_label}</span>
                        <span className="shrink-0 text-[11px] text-charcoal">
                          {lag.available ? (
                            <>
                              r = <strong>{lag.pearson_r.toFixed(3)}</strong> (N={lag.sample_size}
                              {sigReliable && lag.p_value !== null ? `, p=${lag.p_value.toFixed(3)}` : ''})
                            </>
                          ) : (
                            <span className="text-muted-grey">Unavailable (N={lag.sample_size})</span>
                          )}
                        </span>
                      </div>
                      {lag.available && (
                        <div className="w-full h-1.5 rounded-full bg-soft-olive/40 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${lag.pearson_r >= 0 ? 'bg-olive-700' : 'bg-amber-600'}`}
                            style={{ width: `${Math.max(4, barWidth)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rolling Correlation Over Time */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                <TrendingUp className="w-3.5 h-3.5 text-olive-700" />
                <span>
                  ROLLING CORRELATION STABILITY {rollingWin ? `(${rollingWin}-PERIOD WINDOW)` : ''}
                </span>
              </div>
              {rolling.length > 0 ? (
                <>
                  <p className="text-[11px] font-sans text-muted-grey">
                    Shows how the {rollingWin}-period moving correlation shifted across historical episodes rather than assuming a constant static relationship.
                  </p>
                  <div className="w-full h-[210px] bg-warm-white rounded-2xl border border-soft-olive p-3">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <LineChart data={rolling} margin={{ top: 8, right: 14, left: 6, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                        <XAxis
                          dataKey="period_label"
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          minTickGap={22}
                        />
                        <YAxis
                          domain={[-1, 1]}
                          ticks={[-1, -0.5, 0, 0.5, 1]}
                          width={46}
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                        />
                        <ReferenceLine y={0} stroke={themeColors.axisStroke} strokeDasharray="4 4" />
                        <Tooltip content={<RollingTooltip />} />
                        <Line
                          type="monotone"
                          dataKey="rolling_r"
                          stroke="#546237"
                          strokeWidth={2.2}
                          dot={false}
                          activeDot={{ r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white text-xs font-sans text-muted-grey leading-relaxed">
                  {relationship.rolling_insufficiency_reason ||
                    'Rolling window correlation requires at least 12 overlapping observations.'}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

import React, { useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import useThemeColors from '../../hooks/useThemeColors';

export default function InteractiveChart({
  data = [],
  dataKey = 'value',
  xAxisKey = 'period',
  baselineKey = 'baseline',
  unit = '%',
  chartType = 'area', // 'area' | 'line' | 'bar'
  color = '#687747',
  height = 320,
  showBaseline = true
}) {
  const [activeType, setActiveType] = useState(chartType);
  const themeColors = useThemeColors();

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card/95 backdrop-blur-md border border-soft-olive p-3 rounded-xl shadow-lg text-xs font-mono space-y-1">
          <div className="text-muted-grey font-bold text-[11px] pb-1 border-b border-soft-olive">
            Period: {label}
          </div>
          <div className="flex items-center justify-between gap-4 text-deep-olive font-bold">
            <span>Observed:</span>
            <span>{payload[0].value} {unit}</span>
          </div>
          {payload[1] && (
            <div className="flex items-center justify-between gap-4 text-muted-grey text-[10px]">
              <span>Baseline:</span>
              <span>{payload[1].value} {unit}</span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full flex flex-col space-y-3">
      {/* Chart Type Selector */}
      <div className="flex items-center justify-end space-x-1.5 text-xs font-mono">
        <button
          onClick={() => setActiveType('area')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
            activeType === 'area'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-pale-olive text-muted-grey hover:bg-light-olive hover:text-charcoal'
          }`}
        >
          Area
        </button>
        <button
          onClick={() => setActiveType('line')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
            activeType === 'line'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-pale-olive text-muted-grey hover:bg-light-olive hover:text-charcoal'
          }`}
        >
          Line
        </button>
        <button
          onClick={() => setActiveType('bar')}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
            activeType === 'bar'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-pale-olive text-muted-grey hover:bg-light-olive hover:text-charcoal'
          }`}
        >
          Bar
        </button>
      </div>

      {/* Chart Render Canvas */}
      <div className="w-full min-w-0 overflow-hidden relative" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {activeType === 'line' ? (
            <LineChart data={data} margin={{ top: 12, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
              <XAxis
                dataKey={xAxisKey}
                tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: themeColors.axisStroke }}
                tickLine={false}
              />
              <YAxis
                width={48}
                tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: themeColors.axisStroke }}
                tickLine={false}
                unit={unit}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey={dataKey}
                stroke={color}
                strokeWidth={2.5}
                dot={{ fill: themeColors.cardBg, stroke: color, strokeWidth: 2, r: 3.5 }}
                activeDot={{ r: 6, fill: color }}
              />
              {showBaseline && data[0]?.[baselineKey] !== undefined && (
                <Line
                  type="monotone"
                  dataKey={baselineKey}
                  stroke={themeColors.baselineStroke}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                />
              )}
            </LineChart>
          ) : activeType === 'bar' ? (
            <BarChart data={data} margin={{ top: 12, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
              <XAxis
                dataKey={xAxisKey}
                tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: themeColors.axisStroke }}
                tickLine={false}
              />
              <YAxis
                width={48}
                tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: themeColors.axisStroke }}
                tickLine={false}
                unit={unit}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} />
            </BarChart>
          ) : (
            <AreaChart data={data} margin={{ top: 12, right: 16, left: 8, bottom: 4 }}>
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
              <XAxis
                dataKey={xAxisKey}
                tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: themeColors.axisStroke }}
                tickLine={false}
              />
              <YAxis
                width={48}
                tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: themeColors.axisStroke }}
                tickLine={false}
                unit={unit}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey={dataKey}
                stroke={color}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#chartGradient)"
              />
              {showBaseline && data[0]?.[baselineKey] !== undefined && (
                <Line
                  type="monotone"
                  dataKey={baselineKey}
                  stroke={themeColors.baselineStroke}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                />
              )}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

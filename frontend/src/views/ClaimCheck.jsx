import React, { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import {
  FileCheck, Search, CheckCircle2, AlertCircle, ArrowRight,
  Microscope, ChevronDown, ChevronRight, HelpCircle
} from 'lucide-react';
import { CLAIMS_DATABASE } from '../data/claimsData';
import useThemeColors from '../hooks/useThemeColors';

const INVESTIGATION_STAGES = ['CLAIM', 'BREAK DOWN', 'COMPARE DATA', 'CHECK CONTEXT', 'EVIDENCE', 'INTERPRETATION'];

const getRatingConfig = (rating) => {
  if (rating?.includes('MISLEADING')) return {
    label: '⚠ MISLEADING WITHOUT CONTEXT',
    bg: '#FAF3E6',
    border: '#E8D2A8',
    color: '#8C531B',
    badgeBg: '#C87D32',
    badgeText: '#FFFFFF',
  };
  if (rating?.includes('PARTIALLY')) return {
    label: '🔍 PARTIALLY ACCURATE',
    bg: '#EFF3F6',
    border: '#D0DCE5',
    color: '#2E4C62',
    badgeBg: '#4A6B82',
    badgeText: '#FFFFFF',
  };
  if (rating?.includes('NEEDS CONTEXT')) return {
    label: 'ℹ NEEDS IMPORTANT CONTEXT',
    bg: '#F2F4EC',
    border: '#CBD3BD',
    color: '#414B32',
    badgeBg: '#687747',
    badgeText: '#FFFFFF',
  };
  return {
    label: '⚡ REQUIRES CAREFUL EXAMINATION',
    bg: '#FAF0EE',
    border: '#E5C5C2',
    color: '#7D2E2B',
    badgeBg: '#934844',
    badgeText: '#FFFFFF',
  };
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-soft-olive rounded-xl p-3 text-xs shadow-lg min-w-[180px]">
      <div className="text-[11px] font-mono text-muted-grey mb-1.5 border-b border-soft-olive pb-1">{label}</div>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between space-x-3 text-xs mb-0.5 font-mono">
          <span style={{ color: entry.color }} className="font-medium text-[11px]">{entry.name}</span>
          <span className="font-bold text-charcoal">{typeof entry.value === 'number' ? entry.value.toFixed(1) : entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function ClaimCheck({ setCurrentTab, evidenceMode }) {
  const [selectedClaimId, setSelectedClaimId] = useState('claim-1');
  const [investigationStage, setInvestigationStage] = useState(5);
  const [animating, setAnimating] = useState(false);

  const claimObj = CLAIMS_DATABASE.find(c => c.id === selectedClaimId) || CLAIMS_DATABASE[0];
  const ratingCfg = getRatingConfig(claimObj.rating);

  const handleClaimSelect = (id) => {
    setSelectedClaimId(id);
    setInvestigationStage(0);
    setAnimating(true);
    let stage = 0;
    const timer = setInterval(() => {
      stage++;
      setInvestigationStage(stage);
      if (stage >= INVESTIGATION_STAGES.length - 1) {
        clearInterval(timer);
        setAnimating(false);
      }
    }, 320);
  };

  return (
    <div className="space-y-6">
      {/* ── TOP EDITORIAL HEADER ── */}
      <div className="card-premium p-6 sm:p-8 bg-white border border-soft-olive relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-pale-olive rounded-full blur-3xl pointer-events-none opacity-60" />

        <div className="relative z-10 space-y-3">
          <div className="flex items-center space-x-2">
            <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
              SIGNATURE FEATURE — ECONOMIC EVIDENCE INVESTIGATION
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-serif font-bold text-deep-olive tracking-tight">
            Claim Verification
          </h1>

          <p className="text-muted-grey text-sm sm:text-base max-w-2xl leading-relaxed font-sans">
            Evaluates public macroeconomic assertions against empirical time-series data, economic concepts,
            and statistical nuances — strictly without partisan political scoring.
          </p>

          <div className="pt-2 flex items-center space-x-2 text-xs text-muted-grey">
            <Microscope className="w-4 h-4 text-olive-600 shrink-0" />
            <span className="font-sans">
              Does NOT rate political parties. Analyzes economic logic, measurement mechanisms, and evidence.
            </span>
          </div>
        </div>
      </div>

      {/* ── INVESTIGATION PIPELINE VISUALIZATION ── */}
      <div className="card-premium p-5 bg-white border border-soft-olive">
        <div className="section-label text-muted-grey mb-3.5">INVESTIGATION PIPELINE</div>
        <div className="flex items-center overflow-x-auto custom-scrollbar pb-2">
          {INVESTIGATION_STAGES.map((stage, idx) => (
            <React.Fragment key={stage}>
              <div
                className="flex flex-col items-center shrink-0"
                style={{ minWidth: '85px' }}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold font-mono transition-all ${
                    idx <= investigationStage
                      ? 'bg-olive-900 text-white shadow-xs'
                      : 'bg-pale-olive text-muted-grey'
                  }`}
                  style={idx === investigationStage && animating ? {
                    boxShadow: '0 0 0 4px rgba(104, 119, 71, 0.25)',
                  } : {}}
                >
                  {idx + 1}
                </div>
                <div
                  className={`text-[10px] font-mono text-center mt-2 leading-tight ${
                    idx <= investigationStage ? 'text-deep-olive font-bold' : 'text-muted-grey'
                  }`}
                  style={{ maxWidth: '75px' }}
                >
                  {stage}
                </div>
              </div>

              {idx < INVESTIGATION_STAGES.length - 1 && (
                <div
                  className="h-0.5 flex-1 mx-1 shrink-0 transition-all"
                  style={{
                    background: idx < investigationStage ? '#687747' : '#E1E5D8',
                    minWidth: '24px',
                  }}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* ── CLAIM SELECTOR CARDS ── */}
      <div className="card-premium p-6 space-y-4 bg-white border border-soft-olive">
        <div className="section-label text-muted-grey">SELECT AN ECONOMIC CLAIM TO INVESTIGATE</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {CLAIMS_DATABASE.map((c) => {
            const isSelected = c.id === selectedClaimId;
            return (
              <button
                key={c.id}
                onClick={() => handleClaimSelect(c.id)}
                className={`p-4 rounded-xl border text-left transition space-y-2.5 ${
                  isSelected
                    ? 'bg-pale-olive border-olive-600 ring-1 ring-olive-600/20 shadow-xs'
                    : 'bg-warm-white hover:bg-pale-olive border-soft-olive'
                }`}
                aria-pressed={isSelected}
              >
                <div className="section-label text-olive-700">
                  [{c.category}]
                </div>
                <div className="text-sm font-semibold font-serif text-deep-olive leading-snug">
                  "{c.claim}"
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="font-mono text-muted-grey text-[11px]">
                    Concept: {c.literacyKey}
                  </span>
                  <span className="font-bold text-olive-800 flex items-center space-x-1">
                    <span>Investigate</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── CLAIM EVALUATION RESULT PANEL ── */}
      <div className="card-premium overflow-hidden bg-white border border-soft-olive">
        {/* Claim Header Banner */}
        <div
          className="p-6 space-y-3 border-b"
          style={{
            background: ratingCfg.bg,
            borderColor: ratingCfg.border,
          }}
        >
          <div className="section-label text-muted-grey">CLAIM UNDER INVESTIGATION</div>
          <h3 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
            "{claimObj.claim}"
          </h3>
          <div className="flex items-center flex-wrap gap-3 pt-1">
            <span
              className="text-xs font-bold font-mono px-3 py-1.5 rounded-full shadow-2xs"
              style={{ background: ratingCfg.badgeBg, color: ratingCfg.badgeText }}
            >
              {ratingCfg.label}
            </span>
            {evidenceMode && (
              <span className="text-[11px] font-mono text-muted-grey">
                Category: {claimObj.category} • Concept: {claimObj.literacyKey}
              </span>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          {/* Dual Columns: WHAT THE DATA SHOW vs BUT THE DATA DO NOT IMPLY */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl p-5 space-y-2 bg-pale-olive/60 border border-soft-olive">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-olive-700" />
                <div className="section-label text-olive-800">WHAT THE DATA SHOW</div>
              </div>
              <p className="text-xs sm:text-sm text-charcoal leading-relaxed font-medium font-sans">
                {claimObj.whatDataSays}
              </p>
            </div>

            <div className="rounded-xl p-5 space-y-2 bg-[#FAF3E6] border border-[#E8D2A8]">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-accent-amber" />
                <div className="section-label text-[#8C531B]">BUT THE DATA DO NOT IMPLY</div>
              </div>
              <p className="text-xs sm:text-sm text-charcoal leading-relaxed font-medium font-sans">
                {claimObj.whatDataDoesNotImply}
              </p>
            </div>
          </div>

          {/* Economic Concept Breakdown */}
          <div className="rounded-2xl p-5 sm:p-6 bg-pale-olive border border-soft-olive space-y-2">
            <div className="section-label text-olive-800">
              ECONOMIC CONCEPT BREAKDOWN — {claimObj.literacyKey?.toUpperCase()}
            </div>
            <p className="text-xs sm:text-sm text-charcoal leading-relaxed font-sans">
              {claimObj.explanation}
            </p>
          </div>

          {/* Visual Evidence Chart */}
          {claimObj.chartData && (
            <div className="space-y-4 pt-2">
              <div className="section-label text-muted-grey">VISUAL EMPIRICAL EVIDENCE</div>
              <div className="p-5 rounded-2xl border border-soft-olive bg-warm-white">
                <p className="text-xs font-mono text-deep-olive font-bold mb-3">
                  INFLATION RATE VS ABSOLUTE PRICE LEVEL INDEX (2021–2026)
                </p>
                <div className="h-[260px] w-full min-w-0 overflow-hidden relative">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <LineChart data={claimObj.chartData} margin={{ top: 10, right: 35, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
                      <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#74786E', fontFamily: "'JetBrains Mono', monospace" }} />
                      <YAxis yAxisId="left" width={40} tick={{ fontSize: 10, fill: '#414B32' }} stroke="#414B32" />
                      <YAxis yAxisId="right" width={40} orientation="right" tick={{ fontSize: 10, fill: '#687747' }} stroke="#687747" />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '11px', fontFamily: "'JetBrains Mono', monospace", paddingTop: '12px' }} />
                      <Line yAxisId="left" type="monotone" dataKey="cpiLevel" name="Price Level Index (Rising)" stroke="#414B32" strokeWidth={2.5} dot={{ r: 3 }} />
                      <Line yAxisId="right" type="monotone" dataKey="inflationRate" name="Inflation Rate % (Falling)" stroke="#687747" strokeWidth={2.5} strokeDasharray="5 3" dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] text-muted-grey text-center mt-3 italic font-sans">
                  Notice that as the inflation rate (olive dashed) moderates from 6.7% to 4.5%, the absolute price level (dark olive line) continues rising from 155 to 192. Disinflation ≠ falling prices.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── NEXT STEP CTA ── */}
      <div className="card-premium p-6 sm:p-7 bg-pale-olive border border-soft-olive flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="section-label text-olive-700">NEXT IN THE EVIDENCE CHAIN</div>
          <h3 className="text-lg font-serif font-bold text-deep-olive mt-0.5">
            “Where in India are these dynamics happening across states?”
          </h3>
        </div>
        <button
          onClick={() => setCurrentTab('regional')}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-olive-900 hover:bg-olive-800 transition shrink-0 shadow-xs"
        >
          <span>Explore Regional Economy</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

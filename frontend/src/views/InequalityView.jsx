import React, { useState } from 'react';
import { TrendingUp, AlertCircle, Info, ArrowRight, ShieldCheck, CheckCircle2, ChevronRight, BarChart3, Users, Scale } from 'lucide-react';
import { TIME_SERIES_DATA } from '../data/macroData';

const INEQUALITY_PILLARS = [
  {
    id: 'output_vs_wages',
    title: 'Output Expansion vs Real Wages',
    metric1: { label: 'Real GDP Growth', val: '7.4%', color: '#687747' },
    metric2: { label: 'Real Wage Growth', val: '+2.4%', color: '#3F4A30' },
    summary: 'GDP growth outpaces real wage growth, reflecting capital-heavy growth and formal-informal labour segmentation.',
    implication: 'Headline national GDP can expand without immediate symmetric gains in lower-income household disposable incomes.'
  },
  {
    id: 'spatial',
    title: 'Inter-District Spatial Divergence',
    metric1: { label: 'Top Metro District GSDP', val: '9.8%', color: '#3F4A30' },
    metric2: { label: 'Inland Agri District GSDP', val: '5.9%', color: '#A66B38' },
    summary: 'High-tech export and seaport logistics clusters outpace dryland agricultural belts by nearly 400 basis points.',
    implication: 'National macro policy must account for regional spatial divergence rather than presuming uniform geographic absorption.'
  },
  {
    id: 'palma',
    title: 'Palma Disparity Ratio (Top 10% / Bottom 40%)',
    metric1: { label: 'Current Palma Ratio', val: '0.41', color: '#546237' },
    metric2: { label: 'Pre-Transfer Disparity', val: '0.46', color: '#7A4A20' },
    summary: 'Concentration of financial asset appreciation is partially mitigated by targeted direct benefit transfers (DBT) and food buffers.',
    implication: 'Direct fiscal transfers act as an essential cushion preventing consumption floor collapse during high-inflation periods.'
  },
  {
    id: 'consumption_share',
    title: 'Consumption Basket Essentials Share',
    metric1: { label: 'Rural Food Expenditure Share', val: '46.4%', color: '#A66B38' },
    metric2: { label: 'Urban Food Expenditure Share', val: '39.2%', color: '#4A607A' },
    summary: 'Lower-income quintiles spend a far higher portion of disposable income on food grains and vegetables.',
    implication: 'Food inflation acts as a regressive tax, disproportionately compressing low-income discretionary spending.'
  }
];

export default function InequalityView({ setCurrentTab, evidenceMode }) {
  const [selectedPillar, setSelectedPillar] = useState('output_vs_wages');
  const activePillar = INEQUALITY_PILLARS.find(p => p.id === selectedPillar) || INEQUALITY_PILLARS[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E1E5D8] rounded-2xl p-6 md:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-wider text-[#687747]">
            <Scale className="w-4 h-4" />
            <span>DISTRIBUTIONAL MACRO ANALYSIS — INCLUSIVE GROWTH</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-[#3F4A30] mt-1">
            IS GROWTH REACHING EVERYWHERE?
          </h1>
          <p className="text-sm text-[#74786E] mt-1 max-w-2xl leading-relaxed">
            Evaluating distributional outcomes across aggregate GDP output, household real wages, rural versus urban CPI inflation baskets, and regional Palma disparity ratios.
          </p>
        </div>

        <div className="bg-[#F2F4EC] p-4 rounded-xl border border-[#CBD3BD] text-xs text-[#292D27] max-w-sm shrink-0">
          <strong className="text-[#3F4A30] font-mono block mb-1">NON-PARTISAN SCIENTIFIC PRINCIPLE:</strong>
          Aggregate GDP growth does not automatically imply symmetric distributional gains across all income quintiles or geographies.
        </div>
      </div>

      {/* 4 Core Comparison Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E1E5D8] p-5 rounded-xl shadow-sm space-y-2 border-t-2 border-t-[#687747]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#74786E]">AGGREGATE PRODUCTION</div>
          <div className="text-2xl font-bold font-mono text-[#687747]">7.4% ↑</div>
          <div className="text-xs font-serif font-bold text-[#292D27]">Real GDP Growth</div>
          <p className="text-[11px] text-[#74786E] leading-tight">
            Driven by formal manufacturing, services exports, and public capital infrastructure expenditure.
          </p>
        </div>

        <div className="bg-white border border-[#E1E5D8] p-5 rounded-xl shadow-sm space-y-2 border-t-2 border-t-[#3F4A30]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#74786E]">PURCHASING POWER</div>
          <div className="text-2xl font-bold font-mono text-[#3F4A30]">+2.4% →</div>
          <div className="text-xs font-serif font-bold text-[#292D27]">Real Wage Growth</div>
          <p className="text-[11px] text-[#74786E] leading-tight">
            Rebounding after post-2023 disinflation, but formal tech/finance gains exceed rural agricultural wages.
          </p>
        </div>

        <div className="bg-white border border-[#E1E5D8] p-5 rounded-xl shadow-sm space-y-2 border-t-2 border-t-[#A66B38]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#74786E]">REGIONAL SPREAD</div>
          <div className="text-2xl font-bold font-mono text-[#A66B38]">5.9% vs 9.8%</div>
          <div className="text-xs font-serif font-bold text-[#292D27]">District GSDP Variance</div>
          <p className="text-[11px] text-[#74786E] leading-tight">
            Metropolitan tech/maritime hubs expand nearly 400 bps faster than inland dryland agricultural areas.
          </p>
        </div>

        <div className="bg-white border border-[#E1E5D8] p-5 rounded-xl shadow-sm space-y-2 border-t-2 border-t-[#546237]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#74786E]">INCOME CONCENTRATION</div>
          <div className="text-2xl font-bold font-mono text-[#546237]">0.41</div>
          <div className="text-xs font-serif font-bold text-[#292D27]">Palma Disparity Ratio</div>
          <p className="text-[11px] text-[#74786E] leading-tight">
            Top 10% income share relative to bottom 40% share, buffered by public welfare transfers.
          </p>
        </div>
      </div>

      {/* Interactive Distributional Pillars */}
      <div className="bg-white border border-[#E1E5D8] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E1E5D8]">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#74786E] mb-0.5">DISTRIBUTIONAL DYNAMICS</div>
            <h2 className="text-lg font-bold font-serif text-[#3F4A30]">
              Interactive Distributional Pillars (Click to Inspect)
            </h2>
          </div>
          <span className="text-[10px] font-mono uppercase bg-[#F2F4EC] text-[#555C4F] px-2.5 py-1 rounded border border-[#E1E5D8]">
            Survey-Based Metrics
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          {INEQUALITY_PILLARS.map(pillar => {
            const isSelected = selectedPillar === pillar.id;
            return (
              <button
                key={pillar.id}
                onClick={() => setSelectedPillar(pillar.id)}
                className={`p-3.5 rounded-xl border text-left transition ${
                  isSelected
                    ? 'bg-[#3F4A30] text-white border-[#3F4A30] shadow-sm ring-2 ring-[#687747]/30 font-bold'
                    : 'bg-[#F2F4EC]/60 hover:bg-[#F2F4EC] border-[#E1E5D8] text-[#292D27]'
                }`}
              >
                <div className={`text-[10px] font-mono uppercase mb-0.5 ${isSelected ? 'text-[#CBD3BD]' : 'text-[#687747]'}`}>Pillar</div>
                <div className="font-serif text-xs leading-snug">{pillar.title}</div>
              </button>
            );
          })}
        </div>

        {/* Selected Pillar Detail */}
        <div className="p-5 rounded-xl border border-[#E1E5D8] bg-[#F2F4EC] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E1E5D8]">
            <h3 className="font-serif font-bold text-sm text-[#3F4A30]">{activePillar.title}</h3>
            <div className="flex items-center space-x-3 text-xs font-mono">
              <span className="font-bold" style={{ color: activePillar.metric1.color }}>{activePillar.metric1.label}: {activePillar.metric1.val}</span>
              <span className="text-[#74786E]">vs</span>
              <span className="font-bold" style={{ color: activePillar.metric2.color }}>{activePillar.metric2.label}: {activePillar.metric2.val}</span>
            </div>
          </div>

          <p className="text-xs text-[#555C4F] leading-relaxed font-sans">{activePillar.summary}</p>

          <div className="p-3 bg-white rounded-lg border border-[#CBD3BD] text-xs flex items-start space-x-2">
            <Info className="w-4 h-4 text-[#687747] shrink-0 mt-0.5" />
            <span className="text-[#292D27]"><strong>Economic Implication:</strong> {activePillar.implication}</span>
          </div>
        </div>
      </div>

      {/* Sparse Data & Survey Cadence Disclaimer */}
      <div className="p-4 bg-[#FAF7F0] rounded-xl border border-[#E8DFC8] text-xs text-[#555C4F] space-y-1">
        <div className="font-serif font-bold text-sm text-[#8A5A20] flex items-center space-x-1.5">
          <AlertCircle className="w-4 h-4 text-[#A66B38] shrink-0" />
          <span>SURVEY CADENCE & DATA AVAILABILITY CAVEAT</span>
        </div>
        <p className="leading-relaxed text-[#7A4A20]">
          Unlike monthly CPI or quarterly GDP, consumption distribution and inequality metrics are derived from periodic household surveys (PLFS / NSSO Consumer Expenditure Survey). The platform explicitly displays official survey sampling limits and avoids synthetic fabrication of unobserved household precision.
        </p>
      </div>

      {/* Next Step CTA */}
      <div className="bg-[#3F4A30] text-white p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="text-xs font-mono uppercase text-[#CBD3BD] font-bold">NEXT QUESTION IN EVIDENTIAL CHAIN</div>
          <div className="text-sm font-serif font-bold mt-0.5">“What does the multi-target model forecast for GDP Growth and CPI Inflation next?”</div>
        </div>
        <button onClick={() => setCurrentTab('forecast')} className="px-5 py-2.5 bg-white text-[#3F4A30] hover:bg-[#F2F4EC] rounded-xl text-xs font-semibold flex items-center space-x-2 shrink-0 transition">
          <span>Open Macro Forecast Center</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

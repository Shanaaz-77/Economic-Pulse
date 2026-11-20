import React, { useState } from 'react';
import {
  MapPin, Globe, TrendingUp, BarChart3, Users, Factory,
  Wheat, Building, ChevronRight, Layers, Info, BookOpen,
  ShieldAlert, Scale, ExternalLink
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { REGIONAL_DATA } from '../../data/regionalData';
import IndiaStateMap from '../../components/maps/IndiaStateMap';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { DisclosureAccordion, ResearchNote } from '../../components/common/ProgressiveDisclosure';
import useThemeColors from '../../hooks/useThemeColors';

const METRIC_OPTIONS = [
  { id: 'gsdpGrowth', name: 'Real GSDP Growth (% YoY)', unit: '%' },
  { id: 'perCapitaIncome', name: 'Per-Capita Income (₹ Lakhs)', unit: '₹ L' },
  { id: 'unemployment', name: 'Unemployment Rate (%)', unit: '%' },
  { id: 'industryShare', name: 'Industrial Output Share (%)', unit: '%' },
  { id: 'agriShare', name: 'Agricultural Output Share (%)', unit: '%' },
  { id: 'infraIndex', name: 'Infrastructure Score (out of 100)', unit: '/100' },
  { id: 'population', name: 'Population (Crores)', unit: 'Cr' }
];

export default function RegionalAnalysisPage({ evidenceMode = false }) {
  const themeColors = useThemeColors();
  const [selectedStateId, setSelectedStateId] = useState('mh'); // Default to Maharashtra
  const [activeMetric, setActiveMetric] = useState('gsdpGrowth');

  const selectedState = REGIONAL_DATA.states.find(s => s.id === selectedStateId) || REGIONAL_DATA.states[0];
  const national = REGIONAL_DATA.national;

  // Comparison data for top 8 states by selected metric
  const comparisonData = REGIONAL_DATA.states
    .map(s => ({
      name: s.code,
      fullName: s.name,
      value: s[activeMetric] ?? s.gsdpGrowth
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <MapPin className="w-3.5 h-3.5" />
            <span>MODULE 7: REGIONAL ECONOMIC ANALYSIS & GEOGRAPHIC CONVERGENCE</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            State-Level Growth, Industrial Clusters & Inequality
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Interactive geographical convergence intelligence across 28 Indian states & UTs with authentic Survey of India vector boundaries and district clusters.
          </p>
        </div>

        <DemoDataBadge inline note="Directorates of Economics & Statistics (DES) / MoSPI." />
      </div>

      {/* ── Metric Switcher Toolbar ── */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
          SELECT CHOROPLETH HEATMAP METRIC
        </div>
        <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
          {METRIC_OPTIONS.map(m => (
            <button
              key={m.id}
              onClick={() => setActiveMetric(m.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition whitespace-nowrap ${
                activeMetric === m.id
                  ? 'bg-olive-800 text-white shadow-2xs'
                  : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>
      </div>

      {/* ── Main Regional Analysis Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Interactive India SVG Map (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <IndiaStateMap
            selectedStateId={selectedStateId}
            onSelectState={(id) => setSelectedStateId(id)}
            selectedMetric={activeMetric}
          />

          {/* Regional Inequality Snapshot Card */}
          <div className="bg-white rounded-2xl border border-soft-olive p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-soft-olive">
              <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
                REGIONAL INEQUALITY & DISPARITY INDICATORS
              </span>
              <Layers className="w-3.5 h-3.5 text-olive-600" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">INTER-STATE GINI</div>
                <div className="font-bold text-charcoal mt-1 text-base">0.35</div>
                <div className="text-[10px] text-olive-800 mt-0.5">Moderate spatial dispersion</div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">TOP-VS-BOTTOM RATIO</div>
                <div className="font-bold text-charcoal mt-1 text-base">5.4x</div>
                <div className="text-[10px] text-muted-grey mt-0.5">PCI Telangana vs Bihar</div>
              </div>
            </div>

            <p className="text-xs text-muted-grey font-sans leading-relaxed pt-1">
              {REGIONAL_DATA.inequalityMetrics.commentary}
            </p>
          </div>
        </div>

        {/* Right Column: Selected State Dossier & Progressive Dossiers (6 cols) */}
        <div className="lg:col-span-6 space-y-5">
          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 1: EXECUTIVE STATE DOSSIER (DEFAULT) ──────────── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            {/* State Dossier Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                    {selectedState.zone} Region • {selectedState.code}
                  </span>
                  <span className="text-xs font-mono text-muted-grey">Capital: {selectedState.capital}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
                  {selectedState.name}
                </h2>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <div className="text-2xl font-bold font-display text-charcoal">
                  {selectedState.gsdp}
                </div>
                <span className="inline-block text-xs font-mono font-bold text-olive-800 bg-pale-olive px-2.5 py-0.5 rounded border border-soft-olive mt-1">
                  +{selectedState.gsdpGrowth}% Real GSDP
                </span>
              </div>
            </div>

            {/* Key State Economic Indicator Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">PER-CAPITA INCOME</div>
                <div className="font-bold text-charcoal mt-0.5">₹{selectedState.perCapitaIncome} L</div>
                <div className="text-[9px] text-muted-grey">Nat: ₹2.14L</div>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">UNEMPLOYMENT</div>
                <div className="font-bold text-charcoal mt-0.5">{selectedState.unemployment}%</div>
                <div className="text-[9px] text-muted-grey">Nat: 5.3%</div>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">POPULATION</div>
                <div className="font-bold text-charcoal mt-0.5">{selectedState.population} Cr</div>
                <div className="text-[9px] text-muted-grey">Lit: {selectedState.literacyRate}%</div>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">INFRA SCORE</div>
                <div className="font-bold text-olive-800 mt-0.5">{selectedState.infraIndex}/100</div>
                <div className="text-[9px] text-muted-grey">Nat: 72.4</div>
              </div>
            </div>

            {/* Sector Shares Decomposition */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center justify-between">
                <span>GSDP SECTOR SHARE COMPOSITION</span>
                <span className="text-muted-grey font-normal text-[10px]">Agri | Industry | Services</span>
              </div>
              <div className="w-full h-3 rounded-full bg-pale-olive overflow-hidden flex border border-soft-olive">
                <div style={{ width: `${selectedState.agriShare}%` }} className="bg-[#CBD3BD]" title={`Agriculture: ${selectedState.agriShare}%`} />
                <div style={{ width: `${selectedState.industryShare}%` }} className="bg-[#7D8D5C]" title={`Industry: ${selectedState.industryShare}%`} />
                <div style={{ width: `${selectedState.servicesShare}%` }} className="bg-[#3F4A30]" title={`Services: ${selectedState.servicesShare}%`} />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-muted-grey">
                <span>Agri: <strong>{selectedState.agriShare}%</strong></span>
                <span>Industry: <strong>{selectedState.industryShare}%</strong></span>
                <span>Services: <strong>{selectedState.servicesShare}%</strong></span>
              </div>
            </div>

            {/* 5-Year Historical GSDP Growth vs National Benchmark */}
            <div className="space-y-2 pt-2">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
                5-YEAR GSDP GROWTH TRAJECTORY VS. NATIONAL BENCHMARK
              </div>
              <div className="w-full min-w-0 overflow-hidden h-[190px] bg-pale-olive/20 rounded-2xl border border-soft-olive p-2 relative">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={selectedState.historicalGrowth} margin={{ top: 10, right: 15, bottom: 0, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                    <XAxis dataKey="year" tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                    <YAxis width={45} tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} unit="%" />
                    <Tooltip />
                    <Line type="monotone" name={`${selectedState.name} Growth`} dataKey="growth" stroke="#687747" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Key District Clusters */}
            {selectedState.districts && (
              <div className="space-y-2.5 pt-2">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  PROMINENT DISTRICT CLUSTERS & ECONOMIC NODES
                </div>
                <div className="space-y-2">
                  {selectedState.districts.map((dist, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-pale-olive/50 border border-soft-olive text-xs">
                      <div className="flex items-center justify-between font-bold text-charcoal font-serif">
                        <span>{dist.name}</span>
                        <span className="font-mono text-olive-800 font-semibold">{dist.gsdp}</span>
                      </div>
                      <div className="text-[11px] text-muted-grey mt-0.5 font-sans">
                        {dist.focus}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (PROGRESSIVE) ──── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Explore Detailed Economic Analysis & Spatial Convergence Dynamics"
            subtitle="7-part sub-national research breakdown: coastal trade premiums, agglomeration clusters, and regional divergence."
            icon={BookOpen}
            badge="Layer 2 Analysis"
            badgeColor="olive"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-sans">
              {/* Question 1 & 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    1. SPATIAL ECONOMIC TRAJECTORY
                  </span>
                  <p className="text-charcoal leading-relaxed text-[11px]">
                    {selectedState.name} expands at a real GSDP rate of <strong>+{selectedState.gsdpGrowth}%</strong> YoY, with per-capita income at <strong>₹{selectedState.perCapitaIncome} Lakhs</strong> (National benchmark: ₹2.14L).
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    2. SUB-NATIONAL GSDP MEASUREMENT
                  </span>
                  <p className="text-muted-grey leading-relaxed text-[11px]">
                    GSDP measures gross monetary value added across primary (agriculture), secondary (industry), and tertiary (services) sectors within state administrative borders at constant 2011-12 prices.
                  </p>
                </div>
              </div>

              {/* Question 3 & 4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    3. WHY REGIONAL CONVERGENCE MATTERS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Widening inter-state divergence strains federal tax devolution, distorts internal labor migration flows, and creates severe spatial inequality in public healthcare and educational infrastructure.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    4. PRIMARY DIVERGENCE DRIVERS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Peninsular states account for &gt;68% of merchandise exports and &gt;72% of FDI due to natural deep-water ports, superior power reliability, and established industrial vendor ecosystems.
                  </p>
                </div>
              </div>

              {/* Question 5 & 6 */}
              <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1.5">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  5 & 6. URBAN AGGLOMERATION & HISTORICAL PRECEDENT
                </span>
                <p className="text-muted-grey text-[11px] leading-relaxed">
                  Economic output in leading states is hyper-concentrated in tier-1 metropolitan clusters (MMR and Pune in Maharashtra; Bengaluru and Mysuru in Karnataka; Chennai and Coimbatore in Tamil Nadu). Historical evidence from federal economies (USA, Germany, China) demonstrates that without targeted logistical corridors, market forces naturally cluster capital in coastal metropolises.
                </p>
              </div>

              {/* Question 7 */}
              <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  7. POLICY IMPLICATIONS FOR INLAND STATES
                </span>
                <p className="text-charcoal leading-relaxed text-[11px]">
                  Requires aggressive development of Dedicated Freight Corridors (DFCs), multimodal logistics parks, and power sector tariff rationalization to offset geographical inland transport penalties.
                </p>
              </div>
            </div>
          </DisclosureAccordion>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: STATISTICAL HARMONIZATION & PROVENANCE ─────── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="DES Data Harmonization, Finance Commission & Base Years"
            subtitle="Inspect state statistical reporting variations and vertical/horizontal fiscal transfer formulas."
            icon={ShieldAlert}
            badge="Layer 3 Methodology"
            badgeColor="gold"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-mono">
              <div className="bg-card p-4 rounded-xl border border-callout-amber-border space-y-2">
                <span className="text-[10px] font-bold text-callout-amber-text uppercase tracking-wider">
                  FINANCE COMMISSION HORIZONTAL TAX DEVOLUTION WEIGHTS
                </span>
                <p className="text-charcoal font-sans text-xs leading-relaxed">
                  Central net tax proceeds are distributed among states using an equity-efficiency formula:
                  Income Distance (45%), Population 2011 (15%), Geographic Area (15%), Forest & Ecology (10%), Demographic Performance (12.5%), and Tax Effort (2.5%).
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-muted-grey">Primary Source:</span>
                  <div className="font-bold text-charcoal mt-0.5">Directorates of Economics & Statistics (DES)</div>
                </div>
                <div>
                  <span className="text-muted-grey">GSDP Base Year:</span>
                  <div className="font-bold text-charcoal mt-0.5">2011-12 Series (Harmonized by MoSPI)</div>
                </div>
                <div>
                  <span className="text-muted-grey">Boundary Standard:</span>
                  <div className="font-bold text-charcoal mt-0.5">Survey of India (37 States & UTs)</div>
                </div>
                <div>
                  <span className="text-muted-grey">Epistemic Status:</span>
                  <div className="font-bold text-olive-800 mt-0.5">Official Sub-National Accounts</div>
                </div>
              </div>
            </div>
          </DisclosureAccordion>
        </div>
      </div>
    </div>
  );
}

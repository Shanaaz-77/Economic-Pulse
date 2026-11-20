import React, { useState } from 'react';
import {
  FileCheck, Search, CheckCircle2, AlertCircle, ArrowRight,
  ShieldCheck, Database, RefreshCw, Layers, FileText, ChevronRight,
  HelpCircle, ExternalLink, Activity, Sparkles, Scale, BookOpen,
  ShieldAlert, GitBranch
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';
import { CLAIMS_DATABASE } from '../../data/claimsData';
import { DATA_METADATA_TABLE } from '../../data/modelMetrics';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { DisclosureAccordion, ResearchNote } from '../../components/common/ProgressiveDisclosure';
import useThemeColors from '../../hooks/useThemeColors';

const PIPELINE_STAGES = [
  {
    id: 'ingestion',
    step: '1',
    name: 'DATA INGESTION',
    title: 'Automated API Ingestion & Webhook Harvester',
    desc: 'Automated ingestion pipeline pulling directly from official statistical agency endpoints (MoSPI, RBI, SEBI, CGA).',
    details: 'Every observation is stamped with source URL, raw document hash, and UTC arrival timestamp.'
  },
  {
    id: 'validation',
    step: '2',
    name: 'ANOMALY TESTING',
    title: 'Statistical Validation & Outlier Boundaries',
    desc: 'Sanity checks against historical statistical bounds and structural schema constraints.',
    details: 'Z-score check against 10-year rolling variance bounds (|Z| > 3.5 flags manual inspection) and vintage diffing.'
  },
  {
    id: 'harmonisation',
    step: '3',
    name: 'HARMONISATION',
    title: 'Frequency Alignment & Historical Splicing',
    desc: 'Standardizing disparate time frequencies and historical base-year splicing (2004-05 to 2011-12 base).',
    details: 'Geometric link factors applied with explicit missing/unobserved data flags; zero synthetic fabrication.'
  },
  {
    id: 'features',
    step: '4',
    name: 'FEATURE PURGING',
    title: 'Purged Lag Calculation & Real Spreads',
    desc: 'Feature engineering strictly calculated on historical embargoed vintages to prevent future data leakage.',
    details: 'Calculates real wage spread, real policy rate (Repo minus Core CPI), and REER index movements.'
  }
];

export default function EvidenceRoomPage({ evidenceMode = false }) {
  const themeColors = useThemeColors();
  const [selectedClaimId, setSelectedClaimId] = useState('claim-1');
  const [searchQuery, setSearchQuery] = useState('');

  const activeClaim = CLAIMS_DATABASE.find(c => c.id === selectedClaimId) || CLAIMS_DATABASE[0];

  const filteredClaims = CLAIMS_DATABASE.filter(c =>
    c.claim.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.summary.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getRatingBadge = (rating) => {
    if (rating?.includes('MISLEADING')) {
      return {
        label: 'MISLEADING / NEEDS CONTEXT',
        badgeClass: 'bg-callout-amber-bg text-callout-amber-text border-callout-amber-border'
      };
    }
    if (rating?.includes('PARTIALLY')) {
      return {
        label: 'PARTIALLY ACCURATE',
        badgeClass: 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
      };
    }
    if (rating?.includes('NEEDS CONTEXT')) {
      return {
        label: 'NEEDS IMPORTANT CONTEXT',
        badgeClass: 'bg-pale-olive text-olive-800 border-olive-300'
      };
    }
    return {
      label: 'REQUIRES CAREFUL EXAMINATION',
      badgeClass: 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800'
    };
  };

  const ratingInfo = getRatingBadge(activeClaim.rating);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <FileCheck className="w-3.5 h-3.5" />
            <span>MODULE 4: EVIDENCE ROOM — FACT-CHECKS, VERIFICATION & DATA PIPELINE</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Empirical Claim Verification & Data Pipeline Audit
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Scrutinize public economic claims against verified official time series, audit data provenance, and dismantle misleading statistical narratives.
          </p>
        </div>

        <DemoDataBadge inline note="Based on verified official longitudinal time series." />
      </div>

      {/* ── Search Claims Bar ── */}
      <div className="bg-white p-3.5 rounded-2xl border border-soft-olive shadow-2xs flex items-center justify-between">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search claims by keyword (inflation, GDP, capex, wages)..."
            className="w-full text-xs bg-pale-olive/60 border border-soft-olive rounded-xl pl-9 pr-3 py-2 outline-none focus:border-olive-600 font-sans"
          />
        </div>
        <div className="text-[11px] font-mono text-muted-grey hidden sm:block">
          Showing {filteredClaims.length} of {CLAIMS_DATABASE.length} Registry Claims
        </div>
      </div>

      {/* ── Main Two-Column Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Claims Directory (5 cols) */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[780px] overflow-y-auto custom-scrollbar pr-1">
          <div className="text-[11px] font-mono text-muted-grey px-1 flex items-center justify-between">
            <span>REGISTERED ECONOMIC CLAIMS</span>
            <span>CLICK TO SCRUTINIZE</span>
          </div>

          {filteredClaims.map(claim => {
            const isSelected = selectedClaimId === claim.id;
            const badge = getRatingBadge(claim.rating);

            return (
              <div
                key={claim.id}
                onClick={() => setSelectedClaimId(claim.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-pale-olive border-olive-600 shadow-xs ring-1 ring-olive-600/30'
                    : 'bg-white border-soft-olive hover:border-olive-300'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-muted-grey mb-1">
                  <span className="text-olive-800 font-bold uppercase bg-white px-1.5 py-0.5 rounded border border-soft-olive">
                    {claim.category}
                  </span>
                  <span className={`px-2 py-0.5 rounded font-bold border text-[9px] ${badge.badgeClass}`}>
                    {badge.label}
                  </span>
                </div>
                <h4 className="text-xs sm:text-sm font-bold font-serif text-charcoal mt-1 line-clamp-2">
                  "{claim.claim}"
                </h4>
                <div className="text-[10px] text-muted-grey font-sans mt-1 line-clamp-1">
                  {claim.summary}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: 3-Layer Dossier & Provenance (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 1: EXECUTIVE CLAIM VERDICT (DEFAULT VIEW) ─────── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            {/* Header of Active Claim */}
            <div className="space-y-3 pb-4 border-b border-soft-olive">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                  {activeClaim.category}
                </span>
                <span className={`px-2.5 py-1 rounded-xl font-bold font-mono border text-xs ${ratingInfo.badgeClass}`}>
                  {ratingInfo.label}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive leading-snug">
                "{activeClaim.claim}"
              </h2>

              <p className="text-xs sm:text-sm text-charcoal/90 font-serif italic">
                {activeClaim.summary}
              </p>
            </div>

            {/* Quick Verdict Matrix (3 Columns) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-sans">
              <div className="p-3.5 rounded-xl bg-pale-olive/60 border border-soft-olive space-y-1">
                <div className="flex items-center space-x-1.5 font-bold font-mono text-olive-800 text-[10px] uppercase">
                  <CheckCircle2 className="w-3.5 h-3.5 text-olive-700" />
                  <span>WHAT OFFICIAL DATA SHOWS</span>
                </div>
                <p className="text-charcoal leading-relaxed text-[11px]">
                  {activeClaim.whatDataSays}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-warm-white border border-soft-olive space-y-1">
                <div className="flex items-center space-x-1.5 font-bold font-mono text-callout-amber-text text-[10px] uppercase">
                  <AlertCircle className="w-3.5 h-3.5 text-callout-amber-text" />
                  <span>WHAT THE DATA DOES NOT IMPLY</span>
                </div>
                <p className="text-charcoal leading-relaxed text-[11px]">
                  {activeClaim.whatDataDoesNotImply}
                </p>
              </div>
            </div>

            {/* Verification Time Series Chart */}
            {activeClaim.chartData && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono font-bold text-charcoal">
                  <span>LONGITUDINAL EMPIRICAL VERIFICATION</span>
                  <span className="text-[10px] text-muted-grey font-normal">Base-Year Adjusted Time Series</span>
                </div>

                <div className="w-full min-w-0 overflow-hidden h-[230px] bg-pale-olive/20 rounded-2xl border border-soft-olive p-2 relative">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <LineChart data={activeClaim.chartData} margin={{ top: 10, right: 15, bottom: 0, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                      <XAxis dataKey="year" tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                      <YAxis width={45} tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                      {Object.keys(activeClaim.chartData[0]).filter(k => k !== 'year').map((key, i) => (
                        <Line
                          key={key}
                          type="monotone"
                          dataKey={key}
                          name={key.replace(/([A-Z])/g, ' $1').toUpperCase()}
                          stroke={i === 0 ? '#3F4A30' : i === 1 ? '#687747' : '#C5A059'}
                          strokeWidth={2.2}
                          dot={{ r: 3 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Literacy Key Takeaway Banner */}
            <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive flex items-center justify-between text-xs font-mono">
              <span className="text-muted-grey">Core Economic Literacy Concept:</span>
              <strong className="text-olive-800 font-bold">{activeClaim.literacyKey}</strong>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (PROGRESSIVE) ─── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Explore Detailed Economic Analysis & Contextual Deep-Dive"
            subtitle="Understand omitted base effects, selective timeframe biases, and international comparisons."
            icon={BookOpen}
            badge="Layer 2 Analysis"
            badgeColor="olive"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-sans">
              {/* Question 1 & 2 */}
              <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                  1 & 2. EXACT CLAIM & EMPIRICAL REALITY
                </span>
                <p className="text-charcoal leading-relaxed text-[11px]">
                  {activeClaim.explanation}
                </p>
              </div>

              {/* Question 3 & 4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                    3. WHY CONTEXTUAL NUANCE MATTERS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Slogans in public discourse frequently conflate first derivatives (rates of change) with static price levels. A drop in inflation does not mean grocery bills decline; it only means they climb at a moderated rate.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                    4. OMITTED FACTORS & BASE EFFECTS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Partisan arguments often cherry-pick a trough month (e.g. pandemic lockdown lows) as the baseline to boast artificial 20%+ rebounds, obscuring normal multi-year trend growth.
                  </p>
                </div>
              </div>

              {/* Question 5, 6 & 7 */}
              <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-2">
                <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                  5, 6 & 7. ALTERNATIVE EXPLANATIONS & HISTORICAL EVIDENCE
                </span>
                <ul className="space-y-1.5 text-[11px] text-charcoal">
                  {activeClaim.alternativeExplanations?.map((alt, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-olive-600 shrink-0 mt-1" />
                      <span>{alt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </DisclosureAccordion>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: DATA PIPELINE & PROVENANCE AUDIT (PROGRESSIVE) */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Data Pipeline Architecture, Reporting Authorities & Provenance Audit"
            subtitle="Inspect ingestion protocols, anomaly detection boundaries, and base-year harmonization."
            icon={ShieldAlert}
            badge="Layer 3 Provenance"
            badgeColor="gold"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-mono">
              <div className="text-[10px] font-bold text-callout-amber-text uppercase tracking-wider">
                END-TO-END DATA PROCESSING & EMBARGO INTEGRITY PIPELINE
              </div>

              <div className="space-y-2.5">
                {PIPELINE_STAGES.map((st) => (
                  <div key={st.id} className="p-3 rounded-xl bg-card border border-callout-amber-border space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="w-5 h-5 rounded-md bg-pale-olive flex items-center justify-center font-bold text-olive-800 text-[10px] border border-soft-olive">
                        {st.step}
                      </span>
                      <h5 className="font-bold text-deep-olive font-serif">{st.title}</h5>
                    </div>
                    <p className="text-[11px] font-sans text-muted-grey pl-7 leading-relaxed">
                      {st.desc} — <strong>{st.details}</strong>
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-muted-grey">Primary Official Authorities:</span>
                  <div className="font-bold text-charcoal mt-0.5">MoSPI (NSO), RBI, SEBI, Ministry of Finance</div>
                </div>
                <div>
                  <span className="text-muted-grey">Data Embargo Protocol:</span>
                  <div className="font-bold text-charcoal mt-0.5">Automated release synchronization with official bulletins</div>
                </div>
                <div>
                  <span className="text-muted-grey">Harmonization Rule:</span>
                  <div className="font-bold text-charcoal mt-0.5">Zero synthetic fabrication for unobserved regional values</div>
                </div>
                <div>
                  <span className="text-muted-grey">Epistemic Status:</span>
                  <div className="font-bold text-olive-800 mt-0.5">Audited Public Data Records</div>
                </div>
              </div>
            </div>
          </DisclosureAccordion>
        </div>
      </div>
    </div>
  );
}

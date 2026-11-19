import React, { useState } from 'react';
import {
  Activity, Info, ShieldAlert, ArrowRight, TrendingUp,
  TrendingDown, Minus, ChevronDown, ChevronUp, AlertCircle,
  ExternalLink, Zap, Globe, Landmark, Layers, Compass, BarChart3
} from 'lucide-react';
import { PULSE_DIMENSIONS } from '../data/macroData';
import Sparkline from '../components/Sparkline';

// ── SYSTEMIC TRANSMISSION GRAPH DATA (COHESIVE WHITE + OLIVE PALETTE) ─────────────
const ECONOMY_NODES = [
  { id: 'gdp', label: 'GDP Growth', category: 'Output', x: 380, y: 190, w: 118, h: 34, color: '#687747', icon: '📈' },
  { id: 'consumption', label: 'Consumption', category: 'Demand', x: 380, y: 55, w: 122, h: 32, color: '#537A6A', icon: '🛒' },
  { id: 'inflation', label: 'Inflation (CPI)', category: 'Prices', x: 620, y: 80, w: 125, h: 32, color: '#C87D32', icon: '🔥' },
  { id: 'interest', label: 'Repo / Rates', category: 'Monetary', x: 620, y: 290, w: 125, h: 32, color: '#414B32', icon: '🏛️' },
  { id: 'credit', label: 'Credit Growth', category: 'Finance', x: 380, y: 325, w: 120, h: 32, color: '#4A6B82', icon: '💳' },
  { id: 'employment', label: 'Employment', category: 'Labour', x: 140, y: 80, w: 120, h: 32, color: '#5B7B4A', icon: '👥' },
  { id: 'wages', label: 'Real Wages', category: 'Household', x: 140, y: 290, w: 115, h: 32, color: '#7D8D5C', icon: '💰' },
  { id: 'investment', label: 'Capex / Inv', category: 'Capital', x: 230, y: 190, w: 115, h: 32, color: '#687747', icon: '🏗️' },
  { id: 'exports', label: 'Exports & Trade', category: 'External', x: 530, y: 190, w: 130, h: 32, color: '#385A6E', icon: '🚢' },
  { id: 'productivity', label: 'Productivity', category: 'Efficiency', x: 230, y: 65, w: 115, h: 32, color: '#5A6577', icon: '⚡' },
  { id: 'inequality', label: 'Distribution', category: 'Equity', x: 230, y: 325, w: 115, h: 32, color: '#934844', icon: '⚖️' },
];

const ECONOMY_EDGES = [
  { from: 'interest', to: 'credit', label: 'Monetary stance', strength: 'strong' },
  { from: 'credit', to: 'investment', label: 'Funds capital', strength: 'strong' },
  { from: 'credit', to: 'consumption', label: 'Retail loans', strength: 'medium' },
  { from: 'investment', to: 'gdp', label: 'Productive capacity', strength: 'strong' },
  { from: 'gdp', to: 'employment', label: 'Hiring demand', strength: 'strong' },
  { from: 'employment', to: 'wages', label: 'Labour tightness', strength: 'strong' },
  { from: 'wages', to: 'consumption', label: 'Purchasing power', strength: 'strong' },
  { from: 'consumption', to: 'gdp', label: '60% of GDP', strength: 'strong' },
  { from: 'inflation', to: 'interest', label: 'RBI MPC response', strength: 'strong' },
  { from: 'inflation', to: 'wages', label: 'Purchasing erosion', strength: 'strong' },
  { from: 'wages', to: 'inflation', label: 'Cost-push pressure', strength: 'medium' },
  { from: 'consumption', to: 'inflation', label: 'Demand pull', strength: 'medium' },
  { from: 'exports', to: 'gdp', label: 'External demand', strength: 'medium' },
  { from: 'productivity', to: 'gdp', label: 'Total factor output', strength: 'medium' },
  { from: 'productivity', to: 'wages', label: 'Non-inflationary pay', strength: 'medium' },
  { from: 'gdp', to: 'inequality', label: 'Gains sharing', strength: 'weak' },
];

const NODE_CONNECTIONS = {
  interest: {
    title: 'Repo Rate / Monetary Stance',
    description: 'The RBI repo rate establishes the baseline cost of liquidity across banking, corporate bonds, and retail credit.',
    flow: [
      'RBI adjusts Repo Rate (currently 5.75% benchmark)',
      'Bank Lending & Deposit Rates adjust (MCLR/EBLR linkages)',
      'Cost of Credit shifts for retail EMIs & corporate capex borrowing',
      'Aggregate demand expands or moderates across sectors',
      'Core & headline inflation respond with an estimated 3-4 quarter lag'
    ],
    connected: ['credit', 'inflation', 'consumption', 'investment'],
    targetTab: 'policy',
  },
  inflation: {
    title: 'Consumer Price Index (CPI)',
    description: 'Headline price increases erode real disposable income and trigger central bank monetary policy responses.',
    flow: [
      'Supply shocks (food/crude) or demand pull lift CPI',
      'Household purchasing power and real wages decline',
      'Wage renegotiations or living standard adjustments occur',
      'Monetary Policy Committee evaluates rate responses',
      'Bond yields and currency valuation adjust across markets'
    ],
    connected: ['interest', 'wages', 'consumption', 'gdp'],
    targetTab: 'macro_pulse',
  },
  gdp: {
    title: 'GDP Output & Growth',
    description: 'Aggregate gross domestic product integrates output across manufacturing, agriculture, and services.',
    flow: [
      'Public CapEx + Private Consumption + Net Exports drive total output',
      'Capacity utilisation increases across industrial clusters',
      'Firms expand hiring and wage disbursements',
      'Direct and indirect tax collections expand public fiscal space',
      'Sovereign creditworthiness and capital inflows strengthen'
    ],
    connected: ['employment', 'consumption', 'investment', 'exports', 'inequality'],
    targetTab: 'macro_pulse',
  },
  employment: {
    title: 'Employment & Labour Demand',
    description: 'Formal and informal workforce participation determines household income stability and consumption capacity.',
    flow: [
      'Industrial and services growth creates employment demand',
      'Informal-to-formal workforce migration accelerates',
      'Household income security and discretionary headroom improve',
      'Private final consumption spending expands nationwide'
    ],
    connected: ['wages', 'gdp', 'consumption'],
    targetTab: 'macro_pulse',
  },
  wages: {
    title: 'Real Wages & Purchasing Power',
    description: 'Nominal wage growth adjusted for inflation dictates the true standard of living for households.',
    flow: [
      'Nominal wage increments granted across formal & rural sectors',
      'CPI consumer inflation subtracts purchasing power',
      'Net real wage determines discretionary spending elasticity',
      'Rural vs Urban demand divergence patterns emerge'
    ],
    connected: ['consumption', 'inflation', 'employment', 'inequality'],
    targetTab: 'macro_pulse',
  },
  credit: {
    title: 'Bank Credit & Liquidity',
    description: 'Commercial bank credit growth fuels business working capital, capacity expansion, and personal loans.',
    flow: [
      'Banking system liquidity & deposit growth',
      'Credit expansion across retail, MSME & corporate sectors',
      'Capital investments and housing purchases financed',
      'Aggregate investment multiplier propagates through real GDP'
    ],
    connected: ['interest', 'investment', 'consumption', 'gdp'],
    targetTab: 'market_pulse',
  },
  consumption: {
    title: 'Private Final Consumption (PFCE)',
    description: 'Accounting for ~60% of Indian GDP, consumer expenditure is the bedrock engine of economic growth.',
    flow: [
      'Household disposable income & real wage trajectory',
      'Consumer confidence & formal credit availability',
      'Discretionary vs essential goods spending allocation',
      'Order books expand for manufacturing & services enterprises'
    ],
    connected: ['wages', 'credit', 'inflation', 'gdp'],
    targetTab: 'macro_pulse',
  },
  investment: {
    title: 'Gross Fixed Capital Formation (Capex)',
    description: 'Public infrastructure spending and private corporate capex expand productive capacity.',
    flow: [
      'Corporate balance sheet health & capacity utilisation rates',
      'Government capex allocations (roads, railways, power, logistics)',
      'New production facilities and technology adoption',
      'Long-term productivity and potential trend GDP expansion'
    ],
    connected: ['credit', 'gdp', 'productivity'],
    targetTab: 'macro_pulse',
  },
  exports: {
    title: 'Exports & External Trade',
    description: 'Services exports (software, GCCs) and merchandise trade generate foreign exchange and external demand.',
    flow: [
      'Global demand & relative currency competitiveness (USD/INR)',
      'Export revenues & trade balance dynamics',
      'Foreign exchange reserves buffer accumulation',
      'Domestic industrial employment & GDP contribution'
    ],
    connected: ['gdp', 'inflation', 'employment'],
    targetTab: 'market_pulse',
  },
  inequality: {
    title: 'Distributional Equity',
    description: 'How economic gains are shared across income deciles determines consumption sustainability.',
    flow: [
      'K-shaped vs broad-based growth patterns',
      'Bottom 50% vs Top 10% income trajectories',
      'Mass consumption demand vs premium luxury divergence',
      'Long-term human capital formation and societal resilience'
    ],
    connected: ['wages', 'gdp', 'consumption'],
    targetTab: 'inequality',
  },
  productivity: {
    title: 'Total Factor Productivity',
    description: 'Output generated per unit of labour and capital input, enabling non-inflationary wage growth.',
    flow: [
      'Technological innovation, digitisation & logistics infrastructure',
      'Output per worker hour improves across sectors',
      'Firms can pay higher real wages without lifting prices',
      'Sustained long-term trend GDP growth without macroeconomic overheating'
    ],
    connected: ['wages', 'gdp', 'exports'],
    targetTab: 'insights',
  },
};

function EconomySystemGraph({ setCurrentTab }) {
  const [activeNode, setActiveNode] = useState('interest');
  const W = 760, H = 380;

  const isConnected = (nodeId) => {
    if (!activeNode) return true;
    const info = NODE_CONNECTIONS[activeNode];
    return nodeId === activeNode || (info?.connected || []).includes(nodeId);
  };

  const isActiveEdge = (edge) => {
    if (!activeNode) return false;
    return edge.from === activeNode || edge.to === activeNode;
  };

  const activeInfo = activeNode ? NODE_CONNECTIONS[activeNode] : null;
  const selectedNodeObj = ECONOMY_NODES.find(n => n.id === activeNode);

  return (
    <div className="card-premium p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
        <div>
          <div className="flex items-center gap-2">
            <span className="live-pulse" />
            <span className="section-label text-muted-grey">SYSTEMIC TRANSMISSION MODEL</span>
          </div>
          <h3 className="text-xl font-bold font-serif text-deep-olive mt-1">
            How the Economy Connects
          </h3>
          <p className="text-xs text-muted-grey mt-0.5">
            Select any economic pillar to trace monetary, fiscal, and real-economy transmission channels.
          </p>
        </div>

        {/* Quick Node Selector Pills */}
        <div className="flex items-center flex-wrap gap-1.5">
          {['interest', 'inflation', 'gdp', 'wages', 'credit'].map((key) => {
            const n = ECONOMY_NODES.find(item => item.id === key);
            if (!n) return null;
            const isSel = activeNode === key;
            return (
              <button
                key={key}
                onClick={() => setActiveNode(key)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-all flex items-center gap-1.5 font-mono ${
                  isSel
                    ? 'bg-olive-900 text-white border-olive-900 font-semibold shadow-xs'
                    : 'bg-pale-olive text-charcoal border-soft-olive hover:bg-light-olive'
                }`}
              >
                <span>{n.icon}</span>
                <span>{n.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SVG Network Canvas */}
        <div className="lg:col-span-7 bg-pale-olive/60 rounded-2xl p-3 border border-soft-olive relative overflow-hidden">
          <div className="absolute top-2.5 right-3 text-[10px] font-mono text-muted-grey select-none bg-white/80 px-2 py-0.5 rounded border border-soft-olive">
            Interactive Network Topology
          </div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto select-none"
            style={{ minHeight: '320px', maxHeight: '380px' }}
            role="img"
            aria-label="Economic system relationship diagram"
          >
            <defs>
              <filter id="nodeShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#3F4A30" floodOpacity="0.08" />
              </filter>
              <filter id="activeGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#687747" floodOpacity="0.4" />
              </filter>
            </defs>

            {/* Edges */}
            {ECONOMY_EDGES.map((edge, i) => {
              const from = ECONOMY_NODES.find(n => n.id === edge.from);
              const to = ECONOMY_NODES.find(n => n.id === edge.to);
              if (!from || !to) return null;
              const active = isActiveEdge(edge);
              return (
                <g key={i}>
                  <line
                    x1={from.x} y1={from.y}
                    x2={to.x} y2={to.y}
                    stroke={active ? '#687747' : '#CBD3BD'}
                    strokeWidth={active ? 2.5 : 1.2}
                    strokeDasharray={active ? '5 3' : undefined}
                    opacity={activeNode && !active ? 0.25 : 0.8}
                    style={active ? { animation: 'edgeFlow 1.2s linear infinite' } : {}}
                  />
                  {active && (
                    <circle
                      cx={(from.x + to.x) / 2}
                      cy={(from.y + to.y) / 2}
                      r="3.5"
                      fill="#687747"
                    />
                  )}
                </g>
              );
            })}

            {/* Nodes as clear Pill Badges */}
            {ECONOMY_NODES.map((node) => {
              const connected = isConnected(node.id);
              const isActive = node.id === activeNode;
              const halfW = node.w / 2;
              const halfH = node.h / 2;

              return (
                <g
                  key={node.id}
                  className="cursor-pointer transition-all duration-200"
                  style={{
                    opacity: !connected && activeNode ? 0.25 : 1,
                  }}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => setActiveNode(n => n === node.id ? null : node.id)}
                  role="button"
                  aria-label={`${node.label} - click to view transmission path`}
                >
                  {/* Active highlight ring */}
                  {isActive && (
                    <rect
                      x={-halfW - 3}
                      y={-halfH - 3}
                      width={node.w + 6}
                      height={node.h + 6}
                      rx="11"
                      fill="none"
                      stroke="#687747"
                      strokeWidth="2"
                      strokeDasharray="4 2"
                      opacity="0.8"
                    />
                  )}

                  {/* Node Capsule Background */}
                  <rect
                    x={-halfW}
                    y={-halfH}
                    width={node.w}
                    height={node.h}
                    rx="8"
                    fill={isActive ? '#3F4A30' : '#FFFFFF'}
                    stroke={isActive ? '#3F4A30' : (connected && activeNode ? '#687747' : '#E1E5D8')}
                    strokeWidth={isActive ? 2 : (connected && activeNode ? 1.8 : 1.2)}
                    filter={isActive ? 'url(#activeGlow)' : 'url(#nodeShadow)'}
                  />

                  {/* Icon & Label */}
                  <text
                    x={-halfW + 14}
                    y="1"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="11"
                  >
                    {node.icon}
                  </text>
                  <text
                    x={-halfW + 28}
                    y="1"
                    textAnchor="start"
                    dominantBaseline="middle"
                    fontSize="11"
                    fontWeight={isActive ? "700" : "600"}
                    fill={isActive ? '#FFFFFF' : '#292D27'}
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Transmission & Deep Insights Side Panel */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-soft-olive shadow-xs min-h-[340px] flex flex-col justify-between">
          {activeInfo && selectedNodeObj ? (
            <div className="space-y-4 animate-fadeIn">
              {/* Header */}
              <div className="pb-3 border-b border-soft-olive">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-pale-olive text-olive-800 border border-soft-olive">
                    {selectedNodeObj.category} Pillar
                  </span>
                  <span className="text-xl">{selectedNodeObj.icon}</span>
                </div>
                <h4 className="text-lg font-bold font-serif text-deep-olive mt-1.5">
                  {activeInfo.title}
                </h4>
                <p className="text-xs text-muted-grey mt-1 leading-relaxed">
                  {activeInfo.description}
                </p>
              </div>

              {/* Step-by-step Transmission Chain */}
              <div>
                <div className="text-[11px] font-mono font-semibold text-muted-grey uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Dynamic Transmission Pathway</span>
                  <span className="text-[10px] text-olive-800 bg-pale-olive px-2 py-0.5 rounded font-mono border border-soft-olive">
                    Causal Sequence
                  </span>
                </div>
                <div className="space-y-2 bg-pale-olive/60 p-3 rounded-xl border border-soft-olive text-xs">
                  {activeInfo.flow.map((step, i) => (
                    <div key={i} className="flex items-start space-x-2.5">
                      <span
                        className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 font-mono"
                        style={i === 0 ? { background: '#687747', color: '#fff' } : { background: '#E1E5D8', color: '#414B32' }}
                      >
                        {i + 1}
                      </span>
                      <span className={`leading-tight ${i === 0 ? 'font-semibold text-charcoal' : 'text-charcoal/80'}`}>
                        {step}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Direct Interconnected Nodes */}
              <div>
                <div className="text-[11px] font-mono font-semibold text-muted-grey uppercase tracking-wider mb-1.5">
                  Direct Connections ({activeInfo.connected.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeInfo.connected.map((connId) => {
                    const cNode = ECONOMY_NODES.find(n => n.id === connId);
                    if (!cNode) return null;
                    return (
                      <button
                        key={connId}
                        onClick={() => setActiveNode(connId)}
                        className="text-[11px] px-2.5 py-1 rounded-lg border border-soft-olive hover:border-olive-400 bg-pale-olive text-charcoal transition flex items-center space-x-1.5"
                      >
                        <span>{cNode.icon}</span>
                        <span>{cNode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Deep Dive CTA */}
              <div className="pt-2 border-t border-soft-olive flex items-center justify-between">
                <button
                  onClick={() => setCurrentTab(activeInfo.targetTab || 'macro_pulse')}
                  className="text-xs font-semibold px-3.5 py-1.5 rounded-lg text-white bg-olive-900 hover:bg-olive-800 flex items-center space-x-1.5 transition shadow-xs"
                >
                  <span>Open Deep Dive Analysis</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-mono text-muted-grey">Empirical Chain</span>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-3">
              <div className="w-12 h-12 rounded-full flex items-center justify-center bg-pale-olive border border-soft-olive">
                <Zap className="w-6 h-6 text-olive-600" />
              </div>
              <h4 className="font-bold text-deep-olive text-sm font-serif">Interactive System Model</h4>
              <p className="text-xs text-muted-grey leading-relaxed max-w-xs">
                The economy operates as an interdependent equilibrium. Select any node in the topology above to trace how policy, prices, and demand propagate across sectors.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── REDESIGNED PULSE CARD (PURE WHITE + SUBTLE OLIVE ACCENTS) ──────────────────
function PulseCard({ item, setCurrentTab, evidenceMode }) {
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Economic Integrity: don't classify as simplistic red/green good/bad
  const getDirectionBadge = () => {
    if (item.direction === 'up') return {
      icon: TrendingUp,
      color: '#414B32',
      bg: '#F2F4EC',
      border: '#CBD3BD',
      label: '↑ Rising',
    };
    if (item.direction === 'down') return {
      icon: TrendingDown,
      color: '#4A6B82',
      bg: '#EFF3F6',
      border: '#D0DCE5',
      label: '↓ Moderating',
    };
    return {
      icon: Minus,
      color: '#74786E',
      bg: '#F5F5F2',
      border: '#E1E5D8',
      label: '→ Stable',
    };
  };

  const dc = getDirectionBadge();
  const DirIcon = dc.icon;

  const getLinkedTab = () => {
    const map = {
      growth: 'explorer',
      inflation: 'claim',
      employment: 'inequality',
      wages: 'inequality',
      consumption: 'explorer',
      fiscal: 'policy',
      monetary: 'policy',
      external: 'explorer',
      inequality: 'inequality',
      productivity: 'insights',
    };
    return map[item.id] || 'explorer';
  };

  return (
    <div
      className="pulse-card flex flex-col justify-between"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Top Accent Strip */}
      <div
        className="h-[2px] transition-opacity duration-300"
        style={{
          background: 'linear-gradient(90deg, #687747 0%, #414B32 100%)',
          opacity: hovered ? 1 : 0.35,
        }}
      />

      <div className="p-5 flex-1 flex flex-col justify-between">
        {/* Card Header & Sparkline */}
        <div>
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0 mr-2">
              <span className="section-label text-olive-700 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive inline-block mb-1.5">
                {item.category}
              </span>
              <h3 className="text-sm font-bold text-charcoal font-sans tracking-tight leading-snug">
                {item.title}
              </h3>
            </div>
            <div className="shrink-0 bg-pale-olive/50 p-1 rounded-lg border border-soft-olive/60 w-24 h-9 min-w-0 overflow-hidden flex items-center justify-center">
              <Sparkline
                data={item.sparkline}
                color="#687747"
                height={32}
              />
            </div>
          </div>

          {/* Value Display */}
          <div className="mt-3">
            <div className="text-2xl font-bold font-mono tracking-tight text-deep-olive count-up">
              {item.value}
            </div>
            <div
              className="inline-flex items-center space-x-1.5 mt-1.5 text-[11px] font-mono px-2 py-0.5 rounded-md border"
              style={{ background: dc.bg, borderColor: dc.border, color: dc.color }}
            >
              <DirIcon className="w-3 h-3" />
              <span>{dc.label} vs prev ({item.prevValue})</span>
            </div>
          </div>

          {/* Level 1 — WHAT IS THIS? */}
          <div className="mt-4 pt-3 border-t border-soft-olive">
            <div className="section-label text-muted-grey mb-1">WHAT IS THIS?</div>
            <p className="text-xs text-charcoal/85 leading-relaxed font-sans">{item.level1}</p>
          </div>
        </div>

        {/* Evidence Mode Extras */}
        {evidenceMode && (
          <div className="mt-3 p-2.5 rounded-lg text-[11px] font-mono bg-pale-olive border border-soft-olive text-deep-olive">
            <div className="font-bold mb-0.5">SOURCE ATTRIBUTION</div>
            <div className="text-muted-grey">MoSPI / RBI / PLFS (Demo Benchmark)</div>
            <div className="mt-1 flex items-center space-x-2">
              <span className="badge-high text-[10px] font-bold px-1.5 py-0.5 rounded">
                Validated Schema
              </span>
              <span className="text-muted-grey">Quarterly release cycle</span>
            </div>
          </div>
        )}
      </div>

      {/* Expandable Details Section */}
      <div className="border-t border-soft-olive bg-pale-olive/40 rounded-b-xl overflow-hidden">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full px-5 py-2.5 flex items-center justify-between text-xs transition hover:bg-light-olive text-charcoal"
          aria-expanded={expanded}
        >
          <span className="flex items-center space-x-1.5 font-medium text-deep-olive">
            <Info className="w-3.5 h-3.5 text-olive-600" />
            <span>{expanded ? 'Hide Drivers & Household Impact' : 'Why this matters & Household Impact'}</span>
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted-grey" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted-grey" />
          )}
        </button>

        {expanded && (
          <div className="px-5 pb-5 pt-2 space-y-3.5 text-xs bg-white border-t border-soft-olive page-enter">
            <div>
              <div className="section-label mb-1 text-deep-olive">WHY IS IT MOVING?</div>
              <p className="text-charcoal leading-relaxed">{item.level2}</p>
            </div>
            <div>
              <div className="section-label mb-1 text-olive-700">SO WHAT FOR HOUSEHOLDS & CITIZENS?</div>
              <p className="text-charcoal leading-relaxed font-medium">{item.level3}</p>
            </div>
            <div className="p-3 rounded-xl bg-pale-olive border border-soft-olive flex items-start space-x-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-accent-amber" />
              <p className="text-[11px] leading-relaxed text-charcoal">
                <strong className="text-deep-olive font-mono">Contextual nuance:</strong> {item.nuance}
              </p>
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => setCurrentTab(getLinkedTab())}
                className="flex items-center space-x-1 text-[11px] font-semibold text-olive-700 hover:text-olive-900 transition"
              >
                <span>Explore in Depth →</span>
              </button>
              <button
                onClick={() => setCurrentTab('claim')}
                className="flex items-center space-x-1 text-[11px] font-medium text-muted-grey hover:text-charcoal transition"
              >
                <span>Verify Claims →</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── FOLLOW THE ECONOMY SIGNATURE FEATURE ───────────────────────────────────────
const ECONOMY_JOURNEY = {
  inflation: {
    label: 'Inflation',
    color: '#687747',
    steps: [
      { id: 'inflation', label: 'Inflation Rate', desc: 'The rate at which consumer prices are rising across urban & rural baskets', tab: 'pulse' },
      { id: 'food', label: 'Food Prices', desc: 'Largest weight (~46%) in CPI basket for most household grocery budgets', tab: 'explorer' },
      { id: 'energy', label: 'Energy Costs', desc: 'Imported crude oil freight directly affects transport costs and factory inputs', tab: 'explorer' },
      { id: 'demand', label: 'Demand Pressure', desc: 'Aggregate consumer spending drives capacity utilization and price levels', tab: 'explorer' },
      { id: 'rates', label: 'Interest Rates', desc: 'RBI Monetary Policy Committee adjusts policy rates to anchor price expectations', tab: 'policy' },
      { id: 'credit', label: 'Credit Tightening', desc: 'Higher borrowing costs moderate retail loans and corporate capital formation', tab: 'policy' },
      { id: 'consumption', label: 'Consumption', desc: 'Households rebalance budgets, cutting non-essential discretionary purchases', tab: 'explorer' },
      { id: 'regional', label: 'Regional Impact', desc: 'Rural inflation transmission patterns differ significantly from urban centers', tab: 'regional' },
      { id: 'household', label: 'Household Experience', desc: 'Net real wage purchasing power dictates daily living standards', tab: 'inequality' },
    ],
  },
  gdp: {
    label: 'GDP Growth',
    color: '#414B32',
    steps: [
      { id: 'gdp', label: 'GDP Growth Rate', desc: 'Aggregate national economic output changes across industry, services & agriculture', tab: 'pulse' },
      { id: 'capex', label: 'Capital Investment', desc: 'Public infrastructure spending and private corporate capex expand productive room', tab: 'explorer' },
      { id: 'services', label: 'Services Exports', desc: 'Software, GCCs, and high-value digital services earn foreign exchange', tab: 'explorer' },
      { id: 'employment', label: 'Job Creation', desc: 'Output expansion translates into enterprise hiring and labour demand', tab: 'pulse' },
      { id: 'wages', label: 'Wage Growth', desc: 'Labour tightness drives nominal wage levels across sectors', tab: 'inequality' },
      { id: 'distribution', label: 'Distribution', desc: 'How evenly are GDP gains shared between capital profits and worker wages?', tab: 'inequality' },
      { id: 'regional', label: 'Regional Variation', desc: 'Coastal and tech hubs grow faster than inland agricultural belts', tab: 'regional' },
    ],
  },
  wages: {
    label: 'Real Wages',
    color: '#4A6B82',
    steps: [
      { id: 'wages', label: 'Real Wage Growth', desc: 'Nominal wage increases minus the consumer inflation rate', tab: 'pulse' },
      { id: 'inflation', label: 'Inflation Effect', desc: 'Price rises directly erode nominal income purchasing power', tab: 'claim' },
      { id: 'formal', label: 'Formal vs Informal', desc: 'Tech and formal workers diverge from agricultural rural daily labourers', tab: 'inequality' },
      { id: 'productivity', label: 'Productivity Growth', desc: 'Sustainable non-inflationary wages require total factor productivity growth', tab: 'insights' },
      { id: 'household', label: 'Household Budget', desc: 'Net real wage decides grocery, education, healthcare, and savings health', tab: 'inequality' },
    ],
  },
};

function FollowTheEconomy({ setCurrentTab }) {
  const [selectedJourney, setSelectedJourney] = useState('inflation');
  const [activeStep, setActiveStep] = useState(0);
  const journey = ECONOMY_JOURNEY[selectedJourney];

  const currentStep = journey.steps[activeStep];

  return (
    <div className="card-premium overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-soft-olive bg-pale-olive/50">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-olive-900 text-white">
              Signature Narrative Chain
            </span>
            <span className="text-xs text-muted-grey font-mono">Zero Disconnect</span>
          </div>
          <h3 className="text-xl font-bold font-serif text-deep-olive mt-1.5">
            Follow the Economy
          </h3>
          <p className="text-xs text-muted-grey mt-0.5">
            Trace how a single economic signal ripples through institutions, markets, and household budgets.
          </p>
        </div>

        {/* Journey Selector Tabs */}
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-soft-olive">
          {Object.entries(ECONOMY_JOURNEY).map(([key, j]) => {
            const isSel = selectedJourney === key;
            return (
              <button
                key={key}
                onClick={() => { setSelectedJourney(key); setActiveStep(0); }}
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all ${
                  isSel
                    ? 'bg-olive-900 text-white shadow-xs'
                    : 'text-muted-grey hover:text-charcoal hover:bg-light-olive'
                }`}
              >
                {j.label} Path
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Horizontal Step Sequence Bar */}
        <div className="overflow-x-auto pb-2 custom-scrollbar">
          <div className="flex items-center space-x-2 min-w-max px-1 py-1">
            {journey.steps.map((step, idx) => {
              const isCurrent = idx === activeStep;
              const isPast = idx < activeStep;

              return (
                <React.Fragment key={step.id}>
                  <button
                    onClick={() => setActiveStep(idx)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all border text-left ${
                      isCurrent
                        ? 'bg-white border-olive-600 shadow-xs ring-1 ring-olive-600/20'
                        : isPast
                        ? 'bg-pale-olive border-soft-olive hover:bg-light-olive'
                        : 'bg-warm-white border-soft-olive opacity-60 hover:opacity-100'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold shrink-0 ${
                        isCurrent
                          ? 'bg-olive-900 text-white'
                          : isPast
                          ? 'bg-olive-200 text-olive-900'
                          : 'bg-soft-olive text-muted-grey'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div>
                      <div
                        className={`text-xs font-bold leading-tight ${
                          isCurrent ? 'text-deep-olive' : 'text-charcoal'
                        }`}
                      >
                        {step.label}
                      </div>
                    </div>
                  </button>

                  {idx < journey.steps.length - 1 && (
                    <div
                      className="w-4 h-0.5 shrink-0 rounded-full"
                      style={{
                        background: idx < activeStep ? '#687747' : '#E1E5D8',
                      }}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Active Step Card */}
        {currentStep && (
          <div className="p-5 rounded-2xl border border-soft-olive bg-pale-olive/50 flex flex-col md:flex-row md:items-center justify-between gap-5 transition-all">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-olive-900 text-white">
                  Step {activeStep + 1} of {journey.steps.length}
                </span>
                <span className="text-xs text-muted-grey font-mono">Transmission Phase</span>
              </div>
              <h4 className="text-lg font-bold font-serif text-deep-olive">
                {currentStep.label}
              </h4>
              <p className="text-xs text-charcoal leading-relaxed max-w-2xl font-sans">
                {currentStep.desc}
              </p>
            </div>

            {/* Stepper Controls & CTA */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <div className="flex items-center space-x-1.5">
                <button
                  disabled={activeStep === 0}
                  onClick={() => setActiveStep(s => Math.max(0, s - 1))}
                  className={`text-xs font-mono px-3 py-1.5 rounded-lg border transition ${
                    activeStep === 0
                      ? 'opacity-40 cursor-not-allowed border-soft-olive text-muted-grey'
                      : 'border-soft-olive text-charcoal hover:bg-white'
                  }`}
                >
                  ← Prev
                </button>
                <button
                  disabled={activeStep === journey.steps.length - 1}
                  onClick={() => setActiveStep(s => Math.min(journey.steps.length - 1, s + 1))}
                  className={`text-xs font-mono px-3 py-1.5 rounded-lg text-white transition ${
                    activeStep === journey.steps.length - 1
                      ? 'opacity-40 cursor-not-allowed bg-soft-olive'
                      : 'bg-olive-900 hover:bg-olive-800 shadow-xs'
                  }`}
                >
                  Next Step →
                </button>
              </div>

              <button
                onClick={() => setCurrentTab(currentStep.tab || 'macro_pulse')}
                className="text-xs font-semibold px-3.5 py-1.5 rounded-lg border border-soft-olive hover:border-olive-400 bg-white text-charcoal flex items-center justify-center space-x-1.5 transition shadow-2xs"
              >
                <span>View Section</span>
                <ExternalLink className="w-3.5 h-3.5 text-olive-600" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── MAIN DASHBOARD VIEW ────────────────────────────────────────────────────────
export default function HomePulse({ setCurrentTab, selectedState, evidenceMode }) {
  return (
    <div className="space-y-8">
      {/* ── EDITORIAL HERO HEADER (WHITE + OLIVE GREEN) ── */}
      <div className="card-premium p-6 sm:p-8 bg-white border border-soft-olive relative overflow-hidden">
        {/* Subtle decorative background gradient */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-pale-olive rounded-full blur-3xl pointer-events-none opacity-60" />

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
                ECONOMIC INTELLIGENCE PLATFORM
              </span>
              <span className="text-xs font-mono text-muted-grey hidden sm:inline">
                • Non-Partisan Macroeconomic Analysis
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-deep-olive tracking-tight leading-tight">
              Understand the Economy. Beyond the Headlines.
            </h1>

            <p className="text-muted-grey text-sm sm:text-base mt-2 max-w-2xl leading-relaxed font-sans">
              Explore economic indicators, investigate regional disparities, examine policy trade-offs,
              and understand the transmission mechanisms behind economic change.
            </p>
          </div>

          {/* Benchmark Observation Panel */}
          <div className="p-4 rounded-xl bg-pale-olive/70 border border-soft-olive space-y-2.5 shrink-0 min-w-[240px]">
            <div className="section-label text-deep-olive">
              REPORTING PERIOD & VINTAGE
            </div>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex items-center justify-between text-charcoal">
                <span className="flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-olive-600" />
                  <span>Real GDP Series:</span>
                </span>
                <strong className="text-deep-olive">Q2 2026 (+7.4%)</strong>
              </div>
              <div className="flex items-center justify-between text-charcoal">
                <span className="flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-accent-amber" />
                  <span>CPI Inflation:</span>
                </span>
                <strong className="text-deep-olive">Sept 2026 (3.8%)</strong>
              </div>
              <div className="flex items-center justify-between text-charcoal">
                <span className="flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-accent-blue" />
                  <span>Policy Repo Rate:</span>
                </span>
                <strong className="text-deep-olive">5.75% (Neutral)</strong>
              </div>
            </div>

            <div className="pt-2 border-t border-soft-olive flex items-center justify-between text-[11px] font-mono text-muted-grey">
              <span className="flex items-center space-x-1">
                <span className="live-pulse" />
                <span>Active Telemetry</span>
              </span>
              <span>MoSPI / RBI</span>
            </div>
          </div>
        </div>

        {/* Guardrail Note */}
        <div className="mt-6 pt-4 border-t border-soft-olive flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2 text-muted-grey">
            <Info className="w-4 h-4 text-olive-600 shrink-0" />
            <span>
              <strong className="text-deep-olive">Non-Partisan Scientific Principle:</strong> Deliberately omitting any single "overall economy score" to prevent oversimplified political classifications.
            </span>
          </div>
          <span className="text-[10px] font-mono text-olive-800 bg-pale-olive px-2.5 py-1 rounded-full border border-soft-olive shrink-0">
            RESEARCH PROTOCOL v2.4
          </span>
        </div>
      </div>

      {/* ── DEMO DATA NOTICE ── */}
      <div className="demo-banner px-4 py-3 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center space-x-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 text-accent-amber" />
          <span className="text-charcoal">
            <strong>DEMO DATA:</strong> Replace with validated official MoSPI, RBI, and PLFS data feeds in production.
          </span>
        </div>
        <div className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-pale-olive text-deep-olive border border-soft-olive shrink-0">
          SYNTHETIC DEMO BENCHMARK
        </div>
      </div>

      {/* ── DUAL MAJOR SECTIONS HUB (Macroeconomic Pulse & Market Pulse) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Hub Card 1: Macroeconomic Pulse */}
        <div className="card-premium p-6 flex flex-col justify-between group hover:border-olive-400 transition bg-white">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
                MAJOR SECTION 1
              </span>
              <span className="text-[11px] font-mono text-muted-grey flex items-center space-x-1.5">
                <span className="live-pulse" />
                <span>Real Economy</span>
              </span>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive">
                Macroeconomic Pulse
              </h2>
              <p className="text-xs text-muted-grey mt-1 leading-relaxed font-sans">
                Real economy dashboard: Real GDP Growth (+7.4%), CPI Inflation (3.8%), Jobless Rate (5.3%), Industrial IIP (+5.2%), and Merchandise/Services Trade.
              </p>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-pale-olive border border-soft-olive">
                <span className="text-[10px] text-muted-grey block">Real GDP:</span>
                <strong className="text-deep-olive text-sm font-bold">7.4%</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive border border-soft-olive">
                <span className="text-[10px] text-muted-grey block">CPI Inflation:</span>
                <strong className="text-deep-olive text-sm font-bold">3.8%</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive border border-soft-olive">
                <span className="text-[10px] text-muted-grey block">Jobless Rate:</span>
                <strong className="text-deep-olive text-sm font-bold">5.3%</strong>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-soft-olive flex items-center justify-between">
            <span className="text-[11px] font-mono text-muted-grey">1M / 3M / 6M / 1Y / 5Y / MAX</span>
            <button
              onClick={() => setCurrentTab('macro_pulse')}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-olive-900 hover:bg-olive-800 text-white transition flex items-center space-x-1.5 shadow-xs"
            >
              <span>Explore Real Economy</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Hub Card 2: Market Pulse */}
        <div className="card-premium p-6 flex flex-col justify-between group hover:border-olive-400 transition bg-white">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
                MAJOR SECTION 2
              </span>
              <span className="text-[11px] font-mono text-muted-grey flex items-center space-x-1.5">
                <span className="live-pulse" />
                <span>Financial & FX</span>
              </span>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive">
                Market Pulse
              </h2>
              <p className="text-xs text-muted-grey mt-1 leading-relaxed font-sans">
                Financial markets & monetary conditions: NIFTY 50 (25,420), USD/INR (₹84.15), Rupee Transmission Simulator, WACR & Policy Corridor, and Financial Conditions.
              </p>
            </div>

            {/* Market Metrics Grid */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-pale-olive border border-soft-olive">
                <span className="text-[10px] text-muted-grey block">NIFTY 50:</span>
                <strong className="text-deep-olive text-sm font-bold">25,420</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive border border-soft-olive">
                <span className="text-[10px] text-muted-grey block">USD / INR:</span>
                <strong className="text-deep-olive text-sm font-bold">₹84.15</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive border border-soft-olive">
                <span className="text-[10px] text-muted-grey block">Repo Rate:</span>
                <strong className="text-deep-olive text-sm font-bold">5.75%</strong>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-soft-olive flex items-center justify-between">
            <span className="text-[11px] font-mono text-muted-grey">Non-Advisory Research Platform</span>
            <button
              onClick={() => setCurrentTab('market_pulse')}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-olive-900 hover:bg-olive-800 text-white transition flex items-center space-x-1.5 shadow-xs"
            >
              <span>Explore Financial Markets</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ── 10-DIMENSIONAL ECONOMIC PULSE GRID ── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="section-label text-olive-700 mb-1">10-DIMENSIONAL ANALYSIS</div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
              Economic Pulse Grid
            </h2>
          </div>
          <span className="text-xs font-mono text-muted-grey hidden sm:block">
            Expand cards for multi-level explanations (WHAT → WHY → SO WHAT)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {PULSE_DIMENSIONS.map((item) => (
            <PulseCard
              key={item.id}
              item={item}
              setCurrentTab={setCurrentTab}
              evidenceMode={evidenceMode}
            />
          ))}
        </div>
      </div>

      {/* ── SYSTEMIC TRANSMISSION GRAPH ── */}
      <EconomySystemGraph setCurrentTab={setCurrentTab} />

      {/* ── FOLLOW THE ECONOMY SIGNATURE FEATURE ── */}
      <FollowTheEconomy setCurrentTab={setCurrentTab} />

      {/* ── EVIDENCE CHAIN PROMPT TO EXPLORER ── */}
      <div className="card-premium p-6 sm:p-7 bg-pale-olive border border-soft-olive flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="section-label text-olive-700 mb-1">
            NEXT IN THE EVIDENCE CHAIN
          </div>
          <h3 className="text-lg sm:text-xl font-bold font-serif text-deep-olive">
            “Why can GDP grow while individual households still feel economic pressure?”
          </h3>
          <p className="text-xs text-muted-grey mt-1.5 max-w-xl leading-relaxed font-sans">
            Compare aggregate output growth against household real wage growth and private consumption on the synchronized timeline.
          </p>
        </div>
        <button
          onClick={() => setCurrentTab('explorer')}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-olive-900 hover:bg-olive-800 transition shrink-0 shadow-xs"
        >
          <span>Open Relationship Explorer</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

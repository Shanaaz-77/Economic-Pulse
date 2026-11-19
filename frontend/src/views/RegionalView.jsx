import React from 'react';
import { MapPin, Info, AlertTriangle, ArrowRight, ShieldCheck, Compass, Layers } from 'lucide-react';
import IndiaMap from '../components/IndiaMap';
import { REGIONAL_HIERARCHY } from '../data/regionalData';

export default function RegionalView({ 
  selectedState, 
  setSelectedState, 
  selectedDistrict, 
  setSelectedDistrict,
  setCurrentTab 
}) {
  const stateObj = REGIONAL_HIERARCHY.states.find(s => s.id === selectedState);
  const districtObj = stateObj?.districts?.find(d => d.id === selectedDistrict);

  return (
    <div className="space-y-6">
      {/* ── TOP EDITORIAL HEADER ── */}
      <div className="card-premium p-6 sm:p-7 bg-white border border-soft-olive flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 section-label text-olive-700">
            <MapPin className="w-4 h-4 text-olive-600" />
            <span>GEOGRAPHIC DRILL-DOWN: NATIONAL → STATE → REGION</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-deep-olive mt-1">
            Where is Growth Happening?
          </h2>
          <p className="text-xs sm:text-sm text-muted-grey mt-0.5 font-sans">
            Drill down from national headline aggregates to state economies and district manufacturing clusters.
          </p>
        </div>

        {/* Selected Location Stamp */}
        <div className="bg-pale-olive border border-soft-olive p-3.5 rounded-xl text-xs font-mono shadow-2xs">
          <span className="text-muted-grey block text-[10px] uppercase font-bold">Selected Geography:</span>
          <span className="text-deep-olive font-bold font-serif text-sm mt-0.5 block">
            India {selectedState ? `→ ${stateObj?.name}` : ''} {selectedDistrict ? `→ ${districtObj?.name}` : ''}
          </span>
        </div>
      </div>

      {/* ── INTERACTIVE SVG INDIA HEATMAP ── */}
      <IndiaMap 
        selectedState={selectedState} 
        onSelectState={(stId) => {
          setSelectedState(stId);
          setSelectedDistrict('');
        }} 
      />

      {/* ── STATE & DISTRICT DETAIL DISPLAY ── */}
      {stateObj && (
        <div className="card-premium p-6 sm:p-7 space-y-6 bg-white border border-soft-olive">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
            <div>
              <span className="section-label text-olive-700">STATE REGIONAL PROFILE</span>
              <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">{stateObj.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <div className="bg-pale-olive text-deep-olive px-3 py-1 rounded-lg border border-soft-olive font-bold">
                GSDP Growth: <span className="text-olive-700">{stateObj.gsdpGrowth}</span>
              </div>
              <div className="bg-pale-olive text-deep-olive px-3 py-1 rounded-lg border border-soft-olive font-bold">
                CPI: <span>{stateObj.cpiInflation}</span>
              </div>
              <div className="bg-pale-olive text-deep-olive px-3 py-1 rounded-lg border border-soft-olive font-bold">
                Unemployment: <span>{stateObj.unemployment}</span>
              </div>
            </div>
          </div>

          {/* Sectoral Breakdown */}
          <div>
            <div className="section-label text-muted-grey mb-2.5">SECTORAL GSDP COMPOSITION:</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-xs">
              <div className="p-4 bg-pale-olive/50 rounded-xl border border-soft-olive">
                <div className="text-muted-grey font-mono text-[11px]">Agriculture & Allied</div>
                <div className="text-xl font-bold font-mono text-deep-olive mt-1">{stateObj.agriShare}</div>
              </div>
              <div className="p-4 bg-pale-olive/50 rounded-xl border border-soft-olive">
                <div className="text-muted-grey font-mono text-[11px]">Manufacturing & Mining</div>
                <div className="text-xl font-bold font-mono text-deep-olive mt-1">{stateObj.industryShare}</div>
              </div>
              <div className="p-4 bg-pale-olive/50 rounded-xl border border-soft-olive">
                <div className="text-muted-grey font-mono text-[11px]">Services & Knowledge Tech</div>
                <div className="text-xl font-bold font-mono text-deep-olive mt-1">{stateObj.servicesShare}</div>
              </div>
            </div>
          </div>

          {/* District Directory Cards */}
          {stateObj.districts && (
            <div className="space-y-3">
              <div className="section-label text-muted-grey">DISTRICT / REGIONAL BREAKDOWN:</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {stateObj.districts.map((dist) => {
                  const isDistSelected = selectedDistrict === dist.id;
                  return (
                    <div
                      key={dist.id}
                      onClick={() => setSelectedDistrict(dist.id)}
                      className={`p-4 rounded-xl border text-xs cursor-pointer transition space-y-2.5 ${
                        isDistSelected 
                          ? 'bg-olive-900 text-white border-olive-900 shadow-sm' 
                          : 'bg-warm-white hover:bg-pale-olive border-soft-olive text-charcoal'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-serif font-bold text-sm">{dist.name}</span>
                        {dist.hasData ? (
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            isDistSelected ? 'bg-olive-800 text-white' : 'bg-pale-olive text-olive-800 border border-soft-olive'
                          }`}>
                            Data Verified
                          </span>
                        ) : (
                          <span className="bg-pale-olive text-accent-amber border border-soft-olive px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center space-x-1">
                            <AlertTriangle className="w-3 h-3 text-accent-amber" />
                            <span>Sparse Sample</span>
                          </span>
                        )}
                      </div>

                      {dist.hasData ? (
                        <>
                          <div className="grid grid-cols-3 gap-2 font-mono text-[11px] pt-1">
                            <div>Growth: <strong className={isDistSelected ? 'text-white' : 'text-olive-700'}>{dist.gsdpGrowth}</strong></div>
                            <div>CPI: <strong className={isDistSelected ? 'text-[#CBD3BD]' : 'text-charcoal'}>{dist.cpiInflation}</strong></div>
                            <div>Unemp: <strong className={isDistSelected ? 'text-[#CBD3BD]' : 'text-charcoal'}>{dist.unemployment}</strong></div>
                          </div>
                          <p className={`text-[11px] italic pt-1 font-sans ${isDistSelected ? 'text-[#BAC4AB]' : 'text-muted-grey'}`}>
                            {dist.notes}
                          </p>
                        </>
                      ) : (
                        /* Explicit Missing Data Disclaimer */
                        <div className="bg-pale-olive border border-soft-olive text-charcoal p-2.5 rounded-lg text-[11px] space-y-1">
                          <strong className="block text-deep-olive font-semibold font-serif">
                            Reliable comparable data unavailable for this geography.
                          </strong>
                          <p className="text-muted-grey font-sans">
                            {dist.notes} The system strictly refrains from fabricating synthetic numbers when survey sample density is insufficient.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── EDUCATIONAL PANEL: WHY REGIONAL ANALYSIS MATTERS ── */}
      <div className="card-premium p-6 bg-pale-olive border border-soft-olive space-y-2">
        <div className="section-label text-olive-700">
          WHY REGIONAL ANALYSIS MATTERS
        </div>
        <p className="text-sm font-serif text-deep-olive leading-relaxed font-semibold">
          “A national average can hide critical differences between coastal logistics zones, agricultural belts, and metropolitan corridors.”
        </p>
        <p className="text-xs text-muted-grey font-sans leading-relaxed">
          For example, coastal export hubs in Maharashtra, Gujarat, or Andhra Pradesh can experience surging maritime logistics growth while inland dryland agricultural clusters face monsoon rainfall variations. Macro policy must analyze regional spatial realities rather than presuming identical nationwide outcomes.
        </p>
      </div>

      {/* ── NEXT STEP CTA ── */}
      <div className="card-premium p-5 bg-white border border-soft-olive flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <div className="section-label text-olive-700">NEXT IN THE EVIDENCE CHAIN</div>
          <div className="text-sm font-serif font-bold text-deep-olive mt-0.5">
            “What trade-offs would policy changes involve across these regions?”
          </div>
        </div>
        <button
          onClick={() => setCurrentTab('policy')}
          className="px-4 py-2 bg-olive-900 hover:bg-olive-800 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs shrink-0"
        >
          <span>Open Scenario Simulator</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

import React from 'react';
import { Map, AlertTriangle, CheckCircle2, X, MapPin } from 'lucide-react';

export default function DistrictExplorerDrawer({
  districtProfile,
  loading,
  error,
  onSelectHotspot,
  onClose,
}) {
  if (!districtProfile && !loading && !error) return null;

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-card border border-olive-500 shadow-xs space-y-3 animate-fadeIn">
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-soft-olive">
        <div>
          <div className="text-[10px] font-mono font-bold uppercase text-olive-800 flex items-center gap-1.5">
            <Map className="w-3.5 h-3.5" />
            <span>DISTRICT ECONOMIC EXPLORER (INDIA → STATE → DISTRICT)</span>
          </div>
          <h4 className="text-base sm:text-lg font-bold font-serif text-deep-olive mt-0.5">
            {districtProfile ? `${districtProfile.district_name} District (${districtProfile.state_name})` : 'Loading District...'}
          </h4>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-warm-white text-muted-grey"
            aria-label="Close district explorer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-xs font-mono text-muted-grey py-3">Checking Core PostgreSQL for district observations...</div>
      ) : error ? (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      ) : districtProfile && (
        <>
          <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>{districtProfile.strict_non_substitution_notice}</div>
          </div>

          {districtProfile.matched_hotspots?.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                Verified Economic Hotspots Anchored in {districtProfile.district_name}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {districtProfile.matched_hotspots.map((h) => (
                  <button
                    key={h.hotspot_id}
                    type="button"
                    onClick={() => onSelectHotspot && onSelectHotspot(h)}
                    className="px-2.5 py-1.5 rounded-xl bg-pale-olive border border-olive-500 text-xs font-semibold text-deep-olive inline-flex items-center gap-1.5 hover:bg-light-olive"
                  >
                    <MapPin className="w-3.5 h-3.5 text-olive-800" />
                    <span>{h.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {(districtProfile.district_dimensions || []).map((dim) => {
              const isMapped = dim.status === 'HOTSPOT_POLICY_MAPPED';
              return (
                <div key={dim.area} className="p-2.5 rounded-xl bg-warm-white border border-soft-olive space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold font-serif text-charcoal">{dim.area}</span>
                    {isMapped ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    ) : (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white border border-soft-olive text-muted-grey">
                        AWAITING DATA
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-grey leading-snug">{dim.note}</p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

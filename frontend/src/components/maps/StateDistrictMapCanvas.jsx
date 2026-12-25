import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, MapPin, RefreshCw, AlertTriangle } from 'lucide-react';
import useThemeColors from '../../hooks/useThemeColors';
import { useLanguage } from '../../i18n/LanguageContext';

const CANVAS_W = 580;
const CANVAS_H = 480;
const PAD = 28;

const HOTSPOT_COLOR = {
  'Port & Maritime Logistics': '#1D4ED8',
  'Industrial Cluster': '#B45309',
  'Technology & Services Hub': '#6D28D9',
  'Textiles & Manufacturing': '#BE123C',
  'Agricultural Heartland': '#15803D',
  'Mining & Minerals': '#57534E',
  'Infrastructure Corridor': '#0F766E',
  'Tourism & Commercial Centre': '#C2410C',
};

function buildProjector(bbox) {
  if (!bbox || bbox.length < 4) return () => [CANVAS_W / 2, CANVAS_H / 2];
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const meanLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const cosLat = Math.max(0.4, Math.cos(meanLatRad));
  const lonSpan = Math.max(0.05, (maxLon - minLon) * cosLat);
  const latSpan = Math.max(0.05, maxLat - minLat);
  const availW = CANVAS_W - 2 * PAD;
  const availH = CANVAS_H - 2 * PAD;
  const scale = Math.min(availW / lonSpan, availH / latSpan);
  const drawnW = lonSpan * scale;
  const drawnH = latSpan * scale;
  const offsetX = (CANVAS_W - drawnW) / 2;
  const offsetY = (CANVAS_H - drawnH) / 2;

  return (lon, lat) => {
    const x = offsetX + (lon - minLon) * cosLat * scale;
    const y = offsetY + (maxLat - lat) * scale;
    return [x, y];
  };
}

function geometryToPath(geom, project) {
  if (!geom || !geom.coordinates) return '';
  const ringToD = (ring) =>
    ring
      .map(([lon, lat], i) => {
        const [x, y] = project(lon, lat);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  if (geom.type === 'Polygon') {
    return geom.coordinates.map(ringToD).join(' ');
  }
  if (geom.type === 'MultiPolygon') {
    return geom.coordinates.map((poly) => poly.map(ringToD).join(' ')).join(' ');
  }
  return '';
}

export default function StateDistrictMapCanvas({
  stateMeta,
  hotspots = [],
  selectedHotspotId = null,
  onSelectHotspot,
  selectedDistrictName = null,
  onSelectDistrict,
  onBackToIndia,
}) {
  const themeColors = useThemeColors();
  const { t, td } = useLanguage();
  const [geoData, setGeoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchErr, setFetchErr] = useState('');
  const [hoveredDistrict, setHoveredDistrict] = useState(null);

  const regionCode = stateMeta?.regionCode;

  useEffect(() => {
    if (!regionCode) return;
    let active = true;
    setLoading(true);
    setFetchErr('');
    fetch(`/maps/districts/${encodeURIComponent(regionCode)}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`District geometry archive unavailable (${res.status})`);
        return res.json();
      })
      .then((json) => {
        if (active) setGeoData(json);
      })
      .catch((err) => {
        if (active) {
          setGeoData(null);
          setFetchErr(err.message || 'District geometry unavailable.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [regionCode]);

  const { features, project } = useMemo(() => {
    if (!geoData || !geoData.features?.length) {
      return { features: [], project: () => [CANVAS_W / 2, CANVAS_H / 2] };
    }
    const proj = buildProjector(geoData.bbox);
    const computed = geoData.features.map((f) => {
      const dPath = geometryToPath(f.geometry, proj);
      const cent = f.properties?.centroid ? proj(f.properties.centroid[0], f.properties.centroid[1]) : [0, 0];
      return {
        name: f.properties?.district_name || 'District',
        distCode: f.properties?.dist_code || '',
        dPath,
        centroidPx: cent,
      };
    });
    return { features: computed, project: proj };
  }, [geoData]);

  const hotspotPins = useMemo(() => {
    return (hotspots || []).map((h) => {
      const [cx, cy] = project(h.lon, h.lat);
      return { ...h, cx, cy, fill: HOTSPOT_COLOR[h.category] || '#3B4D1B' };
    });
  }, [hotspots, project]);

  return (
    <div className="space-y-3 animate-fadeIn">
      {/* Top Zoomed Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-soft-olive">
        <button
          type="button"
          onClick={onBackToIndia}
          className="px-3 py-1.5 rounded-xl bg-olive-800 text-white text-xs font-semibold hover:bg-olive-900 inline-flex items-center gap-1.5 transition shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('regional.backToAllIndia', 'Back to All-India Map')}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-pale-olive text-olive-900 border border-soft-olive font-bold">
            {features.length} {t('regional.genuineDistricts', 'Genuine Districts')}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-warm-white text-charcoal border border-soft-olive font-semibold">
            {hotspotPins.length} {t('regional.economicHotspotsCount', 'Economic Hotspots')}
          </span>
        </div>
      </div>

      {/* Quick District Dropdown */}
      {features.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <select
            value={selectedDistrictName || ''}
            onChange={(e) => onSelectDistrict && onSelectDistrict(e.target.value || null)}
            aria-label={`Select district in ${stateMeta?.name}`}
            className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-1.5 text-charcoal outline-none focus:border-olive-600 w-full sm:w-64"
          >
            <option value="">{t('regional.inspectAnyDistrict', { count: features.length })}</option>
            {features.map((f) => (
              <option key={f.name} value={f.name}>
                {td(f.name)}
              </option>
            ))}
          </select>
          <span className="text-[10px] font-mono text-muted-grey">
            {t('regional.clickDistrictHint', 'Click district boundary to inspect data readiness • Click pin for hotspot briefing')}
          </span>
        </div>
      )}

      {/* District & Hotspot SVG Stage */}
      <div
        className="relative w-full max-w-[580px] mx-auto aspect-[580/480] rounded-2xl border border-soft-olive overflow-hidden flex items-center justify-center"
        style={{ backgroundColor: themeColors.mapBg }}
      >
        {loading ? (
          <div className="flex items-center gap-2 text-xs font-mono text-muted-grey">
            <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
            <span>{t('regional.loadingDistrictBoundaries', { name: td(stateMeta?.name || '') })}</span>
          </div>
        ) : fetchErr || features.length === 0 ? (
          <div className="p-6 text-center space-y-2 max-w-sm">
            <AlertTriangle className="w-6 h-6 text-amber-600 mx-auto" />
            <div className="text-xs font-bold font-serif text-deep-olive">
              {t('regional.districtGeojsonUnavailable', 'District GeoJSON Unavailable')}
            </div>
            <p className="text-[11px] text-muted-grey">
              {td(fetchErr) || t('regional.noDistrictGeometry', { name: td(stateMeta?.name || '') })}
            </p>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className="w-full h-full"
            role="img"
            aria-label={`District map and economic hotspots of ${stateMeta?.name}`}
          >
            {features.map((f) => {
              const isSel = selectedDistrictName && selectedDistrictName.toLowerCase() === f.name.toLowerCase();
              const isHov = hoveredDistrict === f.name;
              return (
                <path
                  key={`${f.name}-${f.distCode}`}
                  d={f.dPath}
                  fill={
                    isSel
                      ? themeColors.mapSelected
                      : isHov
                      ? '#DCE3C8'
                      : themeColors.mapSageBase
                  }
                  stroke={isSel ? themeColors.mapSelectedStroke : '#FFFFFF'}
                  strokeWidth={isSel ? 1.8 : 0.75}
                  className="cursor-pointer transition-colors duration-150"
                  onMouseEnter={() => setHoveredDistrict(f.name)}
                  onMouseLeave={() => setHoveredDistrict((prev) => (prev === f.name ? null : prev))}
                  onClick={() => onSelectDistrict && onSelectDistrict(f.name)}
                >
                  <title>{f.name} District</title>
                </path>
              );
            })}

            {/* Selected District Label */}
            {selectedDistrictName &&
              features
                .filter((f) => f.name.toLowerCase() === selectedDistrictName.toLowerCase())
                .map((f) => (
                  <text
                    key={`lbl-${f.name}`}
                    x={f.centroidPx[0]}
                    y={f.centroidPx[1]}
                    textAnchor="middle"
                    fill="#1F2937"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    className="pointer-events-none select-none"
                  >
                    {f.name}
                  </text>
                ))}

            {/* Economic Hotspot Markers (True WGS84 Coordinates) */}
            {hotspotPins.map((h) => {
              const isPinSelected = selectedHotspotId === h.hotspot_id;
              return (
                <g
                  key={h.hotspot_id}
                  transform={`translate(${h.cx}, ${h.cy})`}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectHotspot && onSelectHotspot(h);
                  }}
                >
                  {isPinSelected && (
                    <circle r="13" fill={h.fill} fillOpacity="0.22" stroke={h.fill} strokeWidth="1.5" />
                  )}
                  <circle
                    r={isPinSelected ? 7 : 5.5}
                    fill={h.fill}
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                  />
                  <rect
                    x="8"
                    y="-8"
                    rx="4"
                    width={Math.min(138, h.district_hint.length * 6.5 + 12)}
                    height="15"
                    fill="rgba(255,255,255,0.92)"
                    stroke="#D6DACB"
                    strokeWidth="0.7"
                  />
                  <text
                    x="13"
                    y="2.5"
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    fill="#1F2937"
                  >
                    {h.district_hint}
                  </text>
                  <title>{`${h.name} (${h.category})`}</title>
                </g>
              );
            })}
          </svg>
        )}

        {/* Hover District Pill */}
        {hoveredDistrict && !loading && (
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-xl bg-card/95 border border-soft-olive shadow-xs text-[11px] font-mono">
            <span className="font-bold text-deep-olive">{td(hoveredDistrict)} {t('regional.districtLabel', 'District')}</span>
            <span className="text-muted-grey ml-2">{t('regional.clickToInspect', 'Click to inspect')}</span>
          </div>
        )}
      </div>

      {/* Interactive Hotspot Legend Chips */}
      {hotspotPins.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {hotspotPins.map((h) => {
            const active = selectedHotspotId === h.hotspot_id;
            return (
              <button
                key={h.hotspot_id}
                type="button"
                onClick={() => onSelectHotspot && onSelectHotspot(h)}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-mono font-semibold border transition inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-olive-800 text-white border-olive-800'
                    : 'bg-warm-white text-charcoal border-soft-olive hover:border-olive-500'
                }`}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: h.fill }} />
                <span>{h.name.split(' ')[0]} ({h.category.split(' ')[0]})</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

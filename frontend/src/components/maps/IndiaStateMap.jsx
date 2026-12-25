import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Crosshair, MapPin } from 'lucide-react';
import { INDIA_STATES_CATALOG, PRIORITY_DB_STATE_CODES } from '../../data/indiaStatesCatalog';
import useThemeColors from '../../hooks/useThemeColors';
import { useLanguage } from '../../i18n/LanguageContext';
import StateDistrictMapCanvas from './StateDistrictMapCanvas';

const SVG_W = 600;
const SVG_H = 680;
const MIN_SCALE = 1;
const MAX_SCALE = 3.6;

const INITIAL_CAMERA = { scale: 1, tx: 0, ty: 0 };
const SMALL_UT_IDS = new Set(['an', 'ld', 'dd', 'dn', 'ch', 'py', 'dl']);
const SMALL_UT_LABEL_HIDE_IDS = new Set(['an', 'ld', 'dd', 'dn', 'ch', 'py']);

// Calibrated affine WGS84 (lon, lat) -> India SVG [0..600, 0..680] projection
function projectLonLatToIndiaSvg(lon, lat) {
  return [18.9368 * lon - 1267.1942, -20.8874 * lat + 818.8171];
}

function clampCamera(scale, tx, ty) {
  const clampedScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
  const minTx = SVG_W * (1 - clampedScale);
  const minTy = SVG_H * (1 - clampedScale);
  return {
    scale: clampedScale,
    tx: Math.min(0, Math.max(minTx, tx)),
    ty: Math.min(0, Math.max(minTy, ty)),
  };
}

function getFocusCameraForState(st, currentScale = 1) {
  if (!st?.centroid) return INITIAL_CAMERA;
  const preferredScale = SMALL_UT_IDS.has(st.id) ? 1.9 : 1.52;
  // Gentle focus: never shrink below preferredScale, and avoid aggressive over-zooming
  const targetScale = Math.min(2.25, Math.max(preferredScale, currentScale));
  const tx = SVG_W / 2 - targetScale * st.centroid[0];
  const ty = SVG_H / 2 - targetScale * st.centroid[1];
  return clampCamera(targetScale, tx, ty);
}

function formatMetricValue(val, unitSymbol) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return null;
  const num = Number(val);
  const formatted = num.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return unitSymbol ? `${formatted} ${unitSymbol}` : formatted;
}

export default function IndiaStateMap({
  selectedStateId = null,
  onSelectState,
  onResetView,
  regionDataByCode = {},
  activeMetricCode = null,
  activeMetricLabel = null,
  comparedRegionCodes = [],
  allHotspots = [],
  selectedHotspotId = null,
  onSelectHotspot,
  selectedDistrictName = null,
  onSelectDistrict,
}) {
  const themeColors = useThemeColors();
  const { t } = useLanguage();
  const [mapMode, setMapMode] = useState('auto'); // 'auto' | 'india'
  const [showAllIndiaHotspots, setShowAllIndiaHotspots] = useState(true);
  const svgRef = useRef(null);
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origCamera: INITIAL_CAMERA,
  });

  const [hoveredStateId, setHoveredStateId] = useState(null);
  const [camera, setCamera] = useState(INITIAL_CAMERA);
  const [isDragging, setIsDragging] = useState(false);
  const [colorMode, setColorMode] = useState('sage'); // 'sage' (Original Atlas Palette) | 'availability'

  const comparedSet = useMemo(() => new Set(comparedRegionCodes || []), [comparedRegionCodes]);

  // Smoothly focus camera when selectedStateId changes externally or via click; reset cleanly on null
  useEffect(() => {
    if (!selectedStateId) {
      setCamera(INITIAL_CAMERA);
      return;
    }
    const target = INDIA_STATES_CATALOG.find((s) => s.id === selectedStateId);
    if (target) {
      setCamera((prev) => getFocusCameraForState(target, prev.scale));
    }
  }, [selectedStateId]);

  const { metricByRegionCode, minVal, maxVal, availableStateCount } = useMemo(() => {
    const map = {};
    const vals = [];
    let availCount = 0;

    Object.entries(regionDataByCode || {}).forEach(([code, reg]) => {
      if (reg && reg.observation_count > 0 && reg.status === 'AVAILABLE') {
        availCount += 1;
        const metrics = reg.latest_metrics || [];
        const matched =
          (activeMetricCode && metrics.find((m) => m.indicator_code === activeMetricCode)) ||
          metrics[0] ||
          null;
        if (matched && matched.value !== null && matched.value !== undefined) {
          const num = Number(matched.value);
          if (!Number.isNaN(num)) {
            vals.push(num);
            map[code] = { ...matched, numericValue: num };
          }
        }
      }
    });

    return {
      metricByRegionCode: map,
      minVal: vals.length ? Math.min(...vals) : null,
      maxVal: vals.length ? Math.max(...vals) : null,
      availableStateCount: availCount,
    };
  }, [regionDataByCode, activeMetricCode]);

  const getStateInfo = (st) => {
    const dbReg = regionDataByCode[st.regionCode] || null;
    const isDbRegistered = Boolean(dbReg) || PRIORITY_DB_STATE_CODES.has(st.regionCode);
    const hasData = Boolean(dbReg && dbReg.observation_count > 0 && dbReg.status === 'AVAILABLE');
    const metric = metricByRegionCode[st.regionCode] || null;
    const coverageClassification =
      dbReg?.coverage_classification ||
      (hasData ? 'INTEGRATED_OFFICIAL_DATA' : 'OFFICIAL_EXISTS_AWAITING_INGESTION');

    return {
      ...st,
      dbReg,
      isDbRegistered,
      hasData,
      observationCount: dbReg?.observation_count ?? 0,
      quarantinedCount: dbReg?.quarantined_count ?? 0,
      status: dbReg?.status || 'AWAITING_OFFICIAL_DATA',
      coverageClassification,
      lgdCode: dbReg?.lgd_code || null,
      validFrom: dbReg?.valid_from || null,
      metric,
      formattedValue: metric ? formatMetricValue(metric.numericValue, metric.unit_symbol) : null,
    };
  };

  const getFillColor = (info, isSelected, isHovered) => {
    // Selected state ALWAYS takes highest visual precedence (hover never overrides selected)
    if (isSelected) return themeColors.mapSelected;

    // If official state observations exist for this state, use 5-tier olive choropleth
    if (info.hasData && info.metric && minVal !== null && maxVal !== null) {
      if (isHovered) return themeColors.mapSageHover;
      const { tier1, tier2, tier3, tier4, tier5 } = themeColors.mapScale;
      if (maxVal === minVal) return tier4;
      const ratio = (info.metric.numericValue - minVal) / (maxVal - minVal);
      if (ratio >= 0.8) return tier5;
      if (ratio >= 0.6) return tier4;
      if (ratio >= 0.4) return tier3;
      if (ratio >= 0.2) return tier2;
      return tier1;
    }

    if (info.hasData) {
      return isHovered ? themeColors.mapSageHover : themeColors.mapScale.tier3;
    }

    // When some states have data OR user switches to 'availability' gap lens, show neutral muted grey
    if (availableStateCount > 0 || colorMode === 'availability') {
      return isHovered ? themeColors.mapUnavailableHover : themeColors.mapUnavailable;
    }

    // Default Economic Pulse Sage Atlas palette (muted sage/olive green + darker olive hover)
    return isHovered ? themeColors.mapSageHover : themeColors.mapSageBase;
  };

  const zoomAroundPoint = (nextScale, svgX = SVG_W / 2, svgY = SVG_H / 2) => {
    setCamera((prev) => {
      const clampedScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale));
      const mx = (svgX - prev.tx) / prev.scale;
      const my = (svgY - prev.ty) / prev.scale;
      return clampCamera(clampedScale, svgX - clampedScale * mx, svgY - clampedScale * my);
    });
  };

  const handleResetAll = () => {
    setHoveredStateId(null);
    setCamera(INITIAL_CAMERA);
    if (onResetView) {
      onResetView();
    } else if (onSelectState) {
      onSelectState(null);
    }
  };

  const handleFocusSelected = () => {
    if (!selectedStateId) return;
    const target = INDIA_STATES_CATALOG.find((s) => s.id === selectedStateId);
    if (target) {
      setCamera((prev) => getFocusCameraForState(target, Math.max(1.8, prev.scale)));
    }
  };

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origCamera: camera,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active || camera.scale <= 1.02 || !svgRef.current) return;
    const dxPx = e.clientX - dragRef.current.startX;
    const dyPx = e.clientY - dragRef.current.startY;
    if (Math.hypot(dxPx, dyPx) > 6) {
      dragRef.current.moved = true;
      setIsDragging(true);
    }
    if (!dragRef.current.moved) return;

    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dxSvg = dxPx * (SVG_W / rect.width);
    const dySvg = dyPx * (SVG_H / rect.height);

    setCamera(
      clampCamera(
        dragRef.current.origCamera.scale,
        dragRef.current.origCamera.tx + dxSvg,
        dragRef.current.origCamera.ty + dySvg
      )
    );
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const handleWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey && camera.scale <= 1.02) return;
    e.preventDefault();
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const rx = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const ry = ((e.clientY - rect.top) / rect.height) * SVG_H;
    const factor = e.deltaY < 0 ? 1.2 : 0.84;
    zoomAroundPoint(camera.scale * factor, rx, ry);
  };

  const hoveredInfo = useMemo(() => {
    if (!hoveredStateId) return null;
    const st = INDIA_STATES_CATALOG.find((item) => item.id === hoveredStateId);
    return st ? getStateInfo(st) : null;
  }, [hoveredStateId, regionDataByCode, metricByRegionCode]);

  const activeStateInfo = useMemo(() => {
    if (!selectedStateId) return null;
    const st = INDIA_STATES_CATALOG.find((item) => item.id === selectedStateId);
    return st ? getStateInfo(st) : null;
  }, [selectedStateId, regionDataByCode, metricByRegionCode]);

  const statesGroup = useMemo(
    () => INDIA_STATES_CATALOG.filter((s) => !s.isUnionTerritory),
    []
  );
  const utsGroup = useMemo(
    () => INDIA_STATES_CATALOG.filter((s) => s.isUnionTerritory),
    []
  );

  return (
    <div className="relative w-full flex flex-col bg-card rounded-3xl border border-soft-olive p-4 sm:p-6 shadow-sm">
      {/* Map Header & Controls */}
      <div className="w-full flex flex-col gap-3 pb-4 mb-2 border-b border-soft-olive">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-olive-700 font-bold">
              {t('atlas.boundariesBadge')}
            </span>
            <h4 className="text-base sm:text-lg font-bold font-serif text-deep-olive">
              {t('atlas.mapHeading')}
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
            {availableStateCount === 0 && (
              <div
                className="inline-flex rounded-lg border border-soft-olive bg-warm-white p-0.5 text-[10px] font-mono"
                role="group"
                aria-label="Map fill layer mode"
              >
                <button
                  type="button"
                  onClick={() => setColorMode('sage')}
                  className={`px-2 py-1 rounded-md font-semibold transition ${
                    colorMode === 'sage'
                      ? 'bg-olive-800 text-white'
                      : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  {t('atlas.sageAtlas')}
                </button>
                <button
                  type="button"
                  onClick={() => setColorMode('availability')}
                  className={`px-2 py-1 rounded-md font-semibold transition ${
                    colorMode === 'availability'
                      ? 'bg-olive-800 text-white'
                      : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  {t('atlas.dataGaps')}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => zoomAroundPoint(camera.scale * 1.28)}
              className="p-1.5 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive text-charcoal transition"
              title={t('atlas.zoomIn')}
              aria-label={t('atlas.zoomIn')}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => zoomAroundPoint(camera.scale / 1.28)}
              disabled={camera.scale <= 1.02}
              className="p-1.5 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive disabled:opacity-40 text-charcoal transition"
              title={t('atlas.zoomOut')}
              aria-label={t('atlas.zoomOut')}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleFocusSelected}
              disabled={!selectedStateId}
              className="p-1.5 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive disabled:opacity-40 text-charcoal transition"
              title={t('atlas.focusSelected')}
              aria-label={t('atlas.focusSelected')}
            >
              <Crosshair className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetAll}
              className="px-2.5 py-1.5 rounded-lg border border-soft-olive bg-pale-olive hover:bg-light-olive text-olive-800 text-[11px] font-mono font-semibold inline-flex items-center gap-1 transition"
              title={t('atlas.resetIndia')}
              aria-label={t('atlas.resetIndia')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('atlas.resetIndia')}</span>
            </button>
          </div>
        </div>

        {/* View Mode Switch & National Hotspot Pin Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          {activeStateInfo ? (
            <div className="inline-flex rounded-xl border border-soft-olive bg-warm-white p-0.5">
              <button
                type="button"
                onClick={() => setMapMode('auto')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                  mapMode === 'auto' ? 'bg-olive-800 text-white' : 'text-muted-grey hover:text-charcoal'
                }`}
              >
                {t('atlas.stateDistrictView')}
              </button>
              <button
                type="button"
                onClick={() => setMapMode('india')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                  mapMode === 'india' ? 'bg-olive-800 text-white' : 'text-muted-grey hover:text-charcoal'
                }`}
              >
                {t('atlas.allIndiaPosition')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowAllIndiaHotspots((v) => !v)}
              className={`px-2.5 py-1 rounded-xl border font-semibold inline-flex items-center gap-1.5 transition ${
                showAllIndiaHotspots
                  ? 'bg-pale-olive border-olive-600 text-olive-900'
                  : 'bg-warm-white border-soft-olive text-muted-grey'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {showAllIndiaHotspots
                  ? t('atlas.hideHotspots', { count: allHotspots.length })
                  : t('atlas.showHotspots', { count: allHotspots.length })}
              </span>
            </button>
          )}
        </div>

        {/* Quick State / UT Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <select
            value={selectedStateId || ''}
            onChange={(e) => onSelectState && onSelectState(e.target.value || null)}
            className="text-xs font-mono font-medium text-charcoal bg-warm-white border border-soft-olive rounded-xl px-3 py-1.5 outline-none focus:border-olive-600 shadow-2xs w-full sm:w-auto"
            aria-label={t('atlas.allIndiaOption')}
          >
            <option value="">{t('atlas.allIndiaOption')}</option>
            <optgroup label={t('atlas.statesGroup')}>
              {statesGroup.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.regionCode})
                </option>
              ))}
            </optgroup>
            <optgroup label={t('atlas.utsGroup')}>
              {utsGroup.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.regionCode})
                </option>
              ))}
            </optgroup>
          </select>

          <div className="text-[11px] font-mono text-muted-grey">
            {availableStateCount > 0 ? (
              <span>
                Metric:{' '}
                <strong className="text-olive-800">
                  {activeMetricLabel || activeMetricCode || 'Verified Latest'}
                </strong>
              </span>
            ) : (
              <span>Zoom: {Math.round(camera.scale * 100)}% • Click any state to inspect</span>
            )}
          </div>
        </div>
      </div>

      {/* State-to-District & Hotspot Vector Canvas OR All-India SVG Atlas */}
      {activeStateInfo && mapMode === 'auto' ? (
        <StateDistrictMapCanvas
          stateMeta={activeStateInfo}
          hotspots={allHotspots.filter((h) => h.region_code === activeStateInfo.regionCode)}
          selectedHotspotId={selectedHotspotId}
          onSelectHotspot={onSelectHotspot}
          selectedDistrictName={selectedDistrictName}
          onSelectDistrict={onSelectDistrict}
          onBackToIndia={handleResetAll}
        />
      ) : (
      <div
        className={`relative w-full max-w-[580px] mx-auto aspect-[600/680] flex items-center justify-center rounded-2xl border border-soft-olive/80 overflow-hidden select-none touch-pan-y ${
          camera.scale > 1.02 ? 'cursor-grab active:cursor-grabbing touch-none' : ''
        }`}
        style={{ backgroundColor: themeColors.mapBg }}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-full"
          role="img"
          aria-label="Interactive state-level map of India"
          onDoubleClick={(e) => {
            if (!svgRef.current) return;
            const rect = svgRef.current.getBoundingClientRect();
            const rx = ((e.clientX - rect.left) / rect.width) * SVG_W;
            const ry = ((e.clientY - rect.top) / rect.height) * SVG_H;
            if (camera.scale >= 1.9) {
              setCamera(INITIAL_CAMERA);
            } else {
              zoomAroundPoint(2.0, rx, ry);
            }
          }}
        >
          <g
            className={`ep-map-viewport ${isDragging ? 'is-dragging' : ''}`}
            style={{
              transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.scale})`,
              transformOrigin: '0px 0px',
            }}
          >
            {INDIA_STATES_CATALOG.map((st) => {
              const info = getStateInfo(st);
              const isSelected = selectedStateId === st.id;
              const isHovered = hoveredStateId === st.id;
              const isCompared = comparedSet.has(st.regionCode);
              const fillColor = getFillColor(info, isSelected, isHovered);
              const showLabel = !SMALL_UT_LABEL_HIDE_IDS.has(st.id) || camera.scale >= 1.6;

              const strokeColor = isSelected
                ? themeColors.mapSelectedStroke
                : isHovered
                  ? themeColors.mapHoverStroke
                  : isCompared
                    ? themeColors.primaryOlive
                    : themeColors.mapStroke;

              const strokeWidth = isSelected
                ? 2.2
                : isHovered
                  ? 1.4
                  : isCompared
                    ? 1.4
                    : 0.9;

              return (
                <g
                  key={st.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${info.name} (${info.regionCode}) - ${
                    info.hasData ? 'Official data available' : 'Official data currently unavailable'
                  }`}
                  className="cursor-pointer outline-none"
                  onClick={() => {
                    if (dragRef.current.moved) return;
                    onSelectState && onSelectState(st.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectState && onSelectState(st.id);
                    }
                  }}
                  onMouseEnter={() => setHoveredStateId(st.id)}
                  onMouseLeave={() => setHoveredStateId(null)}
                  onFocus={() => setHoveredStateId(st.id)}
                  onBlur={() => setHoveredStateId(null)}
                  onTouchStart={() => setHoveredStateId(st.id)}
                >
                  <path
                    d={st.path}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={!isSelected && isCompared ? '3,2' : undefined}
                    strokeLinejoin="round"
                    className="ep-state-path"
                    style={{
                      filter: isSelected
                        ? 'drop-shadow(0 3px 8px rgba(63, 74, 48, 0.35))'
                        : isHovered
                          ? 'drop-shadow(0 1px 4px rgba(63, 74, 48, 0.18))'
                          : undefined,
                    }}
                  />

                  {showLabel && st.centroid && (
                    <text
                      x={st.centroid[0]}
                      y={st.centroid[1]}
                      fill={
                        isSelected
                          ? themeColors.mapLabelSelected
                          : availableStateCount > 0 || colorMode === 'availability'
                            ? info.hasData
                              ? themeColors.mapLabelDefault
                              : themeColors.mapLabelMuted
                            : themeColors.mapLabelDefault
                      }
                      fontSize={(isSelected ? 9.4 : 8.1) / Math.pow(camera.scale, 0.4)}
                      fontWeight={isSelected ? '800' : '600'}
                      fontFamily="'JetBrains Mono', monospace"
                      textAnchor="middle"
                      dominantBaseline="central"
                      pointerEvents="none"
                      className="select-none ep-state-label"
                      style={{
                        textShadow: isSelected
                          ? '0 1px 2px rgba(0,0,0,0.55)'
                          : themeColors.isDark
                            ? '0 1px 2px rgba(0,0,0,0.85)'
                            : '0 1px 2px rgba(250,250,247,0.8)',
                      }}
                    >
                      {st.code}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Topmost non-occluded golden border ring for active selected state */}
            {activeStateInfo && (
              <path
                d={activeStateInfo.path}
                fill="none"
                stroke={themeColors.mapSelectedStroke}
                strokeWidth={2.2}
                strokeLinejoin="round"
                pointerEvents="none"
                className="ep-state-path"
              />
            )}

            {/* National Economic Hotspot Overlay Pins */}
            {showAllIndiaHotspots &&
              allHotspots.map((h) => {
                const [hx, hy] = projectLonLatToIndiaSvg(h.lon, h.lat);
                if (hx < 10 || hx > SVG_W - 10 || hy < 10 || hy > SVG_H - 10) return null;
                const isPinSel = selectedHotspotId === h.hotspot_id;
                return (
                  <g
                    key={h.hotspot_id}
                    transform={`translate(${hx}, ${hy})`}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      const st = INDIA_STATES_CATALOG.find((s) => s.regionCode === h.region_code);
                      if (st && onSelectState) onSelectState(st.id);
                      if (onSelectHotspot) onSelectHotspot(h);
                    }}
                  >
                    <circle
                      r={isPinSel ? 5.5 / camera.scale : 3.5 / camera.scale}
                      fill={isPinSel ? '#B45309' : '#1D4ED8'}
                      stroke="#FFFFFF"
                      strokeWidth={1.1 / camera.scale}
                    />
                    <title>{`${h.name} (${h.region_code})`}</title>
                  </g>
                );
              })}
          </g>
        </svg>

        {/* Smooth Floating Tooltip on Hover / Focus / Touch */}
        {hoveredInfo && (
          <div
            key={hoveredInfo.id}
            className="ep-map-tooltip absolute top-3 right-3 bg-card/95 backdrop-blur-md border border-soft-olive text-charcoal px-3.5 py-2.5 rounded-xl shadow-lg text-xs max-w-[235px] pointer-events-none z-20"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono font-bold uppercase text-olive-700">
                {hoveredInfo.level} • {hoveredInfo.regionCode}
              </span>
              {hoveredInfo.lgdCode && (
                <span className="text-[10px] font-mono text-muted-grey">
                  LGD {hoveredInfo.lgdCode}
                </span>
              )}
            </div>
            <div className="font-bold text-deep-olive font-serif text-sm mt-0.5">
              {hoveredInfo.name}
            </div>

            <div className="mt-1.5 pt-1.5 border-t border-soft-olive text-[11px] font-mono">
              {hoveredInfo.hasData && hoveredInfo.metric ? (
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-grey truncate">
                      {hoveredInfo.metric.short_label || hoveredInfo.metric.indicator_code}:
                    </span>
                    <span className="text-olive-700 font-bold shrink-0">
                      {hoveredInfo.formattedValue}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-grey">
                    Period: {hoveredInfo.metric.period} • {hoveredInfo.observationCount} obs
                  </div>
                </div>
              ) : hoveredInfo.coverageClassification === 'AWAITING_VALIDATION' ? (
                <div className="text-[11px] font-sans text-muted-grey">
                  <span className="inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-pale-olive border border-soft-olive text-accent-amber mr-1">
                    AWAITING_VALIDATION
                  </span>
                  <span className="block mt-1">
                    {hoveredInfo.quarantinedCount} staged row(s) awaiting DQ shock review
                  </span>
                </div>
              ) : hoveredInfo.coverageClassification === 'GENUINELY_UNAVAILABLE' ? (
                <div className="text-[11px] font-sans text-muted-grey">
                  <span className="inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-warm-white border border-soft-olive text-muted-grey mr-1">
                    GENUINELY_UNAVAILABLE
                  </span>
                  <span className="block mt-1">
                    No standalone official release for this boundary/period
                  </span>
                </div>
              ) : hoveredInfo.hasData ? (
                <div className="text-[11px] font-sans text-muted-grey">
                  <span className="inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-pale-olive border border-soft-olive text-olive-800 mr-1">
                    OFFICIAL_EXISTS_AWAITING_INGESTION
                  </span>
                  <span className="block mt-1">
                    {hoveredInfo.observationCount} verified obs loaded in other pillars; this metric awaits RBI/MoSPI ingestion
                  </span>
                </div>
              ) : (
                <div className="text-[11px] font-sans text-muted-grey">
                  <span className="inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-pale-olive border border-soft-olive text-charcoal mr-1">
                    OFFICIAL_EXISTS_AWAITING_INGESTION
                  </span>
                  <span className="block mt-1">Official RBI/MoSPI publication awaits ingestion</span>
                </div>
              )}
            </div>

            <div className="text-[10px] text-olive-700 mt-1 italic font-sans text-right">
              {selectedStateId === hoveredInfo.id ? t('atlas.currentlySelected') : t('atlas.clickToInspect')}
            </div>
          </div>
        )}

        {camera.scale > 1.02 && (
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-card/90 border border-soft-olive text-[10px] font-mono text-muted-grey pointer-events-none">
            {t('atlas.dragZoomHint')}
          </div>
        )}
      </div>
      )}

      {/* Clear Map Legend & Active Selection Indicator */}
      <div className="w-full pt-3 mt-3 border-t border-soft-olive space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-muted-grey">
          <div className="flex flex-wrap items-center gap-3">
            {/* Base Sage Olive */}
            <div className="flex items-center gap-1.5">
              <span
                className="w-3.5 h-3 rounded border border-soft-olive inline-block"
                style={{ backgroundColor: themeColors.mapSageBase }}
              />
              <span>{t('atlas.legendSageBase')}</span>
            </div>

            {/* Selected State */}
            <div className="flex items-center gap-1.5">
              <span
                className="w-3.5 h-3 rounded inline-block"
                style={{
                  backgroundColor: themeColors.mapSelected,
                  border: `2px solid ${themeColors.mapSelectedStroke}`,
                }}
              />
              <span>{t('atlas.legendSelected')}</span>
            </div>

            {/* Verified Scale */}
            {availableStateCount > 0 && (
              <div className="flex items-center gap-1.5">
                <div className="flex items-center h-3 rounded overflow-hidden border border-soft-olive">
                  <span className="w-3 h-full" style={{ backgroundColor: themeColors.mapScale.tier1 }} />
                  <span className="w-3 h-full" style={{ backgroundColor: themeColors.mapScale.tier3 }} />
                  <span className="w-3 h-full" style={{ backgroundColor: themeColors.mapScale.tier5 }} />
                </div>
                <span>{t('atlas.legendVerified')}</span>
              </div>
            )}

            {/* Unavailable Grey */}
            <div className="flex items-center gap-1.5">
              <span
                className="w-3.5 h-3 rounded border border-soft-olive inline-block"
                style={{ backgroundColor: themeColors.mapUnavailable }}
              />
              <span>{t('atlas.legendUnavailable')}</span>
            </div>

            {/* Compared Outline */}
            <div className="flex items-center gap-1.5">
              <span
                className="w-3.5 h-3 rounded inline-block bg-transparent"
                style={{ border: `1.5px dashed ${themeColors.primaryOlive}` }}
              />
              <span>{t('atlas.legendCompared')}</span>
            </div>
          </div>

          <span className="bg-pale-olive text-olive-800 px-2.5 py-0.5 rounded-md border border-soft-olive font-semibold">
            {activeStateInfo
              ? `${t('atlas.selectedPrefix')} ${activeStateInfo.name} (${activeStateInfo.regionCode})`
              : t('atlas.allIndiaOverview')}
          </span>
        </div>
      </div>
    </div>
  );
}

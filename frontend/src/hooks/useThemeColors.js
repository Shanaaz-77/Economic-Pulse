import { useState, useEffect } from 'react';

/**
 * useThemeColors — Synchronizes chart, SVG, and canvas colors with the active theme.
 * Listens to documentElement class changes ('dark') and provides theme-reactive color palettes.
 */
export function useThemeColors() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    return () => observer.disconnect();
  }, []);

  return {
    isDark,
    theme: isDark ? 'dark' : 'light',
    // Charts: Cartesian Grid, Axis, Text & Cursor
    gridStroke: isDark ? '#2E3A27' : '#E1E5D8',
    axisStroke: isDark ? '#46563B' : '#CBD3BD',
    axisText: isDark ? '#9FA996' : '#74786E',
    tooltipCursor: isDark ? '#4F5E3E' : '#9EAE82',
    baselineStroke: isDark ? '#6B7A60' : '#A0A595',

    // Modal & Card surfaces
    cardBg: isDark ? '#192015' : '#FFFFFF',
    cardBorder: isDark ? '#2E3A27' : '#E1E5D8',
    cardText: isDark ? '#EBF0E6' : '#292D27',
    mutedText: isDark ? '#9FA996' : '#74786E',
    headingText: isDark ? '#E2EAD8' : '#414B32',

    // Primary Brand & Accents
    primaryOlive: isDark ? '#8EA764' : '#687747',
    deepOlive: isDark ? '#E2EAD8' : '#3F4A30',
    lightOlive: isDark ? '#263220' : '#E9EDDF',

    // Map Choropleth & SVG boundaries (Original Economic Pulse Olive Palette)
    mapBg: isDark ? '#151B12' : '#FAFAF7',
    mapSageBase: isDark ? '#435538' : '#A9B890',
    mapSageHover: isDark ? '#5C734B' : '#7D8D5C',
    mapUnavailable: isDark ? '#2B3128' : '#D5D9D2',
    mapUnavailableHover: isDark ? '#3A4236' : '#C3C8BF',
    mapSelected: isDark ? '#6B8455' : '#3F4A30',
    mapSelectedStroke: '#C5A059',
    mapHover: isDark ? '#688253' : '#7D8D5C',
    mapStroke: isDark ? '#1A2216' : '#FAFAF7',
    mapHoverStroke: isDark ? '#B5C896' : '#546237',
    mapLabelSelected: '#FFFFFF',
    mapLabelDefault: isDark ? '#EBF0E6' : '#292D27',
    mapLabelMuted: isDark ? '#A6B0A0' : '#4F544B',

    // Choropleth 5-tier scales
    mapScale: isDark ? {
      tier1: '#2E3B26',
      tier2: '#4B5F3E',
      tier3: '#6B8455',
      tier4: '#8EA764',
      tier5: '#B5C896'
    } : {
      tier1: '#CBD3BD',
      tier2: '#9EAE82',
      tier3: '#7D8D5C',
      tier4: '#687747',
      tier5: '#546237'
    }
  };
}

export default useThemeColors;

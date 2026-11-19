import React, { useEffect, useState, useRef, useCallback } from 'react';
import flagSunsetPristine from '../assets/flag_sunset_pristine.jpg';

/**
 * CinematicIntro — World-Class Documentary Opening for Economic Pulse
 *
 * Implements a 5-scene cinematic storyboard:
 * - SCENE 1 (0.0s – 1.2s): Atmosphere — Golden sunset sky and ambient warmth dissolve from darkness.
 * - SCENE 2 & 3 (1.2s – 4.5s): The Flag Reveal & Cinematic Moment — The Indian National Flag is the
 *   undivided hero of the screen. Large, photorealistic, flying from a stainless steel flagpole against
 *   misty hills and setting sun. Natural fabric texture, rich saffron, pure white, authentic green,
 *   and 24-spoke Navy Blue Ashoka Chakra. No text distractions.
 * - SCENE 4 (4.5s – 7.0s): Economic Pulse Brand Reveal — Sophisticated transition revealing:
 *   * Telemetry ECG Waveform in deep olive green with subtle ambient aura.
 *   * ECONOMIC PULSE in premium serif typography (appears EXACTLY ONCE).
 *   * INTELLIGENCE LAYER frosted glass pill badge (appears EXACTLY ONCE).
 *   * "Understand the Economy. Question the Claims. Explore the Trade-offs." in italic serif (appears EXACTLY ONCE).
 *   * Synchronized loading section: spinner, "Loading Economic Pulse...", slim progress bar, and percentage.
 * - SCENE 5 (7.0s – 7.6s): Enter Economic Pulse — Seamless 0.65s cubic-bezier fade into the live dashboard.
 * - Full accessibility: Esc/Space skip, "Skip Intro" button, reduced-motion support.
 * - Strictly in-memory lifecycle: plays on every browser refresh / reload, never on internal navigation.
 */

export default function CinematicIntro({ onComplete }) {
  // Cinematic phases:
  // 0: Scene 1 Atmosphere (darkness to golden sunset glow)
  // 1: Scene 2 & 3 Flag Hero Moment (flag commands the screen, no text)
  // 2: Scene 4 Brand Reveal & Progress (branding and loading indicator fade in)
  // 3: Scene 5 Transition into Dashboard
  const [phase, setPhase] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  // Check prefers-reduced-motion
  const prefersReducedMotion = useRef(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ).current;

  // Complete handler - strictly in-memory (no storage persistence)
  const handleFinish = useCallback(() => {
    if (isExiting) return;
    setIsExiting(true);
    setTimeout(() => {
      onComplete();
    }, 650);
  }, [isExiting, onComplete]);

  // Keyboard navigation (Esc, Space, or Enter to skip immediately)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setProgress(100);
        handleFinish();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleFinish]);

  // Cinematic Timeline Orchestration
  useEffect(() => {
    if (prefersReducedMotion) {
      setPhase(2);
      setProgress(100);
      const timer = setTimeout(() => handleFinish(), 1500);
      return () => clearTimeout(timer);
    }

    // Scene 1: Atmosphere (0ms -> 1200ms)
    // Scene 2 & 3: Flag Hero Reveal (1200ms -> 4400ms)
    const t1 = setTimeout(() => setPhase(1), 1200);

    // Scene 4: Brand Reveal & Loading (4400ms -> 7000ms)
    const t2 = setTimeout(() => setPhase(2), 4400);

    // Scene 5: Transition into App (7200ms)
    const t3 = setTimeout(() => handleFinish(), 7200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [handleFinish, prefersReducedMotion]);

  // Synchronized Progress Bar Animation (Active during Phase 2)
  useEffect(() => {
    if (phase < 2) return;

    let animId;
    const startTime = performance.now();
    const duration = 2400; // 2.4 seconds to reach 100%

    const updateProgress = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1.0);

      // Smooth cubic ease-out progression
      const ease = 1 - Math.pow(1 - t, 3);
      const currentVal = Math.min(Math.round(ease * 100), 100);
      setProgress(currentVal);

      if (t < 1.0) {
        animId = requestAnimationFrame(updateProgress);
      }
    };

    animId = requestAnimationFrame(updateProgress);
    return () => cancelAnimationFrame(animId);
  }, [phase]);

  return (
    <div
      className="intro-overlay"
      style={{
        opacity: isExiting ? 0 : 1,
        transition: 'opacity 0.65s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
      aria-label="Indian National Flag opening and Economic Pulse platform launch"
      role="dialog"
      aria-modal="true"
    >
      {/* Skip button — always accessible */}
      <button
        onClick={() => {
          setProgress(100);
          handleFinish();
        }}
        className="absolute top-5 right-6 text-xs font-mono text-slate-800 hover:text-black transition-all z-50 border border-black/20 bg-white/75 hover:bg-white/95 px-4 py-1.5 rounded-full backdrop-blur-md flex items-center space-x-1.5 shadow-sm active:scale-95"
        aria-label="Skip introduction"
      >
        <span className="font-semibold tracking-wide">Skip Intro</span>
        <span className="text-slate-600 text-[10px]">↓</span>
      </button>

      {/* FULL-BLEED PHOTOREALISTIC BASE SCENE (Flag on Left + Sunset Landscape on Right) */}
      <div
        className="absolute inset-0 w-full h-full overflow-hidden select-none pointer-events-none transition-opacity duration-1000 ease-out"
        style={{
          opacity: phase >= 0 ? 1 : 0,
        }}
      >
        <img
          src={flagSunsetPristine}
          alt="The National Flag of India flying during sunset over hills"
          className="w-full h-full object-cover object-center transition-transform duration-[8000ms] ease-out"
          style={{
            transform: phase >= 1 ? 'scale(1.025)' : 'scale(1.0)',
            willChange: 'transform',
          }}
        />

        {/* Subtle Warm Outdoor Ambient Light Vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at 72% 82%, rgba(255, 200, 100, 0.08) 0%, transparent 60%)',
          }}
        />
      </div>

      {/* SCENE 2 & 3: SUBTLE MAJESTIC SOVEREIGN INDICATOR (Active during Flag Hero Moment) */}
      <div
        className="absolute bottom-6 left-8 z-30 pointer-events-none transition-all duration-1000"
        style={{
          opacity: phase === 1 ? 0.9 : 0,
          transform: phase === 1 ? 'translateY(0)' : 'translateY(8px)',
        }}
      >
        <div className="flex items-center space-x-2.5 px-3.5 py-1.5 rounded-full bg-black/25 border border-white/20 backdrop-blur-md text-white text-[11px] font-mono tracking-[0.2em] uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF9933] animate-pulse" />
          <span className="font-semibold">Republic of India · National Economic Pulse</span>
        </div>
      </div>

      {/* SCENE 4: RIGHT SIDE — ECONOMIC PULSE BRANDING & SYNCHRONIZED LOADING SECTION */}
      {/* Revealed smoothly in Scene 4 — ZERO text collision or duplication */}
      <div
        className="absolute inset-y-0 right-0 w-full md:w-[50%] lg:w-[46%] flex flex-col justify-center items-center text-center px-6 sm:px-10 z-20 select-none pointer-events-auto transition-all duration-1000 ease-out"
        style={{
          opacity: phase >= 2 ? 1 : 0,
          transform: phase >= 2 ? 'translateY(0)' : 'translateY(14px)',
        }}
      >
        <div className="max-w-md w-full flex flex-col items-center">

          {/* 1. Telemetry ECG Waveform Icon in Olive Green with glowing aura */}
          <div className="mb-2 sm:mb-2.5 relative flex items-center justify-center">
            <svg width="48" height="38" viewBox="0 0 64 48" fill="none" className="drop-shadow-xs">
              <path
                d="M6 24H18L23 30L31 8L39 38L45 24H58"
                stroke="#3F502B"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="18" cy="24" r="3.2" fill="#3F502B" />
              <circle cx="58" cy="24" r="3.2" fill="#3F502B" />
            </svg>
          </div>

          {/* 2. Brand Title: ECONOMIC PULSE (Appears EXACTLY ONCE) */}
          <h1
            className="font-serif font-bold text-[#2A371E] leading-tight tracking-[0.08em] drop-shadow-xs whitespace-nowrap"
            style={{
              fontSize: 'clamp(28px, 3.2vw, 44px)',
              fontFamily: 'Playfair Display, Georgia, "Times New Roman", serif',
            }}
          >
            ECONOMIC PULSE
          </h1>

          {/* 3. Capsule Badge: INTELLIGENCE LAYER flanked by horizontal hairline wings (Appears EXACTLY ONCE) */}
          <div className="flex items-center space-x-2.5 sm:space-x-3 my-2.5 sm:my-3">
            <div className="w-8 sm:w-12 h-[1px] bg-[#3F502B]/35" />
            <div className="px-4 py-1 rounded-full bg-white/60 border border-[#3F502B]/30 backdrop-blur-xs shadow-2xs">
              <span className="text-[10px] sm:text-xs font-mono font-semibold uppercase tracking-[0.22em] text-[#2A371E]">
                INTELLIGENCE LAYER
              </span>
            </div>
            <div className="w-8 sm:w-12 h-[1px] bg-[#3F502B]/35" />
          </div>

          {/* 4. Tagline: In italic serif (Appears EXACTLY ONCE) */}
          <p
            className="text-[#354326] text-xs sm:text-sm lg:text-base font-serif italic tracking-wide leading-snug max-w-sm"
            style={{
              fontFamily: 'Playfair Display, Georgia, "Times New Roman", serif',
            }}
          >
            Understand the Economy. Question the Claims.<br />
            Explore the Trade-offs.
          </p>

          {/* 5. Live Synchronized Loading Section (Properly Spaced & Positioned) */}
          <div className="mt-7 sm:mt-9 w-full max-w-[260px] sm:max-w-[300px] flex flex-col space-y-2">
            {/* Spinner and Status text */}
            <div className="flex items-center space-x-2 text-left justify-start">
              <div className="w-3.5 h-3.5 border-2 border-[#3F502B]/30 border-t-[#2A371E] rounded-full animate-spin shrink-0" />
              <span className="text-xs font-sans text-[#2A371E] font-medium tracking-wide">
                Loading Economic Pulse...
              </span>
            </div>

            {/* Slim olive-green progress bar with live percentage indicator */}
            <div className="flex items-center space-x-3">
              <div className="flex-1 h-2 rounded-full bg-black/15 overflow-hidden backdrop-blur-xs border border-white/50 shadow-inner">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4A5D35] via-[#5C7242] to-[#718C52] transition-all duration-150 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-[#2A371E] min-w-[32px] text-right">
                {progress}%
              </span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

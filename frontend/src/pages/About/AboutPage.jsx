import React from 'react';
import {
  Info, ShieldCheck, Cpu, Database, AlertCircle, Users,
  CheckCircle2, FileText, ExternalLink, Code
} from 'lucide-react';
import { ABOUT_DATA } from '../../data/aboutData';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AboutPage() {
  const { t } = useLanguage();
  return (
    <div className="space-y-8 animate-fadeIn pb-12 max-w-5xl mx-auto">
      {/* ── Page Header ── */}
      <div className="pb-4 border-b border-soft-olive">
        <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
          <Info className="w-3.5 h-3.5" />
          <span>MODULE 10: ABOUT ECONOMIC PULSE</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold font-serif text-deep-olive mt-1">
          {t('about.title')}
        </h1>
        <p className="text-sm text-charcoal/90 font-serif italic mt-1">
          {t('about.subtitle')}
        </p>
      </div>

      {/* ── 1. MISSION & PROBLEM STATEMENT ── */}
      <section className="bg-card rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs space-y-4">
        <div className="space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
            PROJECT CHARTER & PHILOSOPHY
          </span>
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
            Democratizing Evidence-Based Macroeconomic Literacy
          </h2>
          <p className="text-xs sm:text-sm text-charcoal font-sans leading-relaxed pt-1">
            {ABOUT_DATA.mission.visionStatement}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-2">
          <h4 className="text-xs font-bold font-serif text-deep-olive uppercase tracking-wide">
            Problem Statement: Why Economic Pulse Exists
          </h4>
          <p className="text-xs text-muted-grey font-sans leading-relaxed">
            {ABOUT_DATA.mission.problemStatement}
          </p>
        </div>

        <div className="space-y-2 pt-2">
          <h4 className="text-xs font-mono font-bold uppercase text-olive-800">
            Core Objectives:
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ABOUT_DATA.mission.coreObjectives.map((obj, idx) => (
              <div key={idx} className="flex items-start space-x-2.5 p-3 rounded-xl bg-pale-olive/50 border border-soft-olive text-xs font-sans text-charcoal">
                <CheckCircle2 className="w-4 h-4 text-olive-700 shrink-0 mt-0.5" />
                <span>{obj}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 2. DATA TRANSPARENCY & EDITORIAL PRINCIPLES ── */}
      <section className="bg-white rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs space-y-4">
        <div className="pb-2 border-b border-soft-olive">
          <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
            RIGOROUS PRINCIPLES
          </span>
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
            Four Pillars of Analytical Integrity
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ABOUT_DATA.principles.map((pr, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-pale-olive/40 border border-soft-olive space-y-1.5">
              <div className="text-xs font-bold font-serif text-deep-olive flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-olive-700" />
                <span>{pr.title}</span>
              </div>
              <p className="text-xs text-muted-grey font-sans leading-relaxed">
                {pr.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── 3. TECHNOLOGY STACK & SYSTEM ARCHITECTURE ── */}
      <section className="bg-white rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs space-y-4">
        <div className="pb-2 border-b border-soft-olive">
          <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
            TECHNICAL FOUNDATION
          </span>
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
            Modern Full-Stack Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ABOUT_DATA.technologyStack.map((tech, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-white border border-soft-olive flex items-start space-x-3">
              <Code className="w-4 h-4 text-olive-700 shrink-0 mt-1" />
              <div>
                <div className="text-xs font-bold font-serif text-charcoal">{tech.layer}</div>
                <div className="text-xs font-mono font-bold text-olive-800 mt-0.5">{tech.tech}</div>
                <div className="text-[11px] text-muted-grey font-sans mt-0.5">{tech.note}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 4. OFFICIAL DATA SOURCES & PROVENANCE ── */}
      <section className="bg-white rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs space-y-4">
        <div className="pb-2 border-b border-soft-olive flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
              OFFICIAL DATA CITATIONS
            </span>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
              Primary Institutional Data Sources
            </h2>
          </div>
          <Database className="w-5 h-5 text-olive-700" />
        </div>

        <div className="space-y-2.5">
          {ABOUT_DATA.dataSources.map((ds, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-pale-olive/50 border border-soft-olive text-xs">
              <div className="font-bold font-serif text-charcoal">{ds.name}</div>
              <div className="text-[11px] text-muted-grey font-sans mt-0.5">{ds.coverage}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 5. DOCUMENTED METHODOLOGICAL LIMITATIONS ── */}
      <section className="bg-white rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs space-y-4">
        <div className="pb-2 border-b border-soft-olive">
          <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
            EPISTEMIC BOUNDARIES
          </span>
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
            Methodological Constraints & Uncertainties
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ABOUT_DATA.limitations.map((lim, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-warm-white border border-soft-olive space-y-1">
              <div className="text-xs font-bold font-serif text-charcoal">{lim.title}</div>
              <p className="text-[11px] text-muted-grey font-sans leading-relaxed">{lim.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── 6. RESEARCH & ENGINEERING TEAM ── */}
      <section className="bg-white rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs space-y-4">
        <div className="pb-2 border-b border-soft-olive flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
              CONTRIBUTORS
            </span>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
              Project Development Team
            </h2>
          </div>
          <Users className="w-5 h-5 text-olive-700" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ABOUT_DATA.team.map((member, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-pale-olive/40 border border-soft-olive space-y-1">
              <div className="text-xs font-mono font-bold text-olive-800">{member.role}</div>
              <div className="text-sm font-bold font-serif text-charcoal">{member.name}</div>
              <p className="text-xs text-muted-grey font-sans leading-relaxed">{member.bio}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

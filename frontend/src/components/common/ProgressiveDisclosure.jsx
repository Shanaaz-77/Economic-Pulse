import React, { useState } from 'react';
import { ChevronDown, ChevronUp, BookOpen, ShieldCheck, Info, FileText, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

/**
 * Reusable Progressive Disclosure Accordion / Panel
 * Implements Layer 2 (Detailed Economic Analysis) and Layer 3 (Technical & Epistemic Details)
 */
export function DisclosureAccordion({
  title,
  subtitle,
  icon: Icon = FileText,
  badge = 'Detailed Analysis',
  badgeColor = 'olive', // 'olive' | 'gold' | 'charcoal'
  defaultOpen = false,
  children
}) {
  const { t, td } = useLanguage();
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const badgeStyles = {
    olive: 'bg-pale-olive text-olive-800 border-soft-olive',
    gold: 'bg-callout-amber-bg text-callout-amber-text border-callout-amber-border',
    charcoal: 'bg-warm-white text-charcoal border-soft-olive'
  };

  return (
    <div className="rounded-2xl border border-soft-olive bg-card overflow-hidden transition-all duration-300 shadow-2xs">
      <button
        onClick={() => setIsOpen(prev => !prev)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-pale-olive/40 transition-colors focus:outline-none"
        aria-expanded={isOpen}
      >
        <div className="flex items-center space-x-3.5 min-w-0 pr-3">
          <div className="w-8 h-8 rounded-xl bg-pale-olive flex items-center justify-center text-olive-800 shrink-0 border border-soft-olive shadow-2xs">
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${badgeStyles[badgeColor]}`}>
                {td(badge)}
              </span>
            </div>
            <h4 className="text-sm sm:text-base font-bold font-serif text-deep-olive mt-0.5 truncate">
              {td(title)}
            </h4>
            {subtitle && (
              <p className="text-xs text-muted-grey font-sans mt-0.5 line-clamp-1">
                {td(subtitle)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <span className="text-[11px] font-mono text-olive-700 font-semibold hidden sm:inline">
            {isOpen ? t('common.collapse', 'Collapse') : t('common.explore', 'Explore')}
          </span>
          <div className={`w-7 h-7 rounded-lg bg-pale-olive flex items-center justify-center text-olive-800 border border-soft-olive transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
      </button>

      {isOpen && (
        <div className="px-5 pb-5 pt-2 border-t border-soft-olive bg-warm-white animate-fadeIn">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Editorial Research Note Component (Publication Style)
 */
export function ResearchNote({
  title,
  source,
  children,
  category = 'RESEARCH MEMORANDUM'
}) {
  const { t, td } = useLanguage();
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-card border border-soft-olive shadow-2xs space-y-2 relative overflow-hidden">
      <div className="flex items-center justify-between border-b border-soft-olive pb-2">
        <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-olive-800">
          {td(category)}
        </span>
        {source && (
          <span className="text-[10px] font-mono text-muted-grey">
            {t('common.source', 'Source')}: {td(source)}
          </span>
        )}
      </div>
      {title && (
        <h4 className="text-sm font-bold font-serif text-deep-olive">
          {td(title)}
        </h4>
      )}
      <div className="text-xs text-charcoal font-sans leading-relaxed space-y-2">
        {children}
      </div>
    </div>
  );
}

/**
 * Contextual Action Pill Button (iOS Style Glassmorphic Trigger)
 */
export function ContextualActionPill({
  label,
  icon: Icon = ArrowRight,
  onClick,
  active = false
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition shadow-2xs active:scale-95 ${
        active
          ? 'bg-olive-800 text-white border border-olive-900'
          : 'bg-card/80 backdrop-blur-md border border-soft-olive text-olive-800 hover:bg-pale-olive hover:text-deep-olive'
      }`}
    >
      <span>{label}</span>
      <Icon className="w-3.5 h-3.5 shrink-0" />
    </button>
  );
}

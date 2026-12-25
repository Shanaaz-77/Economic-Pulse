import React from 'react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function DemoDataBadge({ inline = false, note = '' }) {
  const { t, td } = useLanguage();
  if (inline) {
    return (
      <span
        className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-pale-olive text-olive-800 border border-soft-olive shadow-2xs"
        title={t('modals.demoDataBadge')}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-olive-600 animate-pulse" />
        <span>{t('modals.demoDataBadge')}</span>
      </span>
    );
  }

  return (
    <div
      className="demo-banner px-3.5 py-2 rounded-xl text-xs font-mono flex items-center justify-between text-charcoal shadow-2xs my-2"
      role="status"
    >
      <div className="flex items-center space-x-2">
        <span className="demo-banner-badge px-2 py-0.5 rounded font-bold text-[9px] uppercase tracking-wider">
          {t('modals.demoDataShort')}
        </span>
        <span className="text-[11px] text-charcoal">
          {t('modals.demoDataNote')} {note ? td(note) : ''}
        </span>
      </div>
      <span className="text-[10px] text-muted-grey hidden sm:inline">
        MoSPI / RBI DBIE / SEBI
      </span>
    </div>
  );
}

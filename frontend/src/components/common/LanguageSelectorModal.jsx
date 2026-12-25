import React, { useEffect, useState } from 'react';
import { Check, Globe, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function LanguageSelectorModal({ isOpen, allowDismiss = false, onClose }) {
  const { language, confirmLanguage, t, supportedLanguages } = useLanguage();
  const [selected, setSelected] = useState(language || 'en');

  useEffect(() => {
    if (isOpen) {
      setSelected(language || 'en');
    }
  }, [isOpen, language]);

  useEffect(() => {
    if (!isOpen || !allowDismiss) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, allowDismiss, onClose]);

  if (!isOpen) return null;

  const descKeyMap = {
    en: 'language.englishDesc',
    hi: 'language.hindiDesc',
    te: 'language.teluguDesc',
  };

  const handleConfirm = () => {
    confirmLanguage(selected);
    if (onClose) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-selector-title"
      onClick={allowDismiss ? onClose : undefined}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-card border border-soft-olive shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-soft-olive bg-pale-olive/60 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-sidebar-olive text-white flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="language-selector-title"
                className="text-base font-bold font-serif text-deep-olive"
              >
                {t('language.promptTitle')}
              </h2>
              <p className="text-[11px] text-muted-grey mt-0.5">
                {t('language.promptSubtitle')}
              </p>
            </div>
          </div>
          {allowDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted-grey hover:text-deep-olive hover:bg-light-olive transition"
              aria-label={t('common.close')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Options */}
        <div className="p-5 space-y-2.5">
          {supportedLanguages.map((lang) => {
            const isSelected = selected === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setSelected(lang.code)}
                className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl border text-left transition ${
                  isSelected
                    ? 'bg-pale-olive border-olive-700 ring-2 ring-olive-600/25 shadow-2xs'
                    : 'bg-warm-white border-soft-olive hover:bg-pale-olive/50'
                }`}
                aria-pressed={isSelected}
              >
                <div className="flex items-center space-x-3">
                  <span
                    className={`w-9 h-9 rounded-lg font-mono text-xs font-bold flex items-center justify-center border ${
                      isSelected
                        ? 'bg-sidebar-olive text-white border-olive-800'
                        : 'bg-card text-deep-olive border-soft-olive'
                    }`}
                  >
                    {lang.shortCode}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-deep-olive">{lang.label}</div>
                    <div className="text-[11px] text-muted-grey mt-0.5">
                      {t(descKeyMap[lang.code])}
                    </div>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border transition ${
                    isSelected
                      ? 'bg-olive-700 border-olive-700 text-white'
                      : 'border-soft-olive bg-card'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-soft-olive bg-warm-white flex items-center justify-end space-x-2">
          {allowDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-charcoal hover:bg-pale-olive transition"
            >
              {t('common.cancel')}
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl text-xs font-semibold bg-sidebar-olive text-white hover:bg-olive-800 transition shadow-sm active:scale-[0.98]"
          >
            {t('language.confirmButton')}
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function ConfirmDialog({
  isOpen,
  title,
  description,
  impactNote,
  confirmLabel,
  cancelLabel,
  variant = 'warning', // 'warning' | 'danger' | 'olive'
  loading = false,
  requireReason = false,
  reason = '',
  onReasonChange,
  reasonPlaceholder,
  error = '',
  children,
  onConfirm,
  onCancel,
}) {
  const { t } = useLanguage();
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  const confirmButtonClass =
    variant === 'danger'
      ? 'bg-red-700 hover:bg-red-800 text-white'
      : variant === 'olive'
        ? 'bg-olive-700 hover:bg-olive-800 text-white'
        : 'bg-amber-700 hover:bg-amber-800 text-white';

  const canSubmit = !loading && (!requireReason || reason.trim().length >= 3);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => !loading && onCancel()}
    >
      <div
        className="bg-card border border-soft-olive rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-soft-olive bg-pale-olive/60 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-callout-amber-bg border border-callout-amber-border flex items-center justify-center text-callout-amber-text">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 id="confirm-dialog-title" className="text-base font-bold font-serif text-deep-olive">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-muted-grey hover:text-charcoal hover:bg-light-olive transition disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {description && (
            <p className="text-xs sm:text-sm text-charcoal font-sans leading-relaxed">{description}</p>
          )}

          {impactNote && (
            <div className="p-3 rounded-xl bg-callout-amber-bg border border-callout-amber-border text-xs text-callout-amber-text font-sans leading-relaxed">
              {impactNote}
            </div>
          )}

          {children}

          {requireReason && (
            <div className="space-y-1.5">
              <label
                htmlFor="confirm-reason-input"
                className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-olive-800"
              >
                Audit Reason (Required)
              </label>
              <input
                id="confirm-reason-input"
                type="text"
                value={reason}
                onChange={(e) => onReasonChange?.(e.target.value)}
                placeholder={reasonPlaceholder || t('cards.auditReasonPlaceholder')}
                disabled={loading}
                className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs text-charcoal placeholder-muted-grey focus:border-olive-600 outline-none"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-soft-olive bg-warm-white flex items-center justify-end space-x-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-soft-olive bg-card hover:bg-pale-olive text-xs font-semibold text-charcoal transition disabled:opacity-50"
          >
            {cancelLabel || t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canSubmit}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition shadow-xs disabled:opacity-50 disabled:cursor-not-allowed ${confirmButtonClass}`}
          >
            {loading ? t('cards.applying') : (confirmLabel || t('cards.confirmAction'))}
          </button>
        </div>
      </div>
    </div>
  );
}

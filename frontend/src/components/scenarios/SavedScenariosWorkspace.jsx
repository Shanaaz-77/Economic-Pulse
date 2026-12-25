import React, { useState } from 'react';
import {
  FolderOpen,
  Pencil,
  Copy,
  Trash2,
  Scale,
  Check,
  X,
  Clock,
  Lock,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function SavedScenariosWorkspace({
  isAuthenticated,
  savedScenarios = [],
  onReopen,
  onRename,
  onDuplicate,
  onDelete,
  onCompareAsB,
}) {
  const { t, td } = useLanguage();
  const [editingId, setEditingId] = useState(null);
  const [draftName, setDraftName] = useState('');

  return (
    <div className="bg-card rounded-3xl border border-soft-olive p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-soft-olive">
        <div>
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
            {t('scenarios.personalWorkspace', 'Personal Scenario Workspace')} ({savedScenarios.length})
          </div>
          <p className="text-[11px] text-muted-grey">
            {t('scenarios.personalWorkspaceDesc', 'PostgreSQL-persisted scenarios tied strictly to your authenticated account. Reopen, rename, duplicate, compare, or delete.')}
          </p>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive text-xs text-muted-grey flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-olive-700 shrink-0" />
          <span>
            {t('scenarios.guestSavedPrompt', 'Guest users can explore and simulate freely. Sign in via the top-right account menu to save, rename, duplicate, and manage persistent scenarios.')}
          </span>
        </div>
      ) : savedScenarios.length === 0 ? (
        <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive text-xs text-muted-grey font-mono">
          {t('scenarios.noSavedScenarios', 'No saved scenarios yet. Run a computable simulation and click "Save Scenario" to archive it here.')}
        </div>
      ) : (
        <div className="space-y-2">
          {savedScenarios.map((item) => {
            const isEditing = editingId === item.id;
            const pSum = item.primary_summary || {};
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        aria-label="Rename scenario"
                        className="flex-1 px-2.5 py-1 rounded-lg border border-olive-600 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (draftName.trim().length >= 2) {
                            await onRename(item.id, draftName.trim());
                            setEditingId(null);
                          }
                        }}
                        className="p-1.5 rounded-lg bg-olive-800 text-white"
                        title="Confirm rename"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1.5 rounded-lg border border-soft-olive bg-white text-muted-grey"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="font-bold font-serif text-sm text-charcoal truncate">
                      {item.scenario_name}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-muted-grey">
                    <span className="px-1.5 py-0.5 rounded bg-pale-olive text-olive-900">
                      {td(item.category_label)}
                    </span>
                    <span>
                      {pSum.driver_code} → {pSum.target_code}
                    </span>
                    {pSum.delta !== undefined && pSum.delta !== null && (
                      <span className="text-deep-olive font-semibold">
                        Δ {Number(pSum.delta) >= 0 ? '+' : ''}
                        {Number(pSum.delta).toFixed(3)} {pSum.target_unit}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.created_at?.slice(0, 10)}
                    </span>
                    <span>• {item.methodology_version}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReopen(item)}
                    className="px-2.5 py-1.5 rounded-xl bg-olive-800 text-white text-[11px] font-semibold hover:bg-olive-900 inline-flex items-center gap-1"
                  >
                    <FolderOpen className="w-3 h-3" /> {t('scenarios.reopenBtn', 'Reopen')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCompareAsB(item)}
                    className="px-2.5 py-1.5 rounded-xl border border-soft-olive bg-white text-[11px] font-mono text-charcoal hover:border-olive-600 inline-flex items-center gap-1"
                    title={t('scenarios.loadScenarioBTooltip', 'Load into Scenario B comparator slot')}
                  >
                    <Scale className="w-3 h-3" /> {t('scenarios.compareBtn', 'Compare')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setDraftName(item.scenario_name);
                    }}
                    className="p-1.5 rounded-xl border border-soft-olive bg-white text-muted-grey hover:text-charcoal"
                    title={t('common.rename', 'Rename')}
                    aria-label={t('scenarios.renameSavedAria', 'Rename saved scenario')}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicate(item.id)}
                    className="p-1.5 rounded-xl border border-soft-olive bg-white text-muted-grey hover:text-charcoal"
                    title={t('common.duplicate', 'Duplicate')}
                    aria-label={t('scenarios.duplicateSavedAria', 'Duplicate saved scenario')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="p-1.5 rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                    title={t('common.delete', 'Delete')}
                    aria-label={t('scenarios.deleteSavedAria', 'Delete saved scenario')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

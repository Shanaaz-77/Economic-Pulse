import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileSearch, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

function SeriesEvidenceCard({ label, meta, onInspectProvenance }) {
  const { t } = useLanguage();
  if (!meta) return null;
  return (
    <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2 text-xs font-mono">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold uppercase text-olive-800 text-[10px]">{label}</span>
        <span className="px-2 py-0.5 rounded bg-pale-olive border border-soft-olive text-[10px] text-charcoal">
          {meta.availability_status}
        </span>
      </div>
      <div className="text-sm font-serif font-bold text-deep-olive">{meta.title}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-muted-grey">
        <div>
          <strong className="text-charcoal">Source:</strong> {meta.institution_name}
        </div>
        <div>
          <strong className="text-charcoal">Dataset ID:</strong> {meta.dataset_code}
        </div>
        <div>
          <strong className="text-charcoal">Unit:</strong> {meta.unit_symbol} ({meta.unit_code})
        </div>
        <div>
          <strong className="text-charcoal">Geography:</strong> {meta.region_name} ({meta.region_code}) • {meta.geographic_scope}
        </div>
        <div>
          <strong className="text-charcoal">Frequency:</strong> {meta.frequency_name} ({meta.freq_code})
        </div>
        <div>
          <strong className="text-charcoal">Methodology:</strong> {meta.methodology_code || 'N/A'}
        </div>
        <div>
          <strong className="text-charcoal">Base / Price:</strong> {meta.base_year || 'None'} ({meta.price_basis || 'N/A'})
        </div>
        <div>
          <strong className="text-charcoal">Latest Period:</strong> {meta.latest_period_label || 'N/A'}
        </div>
        <div>
          <strong className="text-charcoal">Publication Date:</strong> {meta.publication_date || 'N/A'}
        </div>
        <div>
          <strong className="text-charcoal">Data Vintage:</strong> {meta.vintage_tag || 'N/A'}
        </div>
        <div>
          <strong className="text-charcoal">Validation:</strong> {meta.validation_status}
        </div>
        <div>
          <strong className="text-charcoal">DQ Disclosures:</strong> {meta.quarantined_count} quarantined · {meta.missing_period_count} missing
        </div>
      </div>
      {meta.latest_observation_id && (
        <div className="pt-2 border-t border-soft-olive flex justify-end">
          <button
            type="button"
            onClick={() => onInspectProvenance(meta.latest_observation_id)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-pale-olive hover:bg-light-olive border border-soft-olive text-[11px] font-semibold text-olive-800 transition"
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>{t('provenance.inspectRawSha')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function ComparisonProvenanceAccordion({
  relationship,
  onInspectProvenance,
  defaultOpen = false,
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(defaultOpen);

  if (!relationship) return null;

  return (
    <section className="bg-card rounded-3xl border border-soft-olive shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-5 sm:px-7 py-4 flex items-center justify-between gap-3 text-left hover:bg-pale-olive/35 transition"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-olive-700 shrink-0" />
          <div>
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-olive-800">
              {t('provenance.evidenceAccTitle')}
            </div>
            <div className="text-xs font-sans text-muted-grey">
              {t('provenance.evidenceAccSubtitle')}
            </div>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-olive-700 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-olive-700 shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-5 sm:px-7 pb-6 pt-2 border-t border-soft-olive space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SeriesEvidenceCard
              label={t('indicators.indicatorA')}
              meta={relationship.indicator_a}
              onInspectProvenance={onInspectProvenance}
            />
            <SeriesEvidenceCard
              label={t('indicators.indicatorB')}
              meta={relationship.indicator_b}
              onInspectProvenance={onInspectProvenance}
            />
          </div>
        </div>
      )}
    </section>
  );
}

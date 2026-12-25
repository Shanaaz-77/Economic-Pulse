import React, { useState } from 'react';
import { FileText, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import ScenarioService from '../../services/scenarioService';
import { useLanguage } from '../../i18n/LanguageContext';

export default function ResearchBriefPanel({ payloadForBrief, brief, onBriefLoaded }) {
  const { t, td } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const handleGenerate = async () => {
    setLoading(true);
    setErrMsg('');
    try {
      const data = await ScenarioService.generateResearchBrief(payloadForBrief);
      onBriefLoaded(data);
    } catch (err) {
      setErrMsg(err.message || 'Unable to generate research brief.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    setErrMsg('');
    try {
      await ScenarioService.downloadResearchBriefPdf(payloadForBrief);
    } catch (err) {
      setErrMsg(err.message || 'Unable to export PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-pale-olive/50 border border-soft-olive flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs space-y-0.5">
          <div className="font-bold font-serif text-deep-olive flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-olive-800" />
            <span>{t('scenarios.researchBriefHeader', '12-Section Research Brief Generator & Traceable PDF Export')}</span>
          </div>
          <p className="text-muted-grey">
            {t('scenarios.researchBriefDesc', 'Generates a formal structured economic memorandum with every numerical statement linked to its dataset, baseline period, or statistical estimation method.')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="px-3.5 py-2 rounded-xl bg-olive-800 text-white text-xs font-semibold hover:bg-olive-900 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{brief ? t('scenarios.refreshBrief', 'Refresh Brief') : t('scenarios.generateBrief', 'Generate 12-Section Brief')}</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleDownloadPdf}
            className="px-3.5 py-2 rounded-xl border border-olive-700 bg-white text-olive-900 text-xs font-semibold hover:bg-pale-olive disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingPdf ? t('scenarios.generatingPdf', 'Generating PDF...') : t('scenarios.exportPdf', 'Export PDF')}</span>
          </button>
        </div>
      </div>

      {errMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {td(errMsg)}
        </div>
      )}

      {!brief ? (
        <div className="p-8 rounded-2xl bg-card border border-soft-olive text-center text-xs text-muted-grey font-mono">
          {t('scenarios.briefEmptyPrompt', 'Click Generate 12-Section Brief to view the structured research report on screen, or click Export PDF directly.')}
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-soft-olive p-5 sm:p-6 space-y-5 text-xs">
          <div className="pb-3 border-b border-soft-olive">
            <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
              {t('scenarios.generatedAt', 'Generated')} {brief.generated_at} • {brief.methodology_version}
            </div>
            <h3 className="text-xl font-bold font-serif text-deep-olive mt-1">{td(brief.brief_title)}</h3>
            <p className="text-[11px] text-muted-grey mt-1">{td(brief.disclaimer)}</p>
          </div>

          <div className="space-y-4">
            {brief.sections.map((sec) => (
              <div key={sec.section_number} className="space-y-1.5">
                <h4 className="font-bold font-serif text-sm text-deep-olive">
                  {sec.section_number}. {td(sec.section_title)}
                </h4>
                <p className="text-charcoal leading-relaxed">{td(sec.content)}</p>
                {sec.bullet_points?.length > 0 && (
                  <ul className="list-disc pl-5 text-muted-grey space-y-0.5">
                    {sec.bullet_points.map((bp, i) => <li key={i}>{td(bp)}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {brief.traceable_numbers?.length > 0 && (
            <div className="pt-4 border-t border-soft-olive space-y-2">
              <div className="font-mono font-bold text-[10px] uppercase text-olive-800 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Numerical Traceability & Provenance Audit</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-soft-olive text-[10px] font-mono uppercase text-olive-800">
                      <th className="py-1.5 pr-2">Metric</th>
                      <th className="py-1.5 px-2">Value</th>
                      <th className="py-1.5 px-2">Classification</th>
                      <th className="py-1.5 pl-2">Origin / Period / Unit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brief.traceable_numbers.map((tn, i) => (
                      <tr key={i} className="border-b border-soft-olive/50">
                        <td className="py-2 pr-2 font-semibold text-charcoal">{tn.metric_label}</td>
                        <td className="py-2 px-2 font-mono font-bold text-deep-olive">{tn.value_display}</td>
                        <td className="py-2 px-2 font-mono text-[10px]">{tn.classification}</td>
                        <td className="py-2 pl-2 font-mono text-[10px] text-muted-grey">
                          {tn.source_or_method} ({tn.period_and_unit})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

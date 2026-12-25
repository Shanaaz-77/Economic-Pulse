import React from 'react';
import { X, Cpu, CheckCircle2, AlertTriangle, Layers, GitBranch, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const PRINCIPLES = [
  '1. Correlation is not causation.',
  '2. ML feature importance is not causal proof.',
  '3. Forecasts are estimates with uncertainty, not absolute facts.',
  '4. Policy simulations are conditional scenario estimates.',
  '5. Economic relationships change over time (structural breaks).',
  '6. Data revisions matter and vintages are explicitly tracked.',
  '7. Regional precision depends on actual survey data availability.',
  '8. Complex DL models must be benchmarked against simple statistical baselines.',
  '9. The system must continuously communicate uncertainty bands.',
  '10. The system must never make political party or government recommendations.'
];

export default function ArchitectureModal({ isOpen, onClose }) {
  const { t, td } = useLanguage();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292D27]/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#E1E5D8] max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="bg-[#3F4A30] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Cpu className="w-5 h-5 text-[#CBD3BD]" />
            <h2 className="text-lg font-serif font-bold tracking-tight">
              {t('modals.archTitle')}
            </h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1 hover:bg-[#51603F] rounded-lg transition text-[#BAC4AB] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6 bg-[#FAFAF7]">
          
          {/* Architecture Flow Diagram */}
          <div>
            <h3 className="text-xs font-mono uppercase font-bold text-[#687747] tracking-wider mb-3">
              {t('modals.pipelineFlow')}
            </h3>
            <div className="bg-[#F2F4EC] text-[#292D27] p-5 rounded-2xl font-mono text-xs space-y-3 border border-[#CBD3BD]">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white rounded-xl border border-[#CBD3BD] shadow-sm">
                <span className="text-[#3F4A30] font-bold">1. DATA SOURCES</span>
                <span className="text-[#74786E]">MOSPI • RBI • NSO • World Bank • CMIE • State DES</span>
              </div>
              <div className="text-center text-[#74786E] text-[11px]">↓ Validation, Harmonisation, Base-Year Normalisation</div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white rounded-xl border border-[#CBD3BD] shadow-sm">
                <span className="text-[#687747] font-bold">2. MACRO DATA WAREHOUSE & VINTAGE STORE</span>
                <span className="text-[#74786E]">Immutable versioning (2026-Q3-V1)</span>
              </div>
              <div className="text-center text-[#74786E] text-[11px]">↓ Feature Engineering & Lag Processing</div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 bg-white border border-[#CBD3BD] rounded-xl shadow-sm">
                  <span className="text-[#3F4A30] font-bold block mb-1">ML ANALYTICS ENGINE</span>
                  <p className="text-[11px] text-[#555C4F]">Random Forest • XGBoost • Anomaly Detection • SHAP Attributions</p>
                  <p className="text-[10px] text-[#74786E] mt-1">Role: Feature contributions, nonlinear elasticity, anomaly flags</p>
                </div>

                <div className="p-3.5 bg-white border border-[#CBD3BD] rounded-xl shadow-sm">
                  <span className="text-[#687747] font-bold block mb-1">DL FORECASTING ENGINE</span>
                  <p className="text-[11px] text-[#555C4F]">LSTM • GRU • Temporal Fusion Transformer (TFT)</p>
                  <p className="text-[10px] text-[#74786E] mt-1">Role: Long-range sequence modeling & quantile nowcasting</p>
                </div>
              </div>
              <div className="text-center text-[#74786E] text-[11px]">↓ Model Validation & Benchmarking vs Baseline ARIMA/VAR</div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white rounded-xl border border-[#CBD3BD] shadow-sm">
                <span className="text-[#8A5A20] font-bold">3. POLICY LAB & EXPLAINABILITY ENGINE</span>
                <span className="text-[#74786E]">Transmission channels • Uncertainty bands • Structural break alerts</span>
              </div>
              <div className="text-center text-[#74786E] text-[11px]">↓ Interactive Visual Rendering</div>

              <div className="p-3 bg-[#3F4A30] text-center rounded-xl font-semibold text-white shadow-sm">
                4. ECONOMIC PULSE INTERACTIVE UI LAYER
              </div>
            </div>
          </div>

          {/* 10 Scientific Principles */}
          <div>
            <h3 className="text-xs font-mono uppercase font-bold text-[#687747] tracking-wider mb-3">
              {t('modals.principlesTitle')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {PRINCIPLES.map((p, idx) => (
                <div key={idx} className="p-3 bg-white border border-[#E1E5D8] rounded-xl flex items-start space-x-2 shadow-sm">
                  <ShieldCheck className="w-4 h-4 text-[#687747] shrink-0 mt-0.5" />
                  <span className="font-medium text-[#292D27]">{td(p)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#FAF7F0] px-6 py-3 border-t border-[#E8DFC8] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-[#687747] hover:bg-[#546237] text-white rounded-xl text-xs font-semibold transition shadow-sm"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

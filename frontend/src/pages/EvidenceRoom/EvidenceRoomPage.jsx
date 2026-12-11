import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileCheck,
  Filter,
  RefreshCw,
} from 'lucide-react';
import EconomyService from '../../services/economyService';
import ProvenanceModal from '../../components/common/ProvenanceModal';
import ClaimSearchAndFiltersBar from '../../components/evidence/ClaimSearchAndFiltersBar';
import ClaimVerdictAndInterpretationPanel, {
  getOutcomeBadgeStyle,
} from '../../components/evidence/ClaimVerdictAndInterpretationPanel';
import ClaimEvidenceChartPanel from '../../components/evidence/ClaimEvidenceChartPanel';
import ClaimObservationsTablePanel from '../../components/evidence/ClaimObservationsTablePanel';
import ClaimMethodologyAndProvenancePanel from '../../components/evidence/ClaimMethodologyAndProvenancePanel';

const BASE_REGIONS = [
  { code: 'IND', name: 'India' },
  { code: 'USA', name: 'United States' },
  { code: 'WLD', name: 'World' },
  { code: 'CHN', name: 'China' },
  { code: 'GBR', name: 'United Kingdom' },
];

export default function EvidenceRoomPage({ evidenceMode = false }) {
  const [claims, setClaims] = useState([]);
  const [selectedDomain, setSelectedDomain] = useState('ALL');
  const [selectedCode, setSelectedCode] = useState('');
  const [regionOptions, setRegionOptions] = useState(BASE_REGIONS);

  // Interactive Draft Controls
  const [customClaim, setCustomClaim] = useState('');
  const [regionOverride, setRegionOverride] = useState('AUTO');
  const [startYear, setStartYear] = useState('');
  const [endYear, setEndYear] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  // Evaluation & Page state
  const [evaluatedClaim, setEvaluatedClaim] = useState(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [evalError, setEvalError] = useState('');

  const [sources, setSources] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inspectObsId, setInspectObsId] = useState(null);

  const abortRef = useRef(null);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      EconomyService.listClaims(),
      EconomyService.listSources(),
      EconomyService.getRegionalAnalysis().catch(() => null),
    ])
      .then(([claimsRes, sourcesRes, regRes]) => {
        if (!active) return;
        const list = claimsRes || [];
        setClaims(list);
        if (list.length) {
          setSelectedCode(list[0].claim_code);
          setCustomClaim(list[0].claim_text);
        }
        setSources(sourcesRes);
        if (regRes?.subnational_regions?.length) {
          const states = regRes.subnational_regions.map((s) => ({
            code: s.region_code,
            name: `${s.region_name} (State/UT)`,
          }));
          setRegionOptions([...BASE_REGIONS, ...states]);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load evidence claims or sources.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const domains = useMemo(() => {
    const uniq = Array.from(new Set(claims.map((c) => c.domain).filter(Boolean)));
    return ['ALL', ...uniq];
  }, [claims]);

  const filteredClaims = useMemo(() => {
    if (selectedDomain === 'ALL') return claims;
    return claims.filter((c) => c.domain === selectedDomain);
  }, [claims, selectedDomain]);

  const runEvaluation = useCallback(
    async ({ text, reg, sYr, eYr }) => {
      const q = (text || '').trim();
      if (q.length < 6) {
        setValidationError('Enter an economic claim of at least 6 characters to investigate.');
        setEvaluatedClaim(null);
        return;
      }
      if (sYr && !/^\d{4}$/.test(sYr)) {
        setValidationError('Start year must be a valid 4-digit year (e.g., 2018).');
        return;
      }
      if (eYr && !/^\d{4}$/.test(eYr)) {
        setValidationError('End year must be a valid 4-digit year (e.g., 2025).');
        return;
      }
      if (sYr && eYr && Number(sYr) > Number(eYr)) {
        setValidationError('Start year cannot be greater than End year.');
        return;
      }

      setValidationError('');
      setEvalError('');
      setEvalLoading(true);
      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const myReqId = ++reqSeqRef.current;

      try {
        const params = {};
        if (reg && reg !== 'AUTO') params.region_code = reg;
        if (sYr) params.start_year = Number(sYr);
        if (eYr) params.end_year = Number(eYr);
        const res = await EconomyService.evaluateClaim(q, params, { signal: ctrl.signal });
        if (reqSeqRef.current !== myReqId) return;
        setEvaluatedClaim(res);
        setIsDirty(false);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (reqSeqRef.current !== myReqId) return;
        setEvaluatedClaim(null);
        setEvalError(err.message || 'Claim evaluation failed.');
      } finally {
        if (reqSeqRef.current === myReqId) setEvalLoading(false);
      }
    },
    []
  );

  const invalidateDraft = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setEvalLoading(false);
    setEvaluatedClaim(null);
    setEvalError('');
    setValidationError('');
    setIsDirty(true);
  };

  const handleEvaluateClick = () => {
    runEvaluation({
      text: customClaim,
      reg: regionOverride,
      sYr: startYear,
      eYr: endYear,
    });
  };

  const handleClear = () => {
    if (abortRef.current) abortRef.current.abort();
    setCustomClaim('');
    setRegionOverride('AUTO');
    setStartYear('');
    setEndYear('');
    setEvaluatedClaim(null);
    setEvalError('');
    setValidationError('');
    setIsDirty(false);
  };

  const handleSelectExample = (exText) => {
    setCustomClaim(exText);
    setRegionOverride('AUTO');
    setStartYear('');
    setEndYear('');
    setSelectedCode('');
    runEvaluation({ text: exText, reg: 'AUTO', sYr: '', eYr: '' });
  };

  const handleSelectCurated = (c) => {
    if (abortRef.current) abortRef.current.abort();
    setSelectedCode(c.claim_code);
    setCustomClaim(c.claim_text);
    setRegionOverride('AUTO');
    setStartYear('');
    setEndYear('');
    setEvaluatedClaim(null);
    setEvalError('');
    setValidationError('');
    setIsDirty(false);
  };

  const activeClaim = useMemo(() => {
    if (isDirty) return evaluatedClaim; // Never show stale curated verdict after parameter changes
    return evaluatedClaim || claims.find((c) => c.claim_code === selectedCode) || null;
  }, [isDirty, evaluatedClaim, claims, selectedCode]);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <FileCheck className="w-3.5 h-3.5" />
            <span>EVIDENCE ROOM — DETERMINISTIC STATISTICAL FACT-CHECKING LAB</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Claim Verification &amp; Official Data Provenance
          </h1>
          <p className="text-xs sm:text-sm text-muted-grey mt-0.5 font-sans max-w-3xl">
            Claims are not evidence. Inspect what a macroeconomic statement asserts, what official PostgreSQL records actually show period by period, which transitions support or contradict it, and which conclusions cannot be drawn.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start lg:self-end">
          <span className="px-3 py-1.5 rounded-xl border border-soft-olive bg-pale-olive text-[11px] font-mono font-bold text-deep-olive">
            {claims.length} Evaluated Claims
          </span>
          {evidenceMode && (
            <span className="px-2.5 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-[10px] font-mono font-bold text-amber-950">
              EVIDENCE AUDIT ON
            </span>
          )}
        </div>
      </header>

      {/* Section A: Interactive Claim Search & Scope Overrides */}
      <ClaimSearchAndFiltersBar
        customClaim={customClaim}
        onChangeClaim={(v) => {
          setCustomClaim(v);
          invalidateDraft();
        }}
        regionCode={regionOverride}
        onChangeRegion={(r) => {
          setRegionOverride(r);
          invalidateDraft();
        }}
        regionOptions={regionOptions}
        startYear={startYear}
        endYear={endYear}
        onChangeStartYear={(yr) => {
          setStartYear(yr);
          invalidateDraft();
        }}
        onChangeEndYear={(yr) => {
          setEndYear(yr);
          invalidateDraft();
        }}
        onEvaluate={handleEvaluateClick}
        onClear={handleClear}
        onSelectExample={handleSelectExample}
        loading={evalLoading}
        isDirty={isDirty}
        validationError={validationError}
      />

      {evalError && (
        <div role="alert" className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
            <span>{evalError}</span>
          </div>
          <button
            type="button"
            onClick={handleEvaluateClick}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-300 bg-white font-mono text-[11px] font-semibold hover:bg-red-100"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-8 rounded-2xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
          <span>Evaluating curated claim library against verified PostgreSQL observations...</span>
        </div>
      ) : error ? (
        <div role="alert" className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Curated Claims Library */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="bg-card rounded-2xl border border-soft-olive p-3 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-olive-800">
                <span className="flex items-center gap-1">
                  <Filter className="w-3 h-3" /> Curated Claims Library
                </span>
                <span>{filteredClaims.length} claims</span>
              </div>
              <select
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                aria-label="Filter curated claims by domain"
                className="w-full text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
              >
                {domains.map((dom) => (
                  <option key={dom} value={dom}>
                    {dom === 'ALL' ? 'All Domains (Complete Library)' : dom}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 max-h-[820px] overflow-y-auto custom-scrollbar pr-1">
              {filteredClaims.map((c) => {
                const isSelected = !evaluatedClaim && !isDirty && c.claim_code === activeClaim?.claim_code;
                const out = c.verification_outcome || c.verdict_status;
                const outLbl = c.verification_outcome_label || c.classification_label;
                return (
                  <button
                    key={c.claim_code}
                    type="button"
                    onClick={() => handleSelectCurated(c)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition space-y-1.5 ${
                      isSelected
                        ? 'bg-pale-olive border-olive-600 shadow-xs'
                        : 'bg-card border-soft-olive hover:border-olive-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-block px-2 py-0.5 rounded border text-[9px] font-mono font-bold uppercase ${getOutcomeBadgeStyle(out)}`}>
                        {outLbl}
                      </span>
                      <span className="text-[9px] font-mono text-muted-grey truncate">{c.domain}</span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold font-serif text-charcoal leading-snug">
                      {c.claim_text}
                    </div>
                    <div className="text-[10px] font-mono text-muted-grey truncate">
                      {c.indicator_code || 'Awaiting Dataset'} · {c.region_code}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Complete Analytical Evidence Breakdown */}
          <div className="lg:col-span-8 space-y-6">
            {evalLoading && (
              <div className="p-8 rounded-3xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
                <span>Evaluating claim against canonical PostgreSQL observations...</span>
              </div>
            )}

            {!evalLoading && !activeClaim && (
              <div className="p-8 rounded-3xl border border-dashed border-soft-olive bg-warm-white text-center text-xs font-mono text-muted-grey">
                Select a curated claim on the left or click <strong>Re-Evaluate Claim</strong> above to run live verification.
              </div>
            )}

            {!evalLoading && activeClaim && (
              <>
                <ClaimVerdictAndInterpretationPanel claim={activeClaim} />
                <ClaimEvidenceChartPanel claim={activeClaim} />
                <ClaimObservationsTablePanel
                  claim={activeClaim}
                  onInspectObservation={(obsId) => setInspectObsId(obsId)}
                />
                <ClaimMethodologyAndProvenancePanel claim={activeClaim} />
              </>
            )}
          </div>
        </div>
      )}

      {/* Official Sources & Licensing Governance Registry */}
      {sources && (
        <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
            <div>
              <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                OFFICIAL DATA GOVERNANCE REGISTRY
              </div>
              <h2 className="text-xl font-bold font-serif text-deep-olive">
                {sources.institutions_count} Official Institutions &amp; {sources.datasets_count} Canonical Datasets
              </h2>
            </div>
            <Database className="w-4 h-4 text-olive-700" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-soft-olive text-[10px] text-muted-grey uppercase">
                <tr>
                  <th className="py-2 pr-3">Tier</th>
                  <th className="py-2 pr-3">Dataset</th>
                  <th className="py-2 pr-3">Institution</th>
                  <th className="py-2 pr-3">License / Status</th>
                  <th className="py-2 pr-3">Active</th>
                  <th className="py-2">Observations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-olive/60">
                {sources.datasets.map((ds) => (
                  <tr key={ds.dataset_code} className="hover:bg-pale-olive/30">
                    <td className="py-2 pr-3 font-bold text-olive-800">{ds.priority_tier}</td>
                    <td className="py-2 pr-3 text-charcoal">
                      <div className="font-semibold">{ds.dataset_code}</div>
                      <div className="text-[10px] text-muted-grey font-sans">{ds.official_name}</div>
                    </td>
                    <td className="py-2 pr-3 text-charcoal">{ds.institution_code}</td>
                    <td className="py-2 pr-3 text-[11px]">{ds.redistribution_status}</td>
                    <td className="py-2 pr-3">
                      {ds.is_active ? (
                        <span className="inline-flex items-center gap-1 text-olive-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="text-muted-grey">Restricted / Disabled</span>
                      )}
                    </td>
                    <td className="py-2 font-bold text-charcoal">{ds.observation_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {inspectObsId && (
        <ProvenanceModal
          observationId={inspectObsId}
          onClose={() => setInspectObsId(null)}
        />
      )}
    </div>
  );
}

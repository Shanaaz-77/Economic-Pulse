import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Database, Info, ShieldCheck } from 'lucide-react';

export default function ClaimMethodologyAndProvenancePanel({ claim }) {
  const [showProvenance, setShowProvenance] = useState(true);
  if (!claim) return null;

  const prov = claim.provenance_summary || {};
  const checks = Array.isArray(claim.compatibility_checks) ? claim.compatibility_checks : [];
  const limits = Array.isArray(claim.data_limitations) ? claim.data_limitations : [];
  const shas = Array.isArray(prov.raw_payload_sha256_hashes) ? prov.raw_payload_sha256_hashes : [];
  const urls = Array.isArray(prov.raw_source_urls) ? prov.raw_source_urls : [];

  return (
    <div className="space-y-6">
      {/* Section F: Methodology, Safeguards & Limitations */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 pb-2 border-b border-soft-olive">
          <Info className="w-3.5 h-3.5 text-olive-700" />
          <span>SECTION F — METHODOLOGY, COMPATIBILITY SAFEGUARDS &amp; LIMITATIONS</span>
        </div>

        {checks.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] font-mono font-bold uppercase text-muted-grey">
              Critical Statistical Compatibility Checks
            </div>
            <div className="space-y-1.5">
              {checks.map((chk, idx) => {
                const blocked = chk.startsWith('BLOCKED') || chk.startsWith('SAFEGUARD') || chk.startsWith('INCOMPLETE');
                return (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border text-xs font-mono ${
                      blocked
                        ? 'bg-amber-50/75 border-amber-300 text-amber-950'
                        : 'bg-pale-olive/50 border-soft-olive text-deep-olive'
                    }`}
                  >
                    {chk}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {limits.length > 0 && (
          <div className="space-y-1.5 text-xs text-charcoal">
            <div className="text-[10px] font-mono font-bold uppercase text-muted-grey">
              Assumptions, Quarantine Flags &amp; Coverage Limitations
            </div>
            {limits.map((l, i) => (
              <div key={i} className="font-sans leading-relaxed">• {l}</div>
            ))}
          </div>
        )}
      </section>

      {/* Section G: Data Provenance */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 shadow-xs">
        <button
          type="button"
          onClick={() => setShowProvenance((p) => !p)}
          className="flex w-full items-center justify-between text-left gap-3"
        >
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              <Database className="w-3.5 h-3.5" />
              <span>SECTION G — COMPLETE SOURCE PROVENANCE &amp; REVISION VINTAGES</span>
            </div>
            <h3 className="text-lg font-bold font-serif text-deep-olive mt-0.5">
              Institutional Origin, Vintage Audit &amp; Raw Payload Checksums
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl border border-soft-olive bg-pale-olive px-3 py-1.5 text-xs font-mono font-bold text-olive-800 shrink-0">
            {showProvenance ? (
              <>
                Hide <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Inspect <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </span>
        </button>

        {showProvenance && (
          <div className="mt-4 pt-4 border-t border-soft-olive space-y-4">
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
                <dt className="text-[10px] text-muted-grey uppercase">Official Institution</dt>
                <dd className="mt-1 font-bold text-deep-olive">{prov.institution_name || (claim.source_references || [])[0] || 'N/A'}</dd>
              </div>
              <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
                <dt className="text-[10px] text-muted-grey uppercase">Dataset &amp; Methodology</dt>
                <dd className="mt-1 font-bold text-deep-olive break-all">
                  {prov.dataset_code || 'N/A'} · {prov.methodology_code || claim.methodology_code || 'Standard'}
                </dd>
              </div>
              <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
                <dt className="text-[10px] text-muted-grey uppercase">Base Year &amp; Frequency</dt>
                <dd className="mt-1 font-bold text-deep-olive">
                  {prov.base_year || claim.base_year || 'Not Applicable / Nominal'} · {prov.frequency || claim.frequency_code || 'Annual'}
                </dd>
              </div>
              <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
                <dt className="text-[10px] text-muted-grey uppercase">Latest Vintage &amp; Revision Status</dt>
                <dd className="mt-1 font-bold text-deep-olive">
                  {prov.latest_vintage_tag || 'N/A'} {prov.revision_status ? `(${prov.revision_status})` : ''}
                </dd>
              </div>
              <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
                <dt className="text-[10px] text-muted-grey uppercase">Retrieved / Publication Date</dt>
                <dd className="mt-1 font-bold text-deep-olive break-all">
                  {prov.retrieved_at || 'PostgreSQL Core'} {prov.publication_date ? `· Pub: ${prov.publication_date}` : ''}
                </dd>
              </div>
              <div className="p-3 rounded-2xl bg-warm-white border border-soft-olive">
                <dt className="text-[10px] text-muted-grey uppercase">Historical Revisions in Window</dt>
                <dd className="mt-1 font-bold text-deep-olive">
                  {prov.historical_revisions_in_window ?? 0} prior vintage row(s) preserved
                </dd>
              </div>
            </dl>

            {(urls.length > 0 || shas.length > 0) && (
              <div className="p-3.5 rounded-2xl border border-soft-olive bg-pale-olive/40 text-[11px] font-mono space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold uppercase text-deep-olive text-[10px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-olive-700" />
                  <span>Raw Source Lineage &amp; SHA-256 Archive Fingerprints</span>
                </div>
                {urls.map((u) => (
                  <div key={u} className="break-all text-charcoal">Source URL: {u}</div>
                ))}
                {shas.map((s) => (
                  <div key={s} className="break-all text-muted-grey">Payload SHA-256: {s}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

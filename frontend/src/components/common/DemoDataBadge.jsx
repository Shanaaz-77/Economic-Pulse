import React from 'react';
import { AlertCircle, ShieldAlert } from 'lucide-react';

export default function DemoDataBadge({ inline = false, note = '' }) {
  if (inline) {
    return (
      <span
        className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#F8F9F3] text-olive-800 border border-soft-olive shadow-2xs"
        title="Simulated representative benchmark data for macroeconomic research."
      >
        <span className="w-1.5 h-1.5 rounded-full bg-olive-600 animate-pulse" />
        <span>DEMO DATA — Replace with validated official data in production</span>
      </span>
    );
  }

  return (
    <div
      className="demo-banner px-3.5 py-2 rounded-xl text-xs font-mono flex items-center justify-between text-charcoal shadow-2xs my-2"
      role="status"
    >
      <div className="flex items-center space-x-2">
        <span className="px-2 py-0.5 rounded bg-olive-800 text-white font-bold text-[9px] uppercase tracking-wider">
          DEMO DATA
        </span>
        <span className="text-[11px] text-charcoal/90">
          Replace with validated official data in production. {note}
        </span>
      </div>
      <span className="text-[10px] text-muted-grey hidden sm:inline">
        Official Provenance: MoSPI / RBI DBIE / SEBI
      </span>
    </div>
  );
}

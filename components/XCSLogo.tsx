'use client';

import { Shield } from 'lucide-react';

export function XCSLogo() {
  return (
    <div className="flex items-center gap-2 group cursor-default">
      <div className="relative">
        <Shield className="w-8 h-8 text-[#C5A059] fill-[#C5A059]/10" strokeWidth={1.5} />
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold font-sans text-[#C5A059] mt-0.5">
          XCS
        </span>
      </div>
      <div className="flex flex-col -gap-1">
        <span className="text-[10px] font-sans font-bold tracking-[0.3em] text-white/80 leading-none">CYBER</span>
        <span className="text-[8px] font-sans font-medium tracking-[0.4em] text-[#C5A059] leading-none">SOLUTIONS</span>
      </div>
    </div>
  );
}

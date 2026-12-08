import {
  CheckCircle2,
  Clock,
  FileEdit,
  ShieldCheck,
} from 'lucide-react';
import type { StatusSppd } from '../types/sppd.ts';

interface StatusIndicatorProps {
  status: StatusSppd;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  switch (status) {
    case 'Terverifikasi':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>TTE Terverifikasi</span>
        </span>
      );
    case 'LPJ Selesai':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>LPJ Selesai</span>
        </span>
      );
    case 'Menunggu TTE':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Menunggu TTE</span>
        </span>
      );
    case 'Draft':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
          <FileEdit className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Draft</span>
        </span>
      );
  }
}

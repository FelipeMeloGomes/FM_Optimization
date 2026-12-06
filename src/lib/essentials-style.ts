import {
  Compass,
  Cpu,
  Download,
  FileArchive,
  FolderArchive,
  Gamepad2,
  Gauge,
  type LucideIcon,
  MonitorDown,
  PackageX,
  Thermometer,
} from 'lucide-react';

export interface ProgramStyle {
  icon: LucideIcon;
  color: string;
  bgColor: string;
  borderColor: string;
}

export const PROGRAM_STYLES: Record<string, ProgramStyle> = {
  'cpu-z': {
    icon: Cpu,
    color: 'text-info',
    bgColor: 'bg-info/10',
    borderColor: 'border-info/20',
  },
  hwmonitor: {
    icon: Thermometer,
    color: 'text-warning',
    bgColor: 'bg-warning/10',
    borderColor: 'border-warning/20',
  },
  'msi-afterburner': {
    icon: Gauge,
    color: 'text-info',
    bgColor: 'bg-info/10',
    borderColor: 'border-info/20',
  },
  '7-zip': {
    icon: FolderArchive,
    color: 'text-success',
    bgColor: 'bg-success/10',
    borderColor: 'border-success/20',
  },
  winrar: {
    icon: FileArchive,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
    borderColor: 'border-primary/20',
  },
  brave: {
    icon: Compass,
    color: 'text-warning',
    bgColor: 'bg-warning/10',
    borderColor: 'border-warning/20',
  },
  qbittorrent: {
    icon: Download,
    color: 'text-info',
    bgColor: 'bg-info/10',
    borderColor: 'border-info/20',
  },
  directx: {
    icon: Gamepad2,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
    borderColor: 'border-primary/20',
  },
  bcuninstaller: {
    icon: PackageX,
    color: 'text-info',
    bgColor: 'bg-info/10',
    borderColor: 'border-info/20',
  },
};

const FALLBACK_STYLE: ProgramStyle = {
  icon: MonitorDown,
  color: 'text-primary',
  bgColor: 'bg-primary/10',
  borderColor: 'border-primary/20',
};

export function getProgramStyle(id: string): ProgramStyle {
  return PROGRAM_STYLES[id] ?? FALLBACK_STYLE;
}

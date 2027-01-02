import photo from '../../assets/developer/sabbir.jpg';
import bpsReportIcon from '../../assets/developer/bps-report.svg';
import etaIcon from '../../assets/developer/eta.svg';
import lifeOsIcon from '../../assets/developer/life-os.svg';
import partTimeCoderIcon from '../../assets/developer/part-time-coder.svg';

export const PHOTO = photo;

// A project without an icon here shows its first letter.
export const ICONS: Record<string, string> = {
  'bps-report': bpsReportIcon,
  eta: etaIcon,
  'life-os': lifeOsIcon,
  'part-time-coder': partTimeCoderIcon,
};

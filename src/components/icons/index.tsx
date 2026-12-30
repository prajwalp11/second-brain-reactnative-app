import {
  Apple,
  BatteryLow,
  BookOpen,
  ChessKnight,
  Dumbbell,
  FaceSlightlyFrowning,
  FaceSlightlySmiling,
  Flower2,
  Footprints,
  Guitar,
  Languages,
  LucideIcon,
  Moon,
  PersonSwimming,
  Plus,
  Zap,
} from 'lucide-react-native';
import { DomainType } from '@/types/domain';
import { FeelLabel } from '@/types/session';
import { colors, icon } from '@/theme/tokens';

export { BrandMark, GoogleMark } from './BrandMark';

/** One premium line icon per domain. Typed as a full Record so a new domain fails to compile until mapped. */
const DOMAIN_ICONS: Record<DomainType, LucideIcon> = {
  GYM: Dumbbell,
  RUNNING: Footprints,
  READING: BookOpen,
  GUITAR: Guitar,
  CHESS: ChessKnight,
  LANGUAGE: Languages,
  NUTRITION: Apple,
  SLEEP: Moon,
  SWIMMING: PersonSwimming,
  MEDITATION: Flower2,
  CUSTOM: Plus,
};

const FEEL_ICONS: Record<FeelLabel, LucideIcon> = {
  STRONG: Zap,
  OKAY: FaceSlightlySmiling,
  TIRED: BatteryLow,
  ROUGH: FaceSlightlyFrowning,
};

interface IconProps {
  size?: number;
  color?: string;
}

/** Domain icon. Unknown/legacy types fall back to the custom glyph instead of crashing. */
export function DomainIcon({ type, size = icon.row, color = colors.text }: IconProps & { type: string }) {
  const Glyph = DOMAIN_ICONS[type as DomainType] ?? Plus;
  return <Glyph size={size} color={color} strokeWidth={icon.stroke} />;
}

export function FeelIcon({ feel, size = icon.row, color = colors.text }: IconProps & { feel: FeelLabel }) {
  const Glyph = FEEL_ICONS[feel];
  return <Glyph size={size} color={color} strokeWidth={icon.stroke} />;
}

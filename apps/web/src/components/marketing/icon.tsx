import {
  BadgeCheck,
  Building2,
  Captions,
  Clock,
  Crop,
  Download,
  Film,
  ImagePlus,
  Layers,
  type LucideIcon,
  MailCheck,
  Megaphone,
  Mic,
  Music,
  Package,
  Palette,
  Rocket,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Type,
  Upload,
  UserRound,
} from 'lucide-react';
import type { IconName } from '@/lib/marketing/content';
import { cn } from '@/lib/utils';

const ICONS: Record<IconName, LucideIcon> = {
  scissors: Scissors,
  captions: Captions,
  smartphone: Smartphone,
  crop: Crop,
  type: Type,
  image: ImagePlus,
  badge: BadgeCheck,
  music: Music,
  download: Download,
  user: UserRound,
  mail: MailCheck,
  shield: ShieldCheck,
  upload: Upload,
  palette: Palette,
  film: Film,
  clock: Clock,
  layers: Layers,
  store: Store,
  bag: ShoppingBag,
  rocket: Rocket,
  mic: Mic,
  package: Package,
  megaphone: Megaphone,
  building: Building2,
};

/** A content icon in a soft brand-tinted tile. Decorative: the text beside it carries the meaning. */
export function IconTile({ name, className }: { name: IconName; className?: string }) {
  const Icon = ICONS[name];
  return (
    <span
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-xl bg-linear-to-br from-brand-violet/12 to-brand-coral/12 text-brand-violet ring-1 ring-brand-violet/15',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
    </span>
  );
}

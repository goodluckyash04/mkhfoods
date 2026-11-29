import {
  Award,
  Clock,
  Coffee,
  Flame,
  Heart,
  Leaf,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Utensils,
  Wheat,
  type LucideIcon,
} from "lucide-react";

export const TAG_ICON_MAP = {
  Tag,
  Flame,
  Utensils,
  Sparkles,
  Leaf,
  Award,
  Heart,
  Star,
  Clock,
  ShieldCheck,
  Wheat,
  Coffee,
} as const satisfies Record<string, LucideIcon>;

export type TagIconName = keyof typeof TAG_ICON_MAP;

export const TAG_ICON_OPTIONS: TagIconName[] = Object.keys(
  TAG_ICON_MAP,
) as TagIconName[];

export function getTagIcon(name: string | null | undefined): LucideIcon {
  if (name && name in TAG_ICON_MAP) {
    return TAG_ICON_MAP[name as TagIconName];
  }
  return Tag;
}

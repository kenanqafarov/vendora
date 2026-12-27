"use client";

import * as LucideIcons from "lucide-react";
import { cn } from "@/lib/utils";

export type IconName = keyof typeof LucideIcons;
export type IconTone =
  | "default"
  | "secondary"
  | "inverse"
  | "success"
  | "warning"
  | "critical"
  | "info"
  | "magic";

const toneStyles: Record<IconTone, string> = {
  default: "text-foreground",
  secondary: "text-muted-foreground",
  inverse: "text-sidebar-foreground",
  success: "text-success-subtle-foreground",
  warning: "text-warning-subtle-foreground",
  critical: "text-critical-subtle-foreground",
  info: "text-info-subtle-foreground",
  magic: "text-magic-subtle-foreground",
};

export function Icon({
  name,
  size = 20,
  tone = "default",
  className,
}: {
  name: IconName;
  size?: 14 | 16 | 18 | 20 | 24;
  tone?: IconTone;
  className?: string;
}) {
  const Comp = LucideIcons[name] as React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
  }>;
  if (!Comp) return null;
  return (
    <Comp
      size={size}
      strokeWidth={1.5}
      className={cn("shrink-0", toneStyles[tone], className)}
    />
  );
}

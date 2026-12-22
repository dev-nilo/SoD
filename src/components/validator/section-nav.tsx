"use client";

import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type AppSection = "validador" | "sod" | "comparador";

interface SectionNavItem {
  id: AppSection;
  label: string;
  icon: LucideIcon;
}

interface SectionNavProps {
  active: AppSection;
  onChange: (section: AppSection) => void;
  items: SectionNavItem[];
}

export function SectionNav({ active, onChange, items }: SectionNavProps) {
  return (
    <nav className="flex w-full items-center gap-1 bg-muted p-1 rounded-lg border border-border sm:w-auto">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-2 py-1.5 rounded-md text-xs font-medium transition-colors sm:flex-none sm:px-3 sm:text-sm",
              isActive
                ? "bg-background text-foreground border border-border shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="hidden w-3.5 h-3.5 sm:block" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

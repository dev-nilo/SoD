"use client";

import { Database, Workflow } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { UserMenu } from "@/components/auth/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  SectionNav,
  type AppSection,
} from "@/components/validator/section-nav";

interface SiteHeaderProps {
  section: AppSection;
  onSectionChange: (section: AppSection) => void;
  sectionItems: { id: AppSection; label: string; icon: typeof Workflow }[];
  varCatalogCount: number;
  onOpenCatalog: () => void;
}

export function SiteHeader({
  section,
  onSectionChange,
  sectionItems,
  varCatalogCount,
  onOpenCatalog,
}: SiteHeaderProps) {
  return (
    <header className="border-b border-border bg-background/95 backdrop-blur-sm sticky top-0 z-40 px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-3 mr-auto">
        <div className="h-9 w-9 shrink-0 rounded-lg bg-muted border border-border flex items-center justify-center text-foreground">
          <Workflow className="w-[18px] h-[18px]" />
        </div>
        <h1 className="text-sm font-semibold text-foreground">Barril Valida</h1>
      </div>

      <div className="order-last w-full sm:order-none sm:w-auto">
        <SectionNav active={section} onChange={onSectionChange} items={sectionItems} />
      </div>

      <Separator orientation="vertical" className="h-6 hidden sm:block" />

      <div className="flex items-center gap-1 sm:gap-3">
        <Button
          variant="secondary"
          onClick={onOpenCatalog}
          aria-label={`Dicionário do VAR (${varCatalogCount})`}
          title={`Dicionário do VAR (${varCatalogCount})`}
        >
          <Database className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Dicionário do VAR ({varCatalogCount})</span>
        </Button>

        <Separator orientation="vertical" className="h-6 hidden sm:block" />

        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}

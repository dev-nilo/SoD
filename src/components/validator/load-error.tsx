import { AlertTriangle, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Shown in place of content that depends on data the server failed to deliver. */
export function LoadError({ what, error, onRetry }: { what: string; error: unknown; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-foreground"
    >
      <AlertTriangle className="w-4 h-4 shrink-0 text-destructive" />
      <p className="flex-1 min-w-0">
        Não foi possível carregar {what}. {error instanceof Error ? error.message : ""}
      </p>
      <Button variant="secondary" onClick={onRetry}>
        <RotateCcw className="w-3.5 h-3.5" />
        Tentar novamente
      </Button>
    </div>
  );
}

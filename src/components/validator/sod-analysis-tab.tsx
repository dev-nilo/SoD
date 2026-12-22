"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  FileSpreadsheet,
  FileWarning,
  ShieldAlert,
  UploadCloud,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useSodAnalysis } from "@/hooks/use-sod-analysis";
import { isAddedStatus } from "@/lib/sod-analysis";
import { SCENARIO_LABEL, type SodScenario } from "@/lib/sod-notes";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<string, string> = {
  funcao: "SoD",
  critico: "Crítico",
};

const SCENARIOS: SodScenario[] = ["manutencao", "criacao"];

const ADDED_PREVIEW_LIMIT = 10;

type NoteKind = "chamado" | "email" | "aprovado";

const NOTE_LABEL: Record<NoteKind, string> = {
  chamado: "Copiar nota (chamado)",
  email: "Copiar nota (e-mail)",
  aprovado: "Copiar nota (sem conflitos)",
};

export function SodAnalysisTab() {
  const analysis = useSodAnalysis();
  const [copied, setCopied] = useState<NoteKind | null>(null);
  const [showAllAdded, setShowAllAdded] = useState(false);
  const isPartial = analysis.riskSource === "matriz";
  const visibleAdded = showAllAdded
    ? analysis.addedFunctionalities
    : analysis.addedFunctionalities.slice(0, ADDED_PREVIEW_LIMIT);

  const copy = async (kind: NoteKind) => {
    try {
      await analysis.copyNote(kind);
      setCopied(kind);
      window.setTimeout(() => setCopied((c) => (c === kind ? null : c)), 2000);
    } catch {
      window.alert("Não foi possível copiar a nota.");
    }
  };

  const noteButton = (kind: NoteKind) => (
    <Button key={kind} variant="secondary" onClick={() => void copy(kind)}>
      {copied === kind ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
      {copied === kind ? "Copiada!" : NOTE_LABEL[kind]}
    </Button>
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-primary" />
            Analisar perfil
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Cenário</Label>
              <div className="flex items-center gap-1 bg-muted p-1 rounded-lg border border-border w-fit">
                {SCENARIOS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => analysis.setCenario(c)}
                    className={cn(
                      "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                      analysis.cenario === c
                        ? "bg-background text-foreground border border-border shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {SCENARIO_LABEL[c]}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sod-ticket">Ticket</Label>
              <Input
                id="sod-ticket"
                placeholder="Nº do chamado"
                value={analysis.ticket}
                onChange={(e) => analysis.setTicket(e.target.value)}
              />
            </div>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-border hover:border-foreground/30 rounded-xl p-6 cursor-pointer hover:bg-accent transition-colors text-center">
            <UploadCloud className="w-8 h-8 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground mt-2">
              {analysis.fileName
                ? analysis.fileName
                : "Relatório do perfil (.xlsx)"}
            </span>
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) analysis.loadFile(file);
              }}
            />
          </label>

          {analysis.error && (
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertTriangle className="w-3.5 h-3.5" />
              {analysis.error}
            </p>
          )}

          {analysis.profileRows.length > 0 && analysis.loadingReferenceData && (
            <p className="text-xs text-muted-foreground">
              Carregando...
            </p>
          )}

          {analysis.profileRows.length > 0 &&
            !analysis.loadingReferenceData && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {analysis.profileName}
                </span>
                {analysis.modulo && <span>{analysis.modulo}</span>}
                <span>
                  {analysis.profileRows.length} funcionalidades no relatório
                </span>
                <span>
                  {analysis.addedCount}{" "}
                  {analysis.addedCount === 1 ? "adicionada" : "adicionadas"}
                </span>
                {analysis.unmatchedCount > 0 && (
                  <span className="flex items-center gap-1 text-warning">
                    <FileWarning className="w-3.5 h-3.5" />
                    {analysis.unmatchedCount} não reconhecidas no catálogo VAR
                  </span>
                )}
              </div>
            )}
        </CardContent>
      </Card>

      {analysis.profileRows.length > 0 && !analysis.loadingReferenceData && (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle>Riscos encontrados</CardTitle>
              <p className="text-xs text-muted-foreground">
                {isPartial
                  ? `Riscos: matriz de reserva (${analysis.curatedRiskCount} de ${analysis.risks.length} riscos curados)`
                  : `Riscos: relatório Vennx (${analysis.reportRiskCount} ${
                      analysis.reportRiskCount === 1 ? "risco" : "riscos"
                    }, ${analysis.allTriggeredRisksCount} ${
                      analysis.allTriggeredRisksCount === 1 ? "combinação" : "combinações"
                    })`}
              </p>
            </div>
            {analysis.cenario === "manutencao" && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
                <input
                  type="checkbox"
                  checked={analysis.onlyAdded}
                  onChange={(e) => analysis.setOnlyAdded(e.target.checked)}
                />
                Só com funcionalidade adicionada
              </label>
            )}
          </CardHeader>

          <CardContent className="space-y-3">
            {isPartial && (
              <div className="flex gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-foreground">
                <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
                <p>
                  Resultado parcial: sem a seção &quot;Riscos SoD para perfil&quot;. Matriz curada cobre{" "}
                  {analysis.curatedRiskCount} de {analysis.risks.length} riscos; os não curados não aparecem.
                </p>
              </div>
            )}

            {analysis.cenario === "manutencao" && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2">
                <p className="text-xs font-medium text-foreground">
                  Funcionalidades adicionadas neste ticket ({analysis.addedCount})
                </p>
                {analysis.addedCount === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma funcionalidade adicionada.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {visibleAdded.map((f, i) => (
                      <li key={`${f.name}-${i}`} className="space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-foreground">{f.name}</span>
                          {f.inRisk && <Badge variant="destructive">em risco</Badge>}
                          {isPartial && !f.recognized && (
                            <Badge variant="warning">
                              <FileWarning className="w-3 h-3" />
                              não reconhecida no VAR
                            </Badge>
                          )}
                        </div>
                        {isPartial && !f.inRisk && f.recognized && (
                          <p className="pl-3 text-muted-foreground">
                            {f.activities.length === 0
                              ? "Sem atividade no sistema."
                              : f.activities
                                  .map((a) => `${a.name} · ${a.curated ? "curada" : "não curada"}`)
                                  .join(" / ")}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {analysis.addedCount > ADDED_PREVIEW_LIMIT && (
                  <button
                    type="button"
                    onClick={() => setShowAllAdded((v) => !v)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {showAllAdded ? "Mostrar menos" : `Ver todas (${analysis.addedCount})`}
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pb-1">
              {analysis.triggeredRisks.length > 0
                ? [noteButton("chamado"), noteButton("email")]
                : noteButton("aprovado")}
              <Button variant="secondary" onClick={() => void analysis.exportXlsx()}>
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Exportar Excel
              </Button>
            </div>

            {analysis.triggeredRisks.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {analysis.allTriggeredRisksCount === 0
                  ? isPartial
                    ? "Nenhum risco curado encontrado."
                    : "Nenhum risco no relatório Vennx."
                  : "Nenhum risco com funcionalidade adicionada."}
              </p>
            ) : (
              analysis.triggeredRisks.map((t, idx) => (
                <div
                  key={`${t.risk.id}-${idx}`}
                  className="rounded-xl border border-border p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {t.risk.id}
                    </span>
                    <Badge variant="outline">
                      {KIND_LABEL[t.risk.kind] ?? t.risk.kind}
                    </Badge>
                    <Badge variant="warning">
                      Criticidade {t.risk.criticality}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground">
                    {t.risk.description}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {t.matches.map((m, i) => (
                      <div
                        key={i}
                        className="rounded-lg bg-muted/40 border border-border p-2 text-xs space-y-0.5"
                      >
                        <p className="font-medium text-foreground">
                          {m.activityName}
                        </p>
                        <p className="text-muted-foreground font-mono">
                          {m.functionalityName}
                        </p>
                        {isAddedStatus(m.status) && (
                          <Badge variant="destructive">
                            Adicionado
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

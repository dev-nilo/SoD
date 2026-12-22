"use client";

import { AlertCircle, AlertTriangle, Check, Save, Search, ShieldAlert, UploadCloud } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSodCuration } from "@/hooks/use-sod-curation";
import { cn } from "@/lib/utils";
import type { LearnedLinksPlan, SodCurationFilter } from "@/lib/sod-curation";

const FILTERS: { value: SodCurationFilter; label: string }[] = [
  { value: "ALL", label: "Todos" },
  { value: "Pendente", label: "Pendentes" },
  { value: "Mapeado", label: "Mapeados" },
];

const KIND_LABEL: Record<string, string> = {
  funcao: "SoD",
  critico: "Crítico",
};

export function SodCurationTab() {
  const curation = useSodCuration();

  if (curation.loading) {
    return (
      <Card>
        <CardContent className="py-16 text-center text-sm text-muted-foreground">
          Carregando riscos de SoD...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-primary" />
            Curadoria da Matriz de Riscos SoD
          </CardTitle>
          <CardDescription>
            Para cada risco, selecione as atividades do sistema que, combinadas, o configuram. A aba &quot;Analisar
            Perfil&quot; usa os riscos do próprio relatório Vennx; esta matriz só entra quando o relatório não traz a
            seção &quot;Riscos SoD para perfil&quot;.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 text-sm">
            <Badge variant="success">{curation.stats.mapped} mapeados</Badge>
            <Badge variant="warning">{curation.stats.pending} pendentes</Badge>
            <span className="text-muted-foreground text-xs">de {curation.stats.total} riscos</span>
            <label className="ml-auto">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-accent transition-colors">
                <UploadCloud className="w-3.5 h-3.5" />
                Aprender ligações de um relatório Vennx
              </span>
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void curation.previewLearn(file);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {curation.learnMessage && (
            <p
              className={cn(
                "flex items-center gap-1.5 text-xs mt-3",
                curation.learnMessage.kind === "error" ? "text-destructive" : "text-success"
              )}
            >
              {curation.learnMessage.kind === "error" ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              {curation.learnMessage.text}
            </p>
          )}

          {curation.learnPreview && (
            <LearnPreview
              fileName={curation.learnPreview.fileName}
              plan={curation.learnPreview.plan}
              learning={curation.learning}
              onConfirm={() => void curation.confirmLearn()}
              onCancel={curation.cancelLearn}
            />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-2 overflow-hidden flex flex-col">
          <CardHeader className="space-y-3 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
              <Input
                value={curation.riskSearchQuery}
                onChange={(e) => curation.setRiskSearchQuery(e.target.value)}
                placeholder="Buscar por código ou descrição..."
                className="pl-9 h-9 text-sm"
              />
            </div>
            <div className="flex items-center gap-1 bg-background p-1 rounded-lg border border-border text-sm w-fit">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => curation.setFilterStatus(f.value)}
                  className={cn(
                    "px-2.5 py-1 rounded-md transition-colors text-xs",
                    curation.filterStatus === f.value
                      ? "bg-secondary text-secondary-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="p-0 flex-1 overflow-y-auto max-h-[520px] divide-y divide-border">
            {curation.filteredRisks.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">Nenhum risco encontrado.</p>
            ) : (
              curation.filteredRisks.map((risk) => {
                const isMapped = (curation.mappings[risk.id]?.length ?? 0) > 0;
                const isSelected = curation.selectedRisk?.id === risk.id;
                return (
                  <button
                    key={risk.id}
                    onClick={() => curation.selectRisk(risk.id)}
                    className={cn(
                      "w-full text-left p-3 transition-colors hover:bg-accent",
                      isSelected && "bg-accent"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">{risk.id}</span>
                      <Badge variant="outline">{KIND_LABEL[risk.kind] ?? risk.kind}</Badge>
                      {isMapped ? (
                        <Check className="w-3.5 h-3.5 text-success ml-auto shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-warning ml-auto shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{risk.description}</p>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 flex flex-col">
          {!curation.selectedRisk ? (
            <CardContent className="flex-1 flex items-center justify-center py-16 text-sm text-muted-foreground">
              Selecione um risco à esquerda para mapear suas atividades.
            </CardContent>
          ) : (
            <>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-foreground">{curation.selectedRisk.id}</span>
                  <Badge variant="outline">{KIND_LABEL[curation.selectedRisk.kind] ?? curation.selectedRisk.kind}</Badge>
                </div>
                <CardDescription>{curation.selectedRisk.description}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 flex-1 flex flex-col min-h-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                  <Input
                    value={curation.activitySearchQuery}
                    onChange={(e) => curation.setActivitySearchQuery(e.target.value)}
                    placeholder="Buscar atividade..."
                    className="pl-9 h-9 text-sm"
                  />
                </div>

                <div className="flex-1 overflow-y-auto max-h-[280px] border border-border rounded-lg divide-y divide-border">
                  {curation.filteredActivities.map((activity) => {
                    const checked = curation.draftActivityIds.includes(activity.id);
                    return (
                      <label
                        key={activity.id}
                        className={cn(
                          "flex items-center gap-2.5 p-2.5 text-sm cursor-pointer hover:bg-accent transition-colors",
                          checked && "bg-accent"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => curation.toggleDraftActivity(activity.id)}
                          className="shrink-0"
                        />
                        <span className="text-foreground flex-1">{activity.name}</span>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {activity.functionalityIds.length} func.
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="rounded-lg bg-muted/40 border border-border p-3 space-y-1.5">
                  <p className="text-xs font-semibold text-foreground">
                    {curation.draftActivityIds.length} atividade(s) selecionada(s) · implicam{" "}
                    {curation.impliedFunctionalityIds.length} funcionalidade(s) do VAR
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Um perfil que possua todas essas funcionalidades caracteriza o risco {curation.selectedRisk.id}.
                  </p>
                </div>

                <Button onClick={curation.saveMapping} disabled={curation.saving} className="self-end">
                  <Save className="w-3.5 h-3.5" />
                  {curation.saving ? "Salvando..." : "Salvar Mapeamento"}
                </Button>
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

function LearnPreview({
  fileName,
  plan,
  learning,
  onConfirm,
  onCancel,
}: {
  fileName: string;
  plan: LearnedLinksPlan;
  learning: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const byRisk = new Map<string, string[]>();
  for (const link of plan.newLinks) byRisk.set(link.riskId, [...(byRisk.get(link.riskId) ?? []), link.activityName]);

  return (
    <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3 space-y-3 text-xs">
      <p className="font-medium text-foreground">Prévia do que {fileName} ensina à matriz</p>
      <ul className="space-y-0.5 text-muted-foreground">
        <li>
          {plan.newLinks.length} ligação(ões) nova(s) em {byRisk.size} risco(s)
        </li>
        <li>{plan.existingLinks.length} já estão na matriz</li>
        {plan.unknownRisks.length > 0 && (
          <li className="text-warning">Riscos fora do catálogo, ignorados: {plan.unknownRisks.join(", ")}</li>
        )}
        {plan.unknownActivities.length > 0 && (
          <li className="text-warning">Atividades fora do catálogo, ignoradas: {plan.unknownActivities.join(", ")}</li>
        )}
      </ul>
      {byRisk.size > 0 && (
        <ul className="space-y-1 max-h-48 overflow-y-auto">
          {[...byRisk].map(([riskId, names]) => (
            <li key={riskId}>
              <span className="font-mono font-semibold text-foreground">{riskId}</span>
              <span className="text-muted-foreground"> ← {names.join(" + ")}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-foreground">Nada é removido: ligações que o relatório não cita continuam como estão.</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={onConfirm} disabled={learning || plan.newLinks.length === 0}>
          <Save className="w-3.5 h-3.5" />
          {learning ? "Gravando..." : `Gravar ${plan.newLinks.length} ligação(ões)`}
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={learning}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  CheckSquare,
  Edit3,
  FileCheck,
  FileSpreadsheet,
  GitCompare,
  ShieldAlert,
} from "lucide-react";

import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CatalogTab } from "@/components/validator/catalog-tab";
import { ComparisonTab } from "@/components/validator/comparison-tab";
import {
  FlowStepper,
  type FlowStep,
} from "@/components/validator/flow-stepper";
import { ImportVarTab } from "@/components/validator/import-var-tab";
import { InputTab } from "@/components/validator/input-tab";
import { LoadError } from "@/components/validator/load-error";
import { ManualSelectDialog } from "@/components/validator/manual-select-dialog";
import { ProfileComparatorTab } from "@/components/validator/profile-comparator-tab";
import { ProfileSettingsBar } from "@/components/validator/profile-settings-bar";
import type { AppSection } from "@/components/validator/section-nav";
import { SiteHeader } from "@/components/validator/site-header";
import { SodAnalyzerTab } from "@/components/validator/sod-analyzer-tab";
import { useCurrentUser } from "@/components/auth/current-user-context";
import { useProfileValidator } from "@/hooks/use-profile-validator";
import { countFunctionalityLines, normalizeProfileCode, selectIsSessionResolved } from "@/lib/comparison-session";
import { exportToXLSX } from "@/lib/csv-export";
import { looksLikeXlsx, readTextFile } from "@/lib/file-import";
import { reportActivity } from "@/lib/report-activity";
import { can } from "@/lib/user-rules";
import { parseSpreadsheetFile } from "@/lib/xlsx-import";
import type { ComparisonRow } from "@/types";

type FlowTab = "entrada" | "comparacao" | "exportar";

const SECTION_ITEMS: {
  id: AppSection;
  label: string;
  icon: typeof CheckSquare;
}[] = [
  { id: "validador", label: "Validador", icon: CheckSquare },
  { id: "sod", label: "Analisador SoD", icon: ShieldAlert },
  { id: "comparador", label: "Comparador", icon: GitCompare },
];

export function ValidatorApp() {
  const validator = useProfileValidator();
  const user = useCurrentUser();
  const profileCode = normalizeProfileCode(validator.profileCode);
  const canEditCatalog = can(user.role, "edit-catalog");
  const [section, setSection] = useState<AppSection>("validador");
  const [activeTab, setActiveTab] = useState<FlowTab>("entrada");
  const [manualSelectRow, setManualSelectRow] = useState<ComparisonRow | null>(
    null,
  );
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [hasExported, setHasExported] = useState(false);

  const handleExport = async () => {
    await exportToXLSX({
      importaVarData: validator.importaVarData,
      profileCode,
    });
    setHasExported(true);
    reportActivity(
      "exportacao-importa-var",
      `Exportou o Importa VAR do perfil ${profileCode} (${validator.importaVarData.length} linhas)`,
    );
  };

  const goToComparacao = (textOverride?: string) => {
    const text = textOverride ?? validator.rawInputText;
    validator.executeComparison(textOverride);
    setActiveTab("comparacao");
    const moduleName =
      validator.availableModules.find((m) => m.id === validator.selectedModule)?.name ?? "todos os módulos";
    reportActivity(
      "comparacao-validador",
      `Comparou o perfil ${profileCode || "(sem código)"}: ${countFunctionalityLines(text)} funcionalidades, ${moduleName}`,
    );
  };

  const applyUploadedText = (text: string) => {
    validator.setRawInputText(text);
    goToComparacao(text);
  };

  const handleFinish = () => {
    validator.resetFlow();
    setHasExported(false);
    setActiveTab("entrada");
  };

  const handleFileUpload = (file: File) => {
    const parsed = looksLikeXlsx(file)
      ? parseSpreadsheetFile(file)
      : readTextFile(file);

    parsed.then(applyUploadedText).catch((err) => {
      window.alert(
        err instanceof Error ? err.message : "Falha ao processar o arquivo.",
      );
    });
  };

  const entradaComplete =
    countFunctionalityLines(validator.rawInputText) > 0 &&
    validator.profileCode.trim().length > 0;
  const comparacaoComplete = selectIsSessionResolved(validator.results);
  const exportarComplete = hasExported;

  const stepState = (id: FlowTab, complete: boolean): FlowStep["state"] =>
    activeTab === id ? "current" : complete ? "complete" : "pending";

  const steps: FlowStep[] = [
    {
      id: "entrada",
      label: "Entrada & Configuração",
      icon: Edit3,
      state: stepState("entrada", entradaComplete),
    },
    {
      id: "comparacao",
      label: "Comparação",
      icon: FileCheck,
      state: stepState("comparacao", comparacaoComplete),
    },
    {
      id: "exportar",
      label: "Exportar",
      icon: FileSpreadsheet,
      state: stepState("exportar", exportarComplete),
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <SiteHeader
        section={section}
        onSectionChange={setSection}
        sectionItems={SECTION_ITEMS}
        varCatalogCount={validator.varCatalog.length}
        onOpenCatalog={() => setCatalogOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-6">
        {section === "validador" && Boolean(validator.catalog.error) && !validator.catalog.loading && (
          <LoadError what="o dicionário do VAR" error={validator.catalog.error} onRetry={validator.catalog.reload} />
        )}

        {section === "validador" && (
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as FlowTab)}
            className="space-y-6"
          >
            <div className="rounded-xl border border-border bg-muted/40 p-3">
              <FlowStepper steps={steps} />
            </div>

            <TabsContent value="entrada" className="space-y-6">
              <div className="space-y-3">
                <ProfileSettingsBar
                  profileId={validator.profileId}
                  onProfileIdChange={validator.setProfileId}
                  profileCode={validator.profileCode}
                  onProfileCodeChange={validator.setProfileCode}
                  selectedModule={validator.selectedModule}
                  onSelectedModuleChange={validator.setSelectedModule}
                  availableModules={validator.availableModules}
                  onContinue={() => goToComparacao()}
                />
              </div>

              <InputTab
                rawInputText={validator.rawInputText}
                onRawInputTextChange={validator.setRawInputText}
                onFileUpload={handleFileUpload}
              />
            </TabsContent>

            <TabsContent value="comparacao">
              <ComparisonTab
                results={validator.results}
                filteredResults={validator.filteredResults}
                filterStatus={validator.filterStatus}
                onFilterStatusChange={validator.setFilterStatus}
                searchQuery={validator.searchQuery}
                onSearchQueryChange={validator.setSearchQuery}
                stats={validator.stats}
                onAcceptSuggestion={validator.acceptSuggestion}
                onAcceptHighConfidenceDivergences={
                  validator.acceptHighConfidenceDivergences
                }
                onOpenManualSelect={setManualSelectRow}
                onGoToExport={() => setActiveTab("exportar")}
              />
            </TabsContent>

            <TabsContent value="exportar">
              <ImportVarTab
                importaVarData={validator.importaVarData}
                onExportImportaVar={handleExport}
                hasExported={hasExported}
                onFinish={handleFinish}
              />
            </TabsContent>
          </Tabs>
        )}

        {section === "sod" && <SodAnalyzerTab />}
        {section === "comparador" && <ProfileComparatorTab />}
      </main>

      <ManualSelectDialog
        row={manualSelectRow}
        varCatalog={validator.varCatalog}
        onOpenChange={(open) => {
          if (!open) setManualSelectRow(null);
        }}
        onSelect={(rowId, item) => {
          validator.assignManualMatch(rowId, item);
          setManualSelectRow(null);
        }}
      />

      <Sheet open={catalogOpen} onOpenChange={setCatalogOpen}>
        <SheetContent className="p-0" aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>Dicionário do VAR</SheetTitle>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-4">
            <CatalogTab
              varCatalog={validator.varCatalog}
              modules={validator.availableModules}
              canEdit={canEditCatalog && !validator.catalog.error && !validator.catalog.loading}
              onAddEntry={validator.addCatalogEntry}
              onImportFile={validator.catalog.importCatalogFile}
              importing={validator.catalog.importing}
              importResult={validator.catalog.importResult}
              importError={validator.catalog.importError}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

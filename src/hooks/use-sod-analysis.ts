"use client";

import { useEffect, useMemo, useState } from "react";

import { useCurrentUser } from "@/components/auth/current-user-context";
import { useVarCatalog } from "@/hooks/use-var-catalog";
import { copyToClipboard } from "@/lib/csv-export";
import { loadResource } from "@/lib/async-resource";
import { fetchJson } from "@/lib/fetch-json";
import { reportActivity } from "@/lib/report-activity";
import { exportSodAnalysisXlsx } from "@/lib/sod-export";
import { buildChamadoNote, buildEmailNote, NO_CONFLICT_NOTE, SCENARIO_LABEL, type SodScenario } from "@/lib/sod-notes";
import { parseProfileReport } from "@/lib/profile-report-import";
import {
  analyzeProfileRisks,
  inferProfileModule,
  listAddedFunctionalities,
  matchProfileFunctionalities,
  selectRisksWithAddedFunctionality,
  triggeredRisksFromReport,
} from "@/lib/sod-analysis";
import type {
  ProfileFunctionalityRow,
  ReportRiskRow,
  SodActivity,
  SodRisk,
  SodRiskMappings,
  SodRiskSource,
} from "@/types";

/**
 * Composition root for the "Analisar perfil" screen: fetches the VAR
 * catalog and the curated risk matrix, parses an uploaded profile report,
 * and wires the pure functions in src/lib/sod-analysis.ts. Callers should
 * only ever need this hook.
 *
 * The risks come from the report's own risk section whenever it has one,
 * the same way Barril Dobrado does it. The curated matrix is only the
 * fallback for reports without that section, and the screen marks that
 * result as partial.
 */
export function useSodAnalysis() {
  const { varCatalog, loading: loadingCatalog, error: catalogError, reload: reloadCatalog } = useVarCatalog();

  const [risks, setRisks] = useState<SodRisk[]>([]);
  const [activities, setActivities] = useState<SodActivity[]>([]);
  const [mappings, setMappings] = useState<SodRiskMappings>({});
  const [loadingMatrix, setLoadingMatrix] = useState(true);
  const [matrixError, setMatrixError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reloadReferenceData = () => {
    if (catalogError) reloadCatalog();
    if (matrixError) {
      setLoadingMatrix(true);
      setReloadKey((k) => k + 1);
    }
  };

  useEffect(
    () =>
      loadResource<{ risks: SodRisk[]; activities: SodActivity[]; mappings: SodRiskMappings }>(
        () => fetchJson("/api/sod-risks"),
        {
          onData: (data) => {
            setMatrixError(null);
            setRisks(data.risks);
            setActivities(data.activities);
            setMappings(data.mappings);
          },
          onError: (err) => {
            console.error("Falha ao carregar a matriz de riscos SoD:", err);
            setMatrixError(err);
          },
          onSettled: () => setLoadingMatrix(false),
        }
      ),
    [reloadKey]
  );

  const [profileRows, setProfileRows] = useState<ProfileFunctionalityRow[]>([]);
  const [riskSection, setRiskSection] = useState<ReportRiskRow[] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyAdded, setOnlyAdded] = useState(true);
  const [cenario, setCenario] = useState<SodScenario>("manutencao");
  const [ticket, setTicket] = useState("");
  const user = useCurrentUser();

  const loadFile = async (file: File) => {
    setError(null);
    try {
      const { rows, riskSection: section } = await parseProfileReport(file);
      setProfileRows(rows);
      setRiskSection(section);
      setFileName(file.name);
      reportActivity(
        "analise-sod",
        `Analisou o perfil ${rows[0]?.perfil ?? file.name} (${rows.length} funcionalidades, ${SCENARIO_LABEL[cenario]})`
      );
    } catch (err) {
      setProfileRows([]);
      setRiskSection(null);
      setFileName(null);
      setError(err instanceof Error ? err.message : "Falha ao processar o relatório.");
    }
  };

  const riskSource: SodRiskSource = riskSection ? "relatorio" : "matriz";

  const modulo = useMemo(
    () => inferProfileModule(profileRows, varCatalog, riskSection) ?? "",
    [profileRows, varCatalog, riskSection]
  );

  const matchedFunctionalities = useMemo(
    () => matchProfileFunctionalities(profileRows, varCatalog, modulo || null),
    [profileRows, varCatalog, modulo]
  );

  const allTriggeredRisks = useMemo(
    () =>
      riskSection
        ? triggeredRisksFromReport(riskSection, profileRows, risks)
        : analyzeProfileRisks(matchedFunctionalities, risks, activities, mappings),
    [riskSection, profileRows, matchedFunctionalities, risks, activities, mappings]
  );

  const addedFunctionalities = useMemo(
    () => listAddedFunctionalities(profileRows, matchedFunctionalities, allTriggeredRisks, activities, mappings),
    [profileRows, matchedFunctionalities, allTriggeredRisks, activities, mappings]
  );

  // Na criação de perfil tudo é novo, então o filtro "só adicionadas" não se aplica.
  const filterOnlyAdded = cenario === "manutencao" && onlyAdded;
  const triggeredRisks = useMemo(
    () => (filterOnlyAdded ? selectRisksWithAddedFunctionality(allTriggeredRisks) : allTriggeredRisks),
    [allTriggeredRisks, filterOnlyAdded]
  );

  const profileName = profileRows[0]?.perfil ?? null;
  const curatedRiskCount = risks.filter((r) => (mappings[r.id]?.length ?? 0) > 0).length;
  const reportRiskCount = new Set((riskSection ?? []).map((r) => r.riskId)).size;
  const riskSourceLabel =
    riskSource === "relatorio"
      ? "Relatório Vennx"
      : `Matriz de reserva (${curatedRiskCount} de ${risks.length} riscos curados)`;

  const noteInput = () => ({
    date: new Date().toLocaleDateString("pt-BR"),
    perfil: profileName ?? "",
    modulo,
    cenario,
    ticket,
    triggeredRisks,
  });

  const copyNote = async (kind: "chamado" | "email" | "aprovado") => {
    const text =
      kind === "aprovado"
        ? NO_CONFLICT_NOTE
        : kind === "chamado"
          ? buildChamadoNote(noteInput())
          : buildEmailNote(noteInput());
    await copyToClipboard(text);
  };

  const exportXlsx = async () => {
    await exportSodAnalysisXlsx(
      { ...noteInput(), analyst: user.fullName, profileRows, riskSource: riskSourceLabel },
      new Date().toISOString().slice(0, 10)
    );
    reportActivity(
      "exportacao-sod",
      `Exportou a análise SoD do perfil ${profileName ?? ""} (${triggeredRisks.length} combinações de risco)`
    );
  };

  return {
    // Whether the catalog and risk matrix are both in. Matching and risk
    // evaluation give misleadingly low numbers (everything unmatched, 0
    // curated risks) until both have landed, so callers gate their results
    // display on this rather than showing those numbers mid-fetch.
    loadingReferenceData: loadingCatalog || loadingMatrix,
    referenceDataError: catalogError ?? matrixError,
    reloadReferenceData,
    risks,
    curatedRiskCount,
    riskSource,
    reportRiskCount,
    fileName,
    error,
    loadFile,
    profileRows,
    profileName,
    modulo,
    cenario,
    setCenario,
    ticket,
    setTicket,
    copyNote,
    exportXlsx,
    addedCount: addedFunctionalities.length,
    addedFunctionalities,
    unmatchedCount: profileRows.length - matchedFunctionalities.length,
    triggeredRisks,
    allTriggeredRisksCount: allTriggeredRisks.length,
    onlyAdded,
    setOnlyAdded,
  };
}

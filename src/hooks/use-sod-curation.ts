"use client";

import { useEffect, useMemo, useState } from "react";

import { loadResource } from "@/lib/async-resource";
import { fetchJson } from "@/lib/fetch-json";
import { readWorkbookRows } from "@/lib/file-import";
import { extractRiskSection, RISK_SECTION_TITLE } from "@/lib/profile-report-import";
import * as SodCuration from "@/lib/sod-curation";
import type { LearnedLinksPlan, SodCurationFilter } from "@/lib/sod-curation";
import type { SodActivity, SodRisk, SodRiskMappings } from "@/types";

/**
 * Composition root for the SoD curation screen: fetches risks/activities/
 * mappings from /api/sod-risks, persists a risk's activity list on save,
 * and wires the pure selectors in src/lib/sod-curation.ts. Callers should
 * only ever need this hook.
 */
export function useSodCuration() {
  const [risks, setRisks] = useState<SodRisk[]>([]);
  const [activities, setActivities] = useState<SodActivity[]>([]);
  const [mappings, setMappings] = useState<SodRiskMappings>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const [selectedRiskId, setSelectedRiskId] = useState<string | null>(null);
  const [draftActivityIds, setDraftActivityIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const [filterStatus, setFilterStatus] = useState<SodCurationFilter>("ALL");
  const [riskSearchQuery, setRiskSearchQuery] = useState("");
  const [activitySearchQuery, setActivitySearchQuery] = useState("");

  useEffect(
    () =>
      loadResource<{ risks: SodRisk[]; activities: SodActivity[]; mappings: SodRiskMappings }>(
        () => fetchJson("/api/sod-risks"),
        {
          onData: (data) => {
            setError(null);
            setRisks(data.risks);
            setActivities(data.activities);
            setMappings(data.mappings);
          },
          onError: (err) => {
            console.error("Falha ao carregar riscos de SoD:", err);
            setError(err);
          },
          onSettled: () => setLoading(false),
        }
      ),
    [reloadKey]
  );

  const stats = useMemo(() => SodCuration.selectStats(risks, mappings), [risks, mappings]);

  const filteredRisks = useMemo(
    () => SodCuration.selectFilteredRisks(risks, mappings, filterStatus, riskSearchQuery),
    [risks, mappings, filterStatus, riskSearchQuery]
  );

  const filteredActivities = useMemo(
    () => SodCuration.selectFilteredActivities(activities, activitySearchQuery),
    [activities, activitySearchQuery]
  );

  const selectedRisk = risks.find((r) => r.id === selectedRiskId) ?? null;

  const impliedFunctionalityIds = useMemo(
    () => SodCuration.selectImpliedFunctionalityIds(draftActivityIds, activities),
    [draftActivityIds, activities]
  );

  const selectRisk = (riskId: string) => {
    setSelectedRiskId(riskId);
    setDraftActivityIds(mappings[riskId] ?? []);
    setActivitySearchQuery("");
  };

  const toggleDraftActivity = (activityId: number) => {
    setDraftActivityIds((prev) => SodCuration.toggleActivity(prev, activityId));
  };

  const saveMapping = async () => {
    if (!selectedRiskId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/sod-risks/${encodeURIComponent(selectedRiskId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityIds: draftActivityIds }),
      });
      if (!res.ok) {
        console.error("Falha ao salvar mapeamento:", await res.text());
        return;
      }
      setMappings((prev) => ({ ...prev, [selectedRiskId]: draftActivityIds }));
    } finally {
      setSaving(false);
    }
  };

  // Aprender ligações de um relatório Vennx: prévia primeiro, gravação só depois de confirmar.
  const [learnPreview, setLearnPreview] = useState<{ fileName: string; plan: LearnedLinksPlan } | null>(null);
  const [learnMessage, setLearnMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [learning, setLearning] = useState(false);

  const previewLearn = async (file: File) => {
    setLearnMessage(null);
    setLearnPreview(null);
    try {
      const section = extractRiskSection(await readWorkbookRows(file));
      if (section === null) {
        throw new Error(`O arquivo não tem a seção "${RISK_SECTION_TITLE}".`);
      }
      setLearnPreview({ fileName: file.name, plan: SodCuration.planLearnedLinks(section, risks, activities, mappings) });
    } catch (err) {
      setLearnMessage({ kind: "error", text: err instanceof Error ? err.message : "Falha ao ler o relatório." });
    }
  };

  const cancelLearn = () => setLearnPreview(null);

  const confirmLearn = async () => {
    if (!learnPreview || learnPreview.plan.newLinks.length === 0) return;
    setLearning(true);
    try {
      const res = await fetch("/api/sod-risks/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: learnPreview.fileName,
          links: learnPreview.plan.newLinks.map(({ riskId, activityId }) => ({ riskId, activityId })),
        }),
      });
      const data = (await res.json()) as { links?: { riskId: string; activityId: number }[]; error?: string };
      if (!res.ok || !data.links) throw new Error(data.error ?? "Falha ao gravar as ligações.");
      const added = data.links;
      setMappings((prev) => {
        const next = { ...prev };
        for (const { riskId, activityId } of added) {
          const current = next[riskId] ?? [];
          if (!current.includes(activityId)) next[riskId] = [...current, activityId];
        }
        return next;
      });
      setLearnPreview(null);
      setLearnMessage({ kind: "success", text: `${added.length} ligação(ões) gravada(s) na matriz.` });
    } catch (err) {
      setLearnMessage({ kind: "error", text: err instanceof Error ? err.message : "Falha ao gravar as ligações." });
    } finally {
      setLearning(false);
    }
  };

  return {
    learnPreview,
    learnMessage,
    learning,
    previewLearn,
    cancelLearn,
    confirmLearn,
    loading,
    error,
    reload,
    risks,
    activities,
    mappings,
    stats,
    filterStatus,
    setFilterStatus,
    riskSearchQuery,
    setRiskSearchQuery,
    filteredRisks,
    activitySearchQuery,
    setActivitySearchQuery,
    filteredActivities,
    selectedRisk,
    draftActivityIds,
    impliedFunctionalityIds,
    selectRisk,
    toggleDraftActivity,
    saving,
    saveMapping,
  };
}

"use client";

import { useState } from "react";
import { AlertTriangle, Check, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseCatalogEntry } from "@/lib/catalog-entry";
import type { ModuleOption, VarCatalogItem } from "@/types";

const NEW_MODULE = "novo";
const EMPTY = { id: "", name: "", module: "", newModuleId: "", newModuleName: "" };

interface CatalogEntryFormProps {
  varCatalog: VarCatalogItem[];
  modules: ModuleOption[];
  onSave: (entry: VarCatalogItem, overwrite: boolean) => Promise<string | null>;
  onClose: () => void;
}

export function CatalogEntryForm({ varCatalog, modules, onSave, onClose }: CatalogEntryFormProps) {
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const isNewModule = form.module === NEW_MODULE;
  // "0" is the "todos os módulos" filter option, not a module.
  const realModules = modules.filter((m) => m.id !== "0");

  const set = (patch: Partial<typeof EMPTY>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setMessage(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.module) return setMessage({ ok: false, text: "Escolha o módulo." });

    const { item, error } = parseCatalogEntry({
      id: form.id,
      name: form.name,
      moduleId: isNewModule ? form.newModuleId : form.module,
      moduleName: isNewModule ? form.newModuleName : realModules.find((m) => m.id === form.module)?.name,
    });
    if (!item) return setMessage({ ok: false, text: error });

    const existing = varCatalog.find((i) => i.id === item.id);
    if (
      existing &&
      !window.confirm(
        `O ID ${item.id} já existe no dicionário.\n\nAtual: ${existing.name} (${existing.moduleName})\nNovo: ${item.name} (${item.moduleName})\n\nSubstituir?`
      )
    ) {
      return;
    }

    setSaving(true);
    const failure = await onSave(item, existing !== undefined);
    setSaving(false);
    if (failure) return setMessage({ ok: false, text: failure });
    setForm({ ...EMPTY, module: isNewModule ? String(item.moduleId) : form.module });
    setMessage({ ok: true, text: `${item.id} · ${item.name} ${existing ? "alterada" : "adicionada"}.` });
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end rounded-xl border border-border p-3.5"
    >
      <div className="space-y-1.5">
        <Label htmlFor="entry-id">ID</Label>
        <Input
          id="entry-id"
          inputMode="numeric"
          value={form.id}
          onChange={(e) => set({ id: e.target.value })}
          placeholder="9999"
          autoFocus
        />
      </div>
      <div className="space-y-1.5 sm:col-span-3">
        <Label htmlFor="entry-name">Funcionalidade</Label>
        <Input
          id="entry-name"
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="[01.02.03] Nome da funcionalidade"
        />
      </div>
      <div className="space-y-1.5 sm:col-span-4">
        <Label htmlFor="entry-module">Módulo</Label>
        {/* Radix emits "" while a just-created module isn't in the list yet; that isn't a user choice. */}
        <Select value={form.module} onValueChange={(module) => module && set({ module })}>
          <SelectTrigger id="entry-module">
            <SelectValue placeholder="Escolha o módulo" />
          </SelectTrigger>
          <SelectContent>
            {realModules.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
            <SelectItem value={NEW_MODULE}>Novo módulo...</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {isNewModule && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="entry-module-id">ID do módulo</Label>
            <Input
              id="entry-module-id"
              inputMode="numeric"
              value={form.newModuleId}
              onChange={(e) => set({ newModuleId: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="entry-module-name">Nome do módulo</Label>
            <Input
              id="entry-module-name"
              value={form.newModuleName}
              onChange={(e) => set({ newModuleName: e.target.value })}
            />
          </div>
        </>
      )}

      <div className="sm:col-span-4 flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={saving}>
          <Save className="w-3.5 h-3.5" />
          {saving ? "Salvando..." : "Salvar"}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
          Fechar
        </Button>
        {message && (
          <p
            role="status"
            className={`flex items-center gap-1.5 text-xs ${message.ok ? "text-success" : "text-destructive"}`}
          >
            {message.ok ? <Check className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}

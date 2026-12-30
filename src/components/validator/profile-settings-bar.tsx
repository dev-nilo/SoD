"use client";

import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ModuleOption } from "@/types";

interface ProfileSettingsBarProps {
  profileId: string;
  onProfileIdChange: (value: string) => void;
  profileCode: string;
  onProfileCodeChange: (value: string) => void;
  selectedModule: string;
  onSelectedModuleChange: (value: string) => void;
  availableModules: ModuleOption[];
  onContinue: () => void;
  canContinue: boolean;
}

export function ProfileSettingsBar({
  profileId,
  onProfileIdChange,
  profileCode,
  onProfileCodeChange,
  selectedModule,
  onSelectedModuleChange,
  availableModules,
  onContinue,
  canContinue,
}: ProfileSettingsBarProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-xl bg-muted/40 border border-border">
      <div>
        <Label htmlFor="profileId">ID do Perfil</Label>
        <Input
          id="profileId"
          value={profileId}
          onChange={(e) => onProfileIdChange(e.target.value)}
          placeholder="Ex: 3129"
          className="font-mono"
        />
      </div>

      <div>
        <Label htmlFor="profileCode">Código / Nome do Perfil</Label>
        <Input
          id="profileCode"
          value={profileCode}
          onChange={(e) => onProfileCodeChange(e.target.value)}
          placeholder="Ex: Z_COORDPERMARET"
          className="font-mono uppercase"
        />
      </div>

      <div>
        <Label htmlFor="module">Módulo</Label>
        <Select value={selectedModule} onValueChange={onSelectedModuleChange}>
          <SelectTrigger id="module">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {availableModules.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-end">
        <Button onClick={onContinue} disabled={!canContinue} className="w-full justify-center py-2">
          Continuar para Comparação
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

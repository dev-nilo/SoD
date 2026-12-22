"use client";

import { FileText, Trash2, UploadCloud } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

interface InputTabProps {
  rawInputText: string;
  onRawInputTextChange: (value: string) => void;
  onFileUpload: (file: File) => void;
}

export function InputTab({ rawInputText, onRawInputTextChange, onFileUpload }: InputTabProps) {
  const lineCount = rawInputText.split("\n").filter((l) => l.trim().length > 0).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Funcionalidades do RM
          </CardTitle>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-muted-foreground">{lineCount} linhas identificadas</span>
            {rawInputText.length > 0 && (
              <button
                type="button"
                onClick={() => onRawInputTextChange("")}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                Limpar
              </button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          <Textarea
            value={rawInputText}
            onChange={(e) => onRawInputTextChange(e.target.value)}
            rows={16}
            placeholder="Uma funcionalidade por linha"
          />
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-primary" />
              Carregar arquivo
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-border hover:border-foreground/30 rounded-xl p-6 cursor-pointer hover:bg-accent transition-colors text-center group">
              <UploadCloud className="w-8 h-8 text-muted-foreground group-hover:text-foreground transition-colors" />
              <span className="text-xs font-medium text-foreground mt-2">.xlsx, .csv ou .txt</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv,.txt,.tsv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onFileUpload(file);
                }}
                className="hidden"
              />
            </label>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

"use client";

import { FileText, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { FileButton } from "@/components/validator/file-button";

interface InputTabProps {
  rawInputText: string;
  onRawInputTextChange: (value: string) => void;
  onFileUpload: (file: File) => void;
}

export function InputTab({ rawInputText, onRawInputTextChange, onFileUpload }: InputTabProps) {
  const lineCount = rawInputText.split("\n").filter((l) => l.trim().length > 0).length;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" />
          Funcionalidades do RM
          <span className="text-xs font-normal text-muted-foreground">{lineCount} linhas</span>
        </CardTitle>

        <div className="flex items-center gap-2">
          {rawInputText.length > 0 && (
            <Button variant="ghost" onClick={() => onRawInputTextChange("")}>
              <Trash2 className="w-3.5 h-3.5" />
              Limpar
            </Button>
          )}
          <FileButton accept=".xlsx,.xls,.csv,.txt,.tsv" onFile={onFileUpload}>
            Carregar arquivo
          </FileButton>
        </div>
      </CardHeader>

      <CardContent>
        <Textarea
          value={rawInputText}
          onChange={(e) => onRawInputTextChange(e.target.value)}
          rows={16}
          placeholder="Uma funcionalidade por linha (ou carregue .xlsx, .csv ou .txt)"
        />
      </CardContent>
    </Card>
  );
}

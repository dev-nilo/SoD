"use client";

import { useRef, type ReactNode } from "react";
import { UploadCloud, type LucideIcon } from "lucide-react";

import { Button, type ButtonProps } from "@/components/ui/button";

interface FileButtonProps {
  accept: string;
  onFile: (file: File) => void;
  children: ReactNode;
  icon?: LucideIcon;
  variant?: ButtonProps["variant"];
  disabled?: boolean;
}

/** A real, focusable button that opens the file picker; picking the same file again reloads it. */
export function FileButton({
  accept,
  onFile,
  children,
  icon: Icon = UploadCloud,
  variant = "secondary",
  disabled,
}: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <Button type="button" variant={variant} disabled={disabled} onClick={() => input.current?.click()}>
        <Icon className="w-3.5 h-3.5" />
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

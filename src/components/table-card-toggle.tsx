// src/components/table-card-toggle.tsx
"use client";

import { Button } from "@/components/ui/button";
import { LayoutList, Table as TableIcon } from "lucide-react";

export function TableCardToggle({
  value, // "table" | "cards"
  onChange,
  className = "",
  compact = false, // true for tight toolbar versions
}: {
  value: "table" | "cards";
  onChange: (v: "table" | "cards") => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={`rounded-lg border bg-background p-1 ${className}`}>
      <Button
        variant={value === "table" ? "default" : "ghost"}
        size={compact ? "sm" : "default"}
        className="gap-1"
        onClick={() => onChange("table")}
      >
        <TableIcon className="h-4 w-4" />
        Table
      </Button>
      <Button
        variant={value === "cards" ? "default" : "ghost"}
        size={compact ? "sm" : "default"}
        className="gap-1"
        onClick={() => onChange("cards")}
      >
        <LayoutList className="h-4 w-4" />
        Cards
      </Button>
    </div>
  );
}

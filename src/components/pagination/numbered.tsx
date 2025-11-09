// src/components/pagination/numbered.tsx
"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function NumberedPagination({
  page,
  pageCount,
  total,
  disabled,
  onGo,
  className = "",
}: {
  page: number;
  pageCount: number;
  total?: number;
  disabled?: boolean;
  onGo: (page: number) => void;
  className?: string;
}) {
  if (!pageCount || pageCount <= 1) return null;

  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === pageCount || Math.abs(p - page) <= 2
  );

  return (
    <div className={`mt-6 flex flex-col items-center gap-3 ${className}`}>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onGo(Math.max(1, page - 1))}
          disabled={disabled || page <= 1}
          className="h-9"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Prev
        </Button>

        {pages.map((p, idx) => {
          const prev = pages[idx - 1];
          if (prev && p - prev > 1) {
            return (
              <span
                key={`ellipsis-${p}`}
                className="px-2 text-muted-foreground"
              >
                …
              </span>
            );
          }
          return (
            <Button
              key={p}
              size="sm"
              variant={p === page ? "default" : "outline"}
              onClick={() => onGo(p)}
              disabled={disabled}
              className="h-9"
            >
              {p}
            </Button>
          );
        })}

        <Button
          variant="outline"
          size="sm"
          onClick={() => onGo(Math.min(pageCount, page + 1))}
          disabled={disabled || page >= pageCount}
          className="h-9"
        >
          Next
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {typeof total === "number" && (
        <div className="text-xs text-muted-foreground">
          {total} {total === 1 ? "record" : "records"} • Page {page} of{" "}
          {pageCount}
        </div>
      )}
    </div>
  );
}

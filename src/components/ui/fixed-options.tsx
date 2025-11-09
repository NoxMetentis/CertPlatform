"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

type Side = "left" | "right" | "top" | "bottom";

type FixedOptionsProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: Side;
  /** Optional visual title (also used for a11y if ariaLabel not provided) */
  title?: string;
  /** Optional explicit a11y label for the dialog */
  ariaLabel?: string;
  /** Extra classes for the outer fixed container (rarely needed) */
  className?: string;
  /** Extra classes for the overlay */
  overlayClassName?: string;
  /** Extra classes for the slide-out panel */
  panelClassName?: string;
  /** Show an integrated close button in the top-right */
  showCloseButton?: boolean;
  /** Close drawer when overlay is clicked (default: true) */
  closeOnOverlayClick?: boolean;
  children?: React.ReactNode;
};

export function FixedOptions({
  open,
  onOpenChange,
  side = "right",
  title,
  ariaLabel,
  className,
  overlayClassName,
  panelClassName,
  showCloseButton = true,
  closeOnOverlayClick = true,
  children,
}: FixedOptionsProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const lastActiveRef = React.useRef<HTMLElement | null>(null);
  const titleId = React.useId();

  // Body scroll lock + focus restore
  React.useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    lastActiveRef.current = document.activeElement as HTMLElement | null;
    // Focus panel when opened
    panelRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
      if (e.key === "Tab") {
        // Simple focus trap
        const root = panelRef.current;
        if (!root) return;
        const focusables = root.querySelectorAll<HTMLElement>(
          'a[href],button,textarea,input,select,[tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && active === first) {
          last.focus();
          e.preventDefault();
        } else if (!e.shiftKey && active === last) {
          first.focus();
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      // Restore focus
      lastActiveRef.current?.focus?.();
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  // Position helpers
  const sidePosition =
    side === "right"
      ? "right-0 top-0 h-full"
      : side === "left"
      ? "left-0 top-0 h-full"
      : side === "top"
      ? "top-0 left-0 w-full"
      : "bottom-0 left-0 w-full";

  return createPortal(
    <div
      className={cn("fixed inset-0 z-[60]", className)}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-label={ariaLabel}
    >
      {/* Overlay */}
      <div
        className={cn("absolute inset-0 bg-black/50", overlayClassName)}
        onClick={() => closeOnOverlayClick && onOpenChange(false)}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          "absolute bg-background shadow-lg outline-none transition-transform duration-300",
          // Size defaults (customize via panelClassName)
          side === "left" || side === "right"
            ? "w-3/4 max-w-sm sm:w-[400px]"
            : "h-2/3 max-h-[90vh]",
          sidePosition,
          panelClassName
        )}
      >
        {/* Optional close button */}
        {showCloseButton && (
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted focus:outline-none"
            aria-label="Close panel"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
            >
              <path
                strokeWidth="2"
                strokeLinecap="round"
                d="M6 6l12 12M18 6L6 18"
              />
            </svg>
          </button>
        )}

        {/* Optional visible title (still keep screen-reader mapping) */}
        {title && (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        )}

        {children}
      </div>
    </div>,
    document.body
  );
}

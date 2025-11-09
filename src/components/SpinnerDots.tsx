"use client";
import { useEffect, useState } from "react";

type Props = {
  text?: string;
  dotIntervalMs?: number;
  size?: number; // spinner size in px
  className?: string; // wrapper
  textClassName?: string; // <-- NEW: styles for the text
  spinnerClassName?: string; // <-- NEW: styles for the spinner ring
  variant?: "dots" | "bounce";
};

export default function SpinnerDots({
  text = "Loading",
  dotIntervalMs = 300,
  size = 28,
  className = "",
  textClassName = "",
  spinnerClassName = "",
  variant = "bounce",
}: Props) {
  const [dots, setDots] = useState(0);

  useEffect(() => {
    if (variant !== "dots") return;
    const id = setInterval(() => setDots((d) => (d + 1) % 4), dotIntervalMs);
    return () => clearInterval(id);
  }, [variant, dotIntervalMs]);

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 ${className}`}
      role="status"
      aria-live="polite"
    >
      {/* <span
        className={`animate-spin rounded-full border-4 border-primary border-t-transparent ${spinnerClassName}`}
        style={{ width: size, height: size }}
      /> */}
      {variant === "bounce" ? (
        <p
          className={`text-sm text-muted-foreground font-medium inline-flex items-center ${textClassName}`}
        >
          {text}
          <span className="inline-flex ml-1">
            <span className="animate-bounce" style={{ animationDelay: "10ms" }}>
              .
            </span>
            <span
              className="animate-bounce"
              style={{ animationDelay: "120ms" }}
            >
              .
            </span>
            <span
              className="animate-bounce"
              style={{ animationDelay: "240ms" }}
            >
              .
            </span>
          </span>
        </p>
      ) : (
        <p
          className={`text-sm text-muted-foreground font-medium ${textClassName}`}
        >
          {text}
          {".".repeat(dots)}
        </p>
      )}
    </div>
  );
}

import type { ReactNode } from "react";
import { cn } from "@/utils/styles/utils";

interface LabelProps {
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Apple 风格标签
 * - 小字号、正常字重、清晰可读
 */
export function Label({ htmlFor, children, className }: LabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "text-[13px] font-normal leading-tight text-foreground select-none",
        className,
      )}
    >
      {children}
    </label>
  );
}

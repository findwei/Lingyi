/**
 * GlassModal — 多层玻璃弹窗
 *
 * 遮罩 glass-3（40px blur + 最高透明度）+ 内容 glass-2。
 * 「对焦」入场：scale(0.92→1) + blur(4px→0) 同步 250ms。
 * Escape 关闭 + 点击遮罩关闭（可选）。
 */
import { type ReactNode, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSafeTransition } from "@/lib/motion";
import { cn } from "@/utils/styles/utils";

export interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl";
  /** 点击遮罩关闭（默认 true） */
  closeOnOverlay?: boolean;
}

const MAX_W_MAP = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
};

const overlayV = { hidden: { opacity: 0 }, visible: { opacity: 1 } };
const contentV = {
  hidden: { opacity: 0, scale: 0.92, filter: "blur(4px)" },
  visible: { opacity: 1, scale: 1, filter: "blur(0px)" },
  exit: {
    opacity: 0,
    scale: 0.95,
    filter: "blur(2px)",
    transition: { duration: 0.15 },
  },
};

export function GlassModal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = "md",
  closeOnOverlay = true,
}: GlassModalProps) {
  const st = useSafeTransition({
    type: "spring",
    duration: 0.3,
    bounce: 0.15,
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* ── 遮罩 glass-3 ── */}
          <motion.div
            className={cn(
              "absolute inset-0 bg-[var(--color-surface-4)]",
              "backdrop-blur-[var(--blur-glass-4)]",
            )}
            variants={overlayV}
            initial="hidden"
            animate="visible"
            exit="hidden"
            transition={{ duration: 0.2 }}
            onClick={closeOnOverlay ? onClose : undefined}
            aria-hidden="true"
          />

          {/* ── 内容 glass-2 ── */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? "gm-title" : undefined}
            aria-describedby={description ? "gm-desc" : undefined}
            className={cn(
              "relative z-10 w-full mx-4 glass-2 rounded-2xl shadow-[var(--shadow-glass-lg)]",
              MAX_W_MAP[maxWidth],
            )}
            variants={contentV}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={st}
          >
            {(title || description) && (
              <div className="px-6 pt-6 pb-2">
                {title && (
                  <h2
                    id="gm-title"
                    className="text-lg font-semibold text-[var(--color-text-primary)]"
                  >
                    {title}
                  </h2>
                )}
                {description && (
                  <p
                    id="gm-desc"
                    className="mt-1 text-sm text-[var(--color-text-secondary)]"
                  >
                    {description}
                  </p>
                )}
              </div>
            )}
            <div className="px-6 py-4">{children}</div>
            {footer && (
              <div className="px-6 pb-6 pt-2 flex items-center justify-end gap-3">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

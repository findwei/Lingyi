/**
 * 动效工具 — framer-motion 预设 + prefers-reduced-motion 降级
 *
 * 所有复杂动效应通过此模块消费，确保：
 * 1. reduced-motion 时自动降级为 instant
 * 2. 统一缓动曲线常量，避免散落魔法数字
 */
import { useReducedMotion, type Transition } from "framer-motion";
import { useMemo } from "react";

/** reduced-motion → duration: 0，自动降级 */
export function useSafeTransition(t?: Transition): Transition | undefined {
  const prefersReduced = useReducedMotion();
  return useMemo(() => (prefersReduced ? { duration: 0 } : t), [prefersReduced, t]);
}

/** 预设 transition 常量 */
export const TRANSITIONS = {
  spring: { type: "spring" as const, duration: 0.3, bounce: 0.25 },
  bounce: { type: "spring" as const, duration: 0.4, bounce: 0.5 },
  fast: { type: "tween" as const, duration: 0.08, ease: [0.4, 0, 0.2, 1] },
  smooth: { type: "tween" as const, duration: 0.25, ease: [0.4, 0, 0.2, 1] },
  snap: { type: "spring" as const, stiffness: 400, damping: 30 },
} as const satisfies Record<string, Transition>;

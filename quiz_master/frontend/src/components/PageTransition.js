import React from "react";
import { motion, useReducedMotion } from "framer-motion";

export const MOTION_EASE = [0.22, 1, 0.36, 1];
export const PAGE_ENTER_DURATION = 0.28;
export const PAGE_EXIT_DURATION = 0.18;
export const SIDEBAR_DURATION = 0.28;

const slideVariants = {
  initial: { opacity: 0, x: 14, y: 6, scale: 0.992 },
  animate: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: {
      duration: PAGE_ENTER_DURATION,
      ease: MOTION_EASE,
    },
  },
  exit: {
    opacity: 0,
    x: -14,
    scale: 0.994,
    transition: {
      duration: PAGE_EXIT_DURATION,
      ease: MOTION_EASE,
    },
  },
};

const fadeVariants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: 0.22, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.16, ease: MOTION_EASE },
  },
};

const reducedVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.08 } },
  exit: { opacity: 0, transition: { duration: 0.06 } },
};

/**
 * Reusable route-level page transition wrapper combining subtle fade, horizontal/upward glide,
 * and micro-scale while respecting prefers-reduced-motion.
 */
export default function PageTransition({
  children,
  className = "",
  style,
  variant = "slide",
}) {
  const shouldReduceMotion = useReducedMotion();

  const activeVariants = shouldReduceMotion
    ? reducedVariants
    : variant === "fade"
    ? fadeVariants
    : slideVariants;

  return (
    <motion.div
      variants={activeVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      style={
        shouldReduceMotion || variant === "fade"
          ? style
          : { transformOrigin: "50% 20%", ...style }
      }
    >
      {children}
    </motion.div>
  );
}

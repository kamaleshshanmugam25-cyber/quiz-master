import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { MOTION_EASE } from "./PageTransition";

/**
 * Animated section container for panels, toolbars, charts, and tables.
 */
export function AnimatedSection({
  children,
  className = "",
  delay = 0,
  style,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={
        shouldReduceMotion
          ? { duration: 0.08 }
          : { duration: 0.3, delay, ease: MOTION_EASE }
      }
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

/**
 * Animated card container with capped stagger delay and optional subtle hover lift.
 */
export function AnimatedCard({
  children,
  index = 0,
  baseDelay = 0,
  hoverLift = true,
  className = "",
  style,
  onClick,
  ...rest
}) {
  const shouldReduceMotion = useReducedMotion();
  const cappedDelay = baseDelay + Math.min(index, 7) * 0.045;

  return (
    <motion.div
      initial={
        shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.985 }
      }
      animate={
        shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
      }
      whileHover={
        !shouldReduceMotion && hoverLift
          ? { y: -3, transition: { duration: 0.18, ease: MOTION_EASE } }
          : undefined
      }
      transition={
        shouldReduceMotion
          ? { duration: 0.08 }
          : { duration: 0.28, delay: cappedDelay, ease: MOTION_EASE }
      }
      className={className}
      style={style}
      onClick={onClick}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/**
 * Animated modal overlay + centered panel wrapper.
 */
export function AnimatedModal({
  children,
  onBackdropClick,
  backdropClassName = "fixed inset-0 z-[400] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm",
  panelClassName = "",
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.05 : 0.18 }}
      className={backdropClassName}
      onClick={onBackdropClick}
    >
      <motion.div
        initial={
          shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }
        }
        animate={
          shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
        }
        exit={
          shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }
        }
        transition={{
          duration: shouldReduceMotion ? 0.05 : 0.22,
          ease: MOTION_EASE,
        }}
        className={panelClassName}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

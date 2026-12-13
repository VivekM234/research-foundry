import React from 'react';
import { motion } from 'motion/react';

// Shared motion vocabulary. Moves are written as whole `transform` strings plus opacity, which the browser runs
// on the compositor: they keep their frame rate even while the main thread is busy rendering.
export const EASE = [0.22, 1, 0.36, 1];

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const move = (transform) => (still ? 'none' : transform);

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };

export const rise = {
  hidden: { opacity: 0, transform: move('translateY(18px)') },
  show: { opacity: 1, transform: move('translateY(0px)'), transition: { duration: 0.5, ease: EASE } },
};

/** Fades a block up (as one composited group) the first time it scrolls into view. */
export function Reveal({ children, className = '', delay = 0, as = 'div' }) {
  const Tag = motion[as];
  return (
    <Tag
      className={`fade-group ${className}`}
      initial={{ opacity: 0, transform: move('translateY(24px)') }}
      whileInView={{ opacity: 1, transform: move('translateY(0px)') }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay, ease: EASE }}
    >
      {children}
    </Tag>
  );
}

/** Horizontal meter that grows from the left. `value` is 0 to 1. */
export function Bar({ value, className = '', fillClassName = 'bg-[var(--rf-cobalt)]', trackClassName = 'bg-[var(--rf-rule)]' }) {
  const clamped = Math.max(0, Math.min(1, value || 0));
  return (
    <span aria-hidden="true" className={`block h-2.5 w-full overflow-hidden rounded-full ${trackClassName} ${className}`}>
      <motion.span
        className={`block h-full w-full origin-left rounded-full ${fillClassName}`}
        initial={{ transform: still ? `scaleX(${clamped})` : 'scaleX(0)' }}
        whileInView={{ transform: `scaleX(${clamped})` }}
        viewport={{ once: true }}
        transition={{ duration: 0.7, ease: EASE }}
      />
    </span>
  );
}

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion, type Variants } from "framer-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

// ─── Staggered entrances ─────────────────────────────────────────────────────
export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.04 },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
};

export function Stagger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div className={className} variants={staggerItem}>
      {children}
    </motion.div>
  );
}

// ─── Animated number counter ─────────────────────────────────────────────────
export function CountUp({
  value,
  duration = 1.1,
  className,
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={className}>{display}</span>;
}

// ─── Celebration confetti ────────────────────────────────────────────────────
const CONFETTI_COLORS = [
  "#C15F3C",
  "#1C6BBB",
  "#D97706",
  "#557A46",
  "#8B5A44",
  "#9A3412",
];

/**
 * Renders a short, centered confetti burst. Increment `fireKey` to trigger a
 * new burst (e.g. when a task is completed). Renders nothing until `fireKey > 0`.
 */
export function ConfettiBurst({ fireKey }: { fireKey: number }) {
  const particles = useMemo(
    () =>
      Array.from({ length: 26 }).map((_, i) => {
        const angle = (Math.PI * 2 * i) / 26 + (Math.random() - 0.5) * 0.6;
        const distance = 80 + Math.random() * 140;
        return {
          id: i,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance - 24,
          rotate: (Math.random() - 0.5) * 540,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          delay: Math.random() * 0.12,
          size: 6 + Math.random() * 5,
        };
      }),
    [fireKey],
  );

  if (fireKey <= 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center overflow-hidden">
      {particles.map((p) => (
        <motion.span
          key={`${fireKey}-${p.id}`}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.4, rotate: p.rotate }}
          transition={{ duration: 1.05, delay: p.delay, ease: "easeOut" }}
          className="absolute rounded-[1px]"
          style={{ backgroundColor: p.color, width: p.size, height: p.size * 1.6 }}
        />
      ))}
    </div>
  );
}

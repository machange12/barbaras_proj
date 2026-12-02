import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotionPref } from '../../lib/prefs';

/**
 * Fade + rise the first time a block scrolls into view.
 *
 * This used to be framer-motion's `whileInView`; it is now a CSS transition
 * driven by one IntersectionObserver, so the animation library no longer ships
 * with the first room (it was ~34% of that payload). Behaviour is unchanged:
 * opacity 0 → 1 and 18px → 0 over 0.6s ease-out, once, with an optional
 * delay; reduced motion shows the content immediately with no wrapper motion.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotionPref();
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (reduce) {
      setShown(true);
      return undefined;
    }
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.18 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduce]);

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      className={className ? `reveal ${className}` : 'reveal'}
      data-shown={shown ? 'true' : undefined}
      ref={ref}
      style={delay > 0 ? { transitionDelay: `${delay}s` } : undefined}
    >
      {children}
    </div>
  );
}

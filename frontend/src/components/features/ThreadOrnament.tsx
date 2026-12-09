import { useReducedMotionPref } from '../../lib/prefs';

/* ---------------------------------------------------------------------------
   The empty Red Thread: one delicate strand (and its shadow) lying across
   the page where no thread has been drawn yet.

   The shape is a cubic spline whose control points are morphed between two
   arrangements, so the line never snaps — it drifts, bows and settles the
   way a loose thread does when a page is moved. Two strands run at
   different periods so they never line up twice. With reduced motion the
   strand is drawn once, still and quiet.
   --------------------------------------------------------------------------- */

const STRAND_A = [
  'M 6 96 C 80 58, 140 130, 210 92 C 280 54, 340 134, 410 96 C 470 64, 530 122, 594 86',
  'M 6 84 C 92 120, 150 56, 220 100 C 290 144, 350 60, 420 106 C 482 140, 540 72, 594 112',
].join(';');

const STRAND_B = [
  'M 6 118 C 96 92, 150 150, 230 120 C 310 90, 360 148, 440 118 C 500 96, 548 134, 594 116',
  'M 6 128 C 88 152, 160 104, 236 132 C 312 160, 372 108, 448 136 C 512 158, 552 118, 594 138',
].join(';');

function Strand({
  d,
  duration,
  width,
  opacity,
  animate,
  className,
}: {
  d: string;
  duration: string;
  width: number;
  opacity: number;
  animate: boolean;
  className?: string;
}) {
  const [rest, drift] = d.split(';');

  return (
    <path
      className={className}
      d={rest}
      fill="none"
      opacity={opacity}
      strokeLinecap="round"
      strokeWidth={width}
      vectorEffect="non-scaling-stroke"
    >
      {animate ? (
        <animate
          attributeName="d"
          calcMode="spline"
          dur={duration}
          keySplines="0.42 0 0.58 1; 0.42 0 0.58 1"
          keyTimes="0; 0.5; 1"
          repeatCount="indefinite"
          values={`${rest}; ${drift}; ${rest}`}
        />
      ) : null}
    </path>
  );
}

export function ThreadOrnament({ className }: { className?: string }) {
  const reduced = useReducedMotionPref();
  const animate = !reduced;

  return (
    <div
      aria-hidden="true"
      className={`thread-ornament${className ? ` ${className}` : ''}`}
      data-motion={animate ? 'full' : 'reduced'}
    >
      <svg
        className="thread-ornament__svg"
        preserveAspectRatio="none"
        role="presentation"
        viewBox="0 0 600 200"
      >
        <g className="thread-ornament__drift">
          <Strand
            animate={animate}
            className="thread-ornament__strand thread-ornament__strand--far"
            d={STRAND_B}
            duration="17s"
            opacity={0.35}
            width={0.9}
          />
          <Strand
            animate={animate}
            className="thread-ornament__strand"
            d={STRAND_A}
            duration="11s"
            opacity={0.9}
            width={1.5}
          />
        </g>
      </svg>
    </div>
  );
}

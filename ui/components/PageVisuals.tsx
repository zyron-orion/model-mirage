import { useId, type CSSProperties } from "react";


const STARS: Array<[number, number, number]> = [
  [48, 34, 1.1],
  [112, 22, 1.4],
  [168, 60, 0.9],
  [86, 104, 1],
  [196, 30, 0.8],
  [352, 20, 1.3],
  [520, 36, 1],
  [538, 92, 1.2],
  [506, 150, 0.9],
  [232, 206, 1],
  [470, 204, 1.2],
];

function Platform({ uid, cx, cy, rx, color }: { uid: string; cx: number; cy: number; rx: number; color: string }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <ellipse rx={rx} ry={rx * 0.17} stroke="#38BDF8" strokeOpacity="0.28" strokeWidth="1.2" />
      <ellipse rx={rx * 0.74} ry={rx * 0.125} stroke="#60A5FA" strokeOpacity="0.5" strokeWidth="1.4" />
      <ellipse rx={rx * 0.5} ry={rx * 0.085} stroke="#A855F7" strokeOpacity="0.62" strokeWidth="1.5" />
      <ellipse rx={rx * 0.3} ry={rx * 0.05} fill={color} fillOpacity="0.24" filter={`url(#${uid}-glow)`} />
    </g>
  );
}

/** A signal packet travelling along `d`. Starts and ends transparent, so it reads as a pulse, not a dot. */
function Pulse({ d, color, delay }: { d: string; color: string; delay: number }) {
  return (
    <circle
      r="2.6"
      fill={color}
      className="pg-travel"
      style={{ offsetPath: `path("${d}")`, animationDelay: `${delay}s` } as CSSProperties}
    />
  );
}

function OrbitNode({ x, y, color, stroke, delay }: { x: number; y: number; color: string; stroke: string; delay: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="10" fill="#0B1020" stroke={stroke} strokeWidth="1.4" />
      <circle cx={x} cy={y} r="3.6" fill={color} />
      <circle
        cx={x}
        cy={y}
        r="10"
        fill="none"
        stroke={color}
        strokeOpacity="0.55"
        className="pg-halo"
        style={{ animationDelay: `${delay}s` }}
      />
    </g>
  );
}

/** Results (empty): the brand plate hovers over the platform while the evidence nodes feed it. */
export function ResultEmptyVisual() {
  const uid = useId();
  const line = `url(#${uid}-line)`;
  const glow = `url(#${uid}-glow)`;
  const nodes: Array<[number, number, string, number]> = [
    [24, 58, "#67E8F9", 0],
    [196, 66, "#C084FC", 0.9],
    [42, 126, "#38BDF8", 1.8],
    [180, 130, "#34D399", 2.6],
  ];
  return (
    <svg viewBox="0 0 220 190" fill="none" className="pg-scene-svg pg-empty-svg" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`${uid}-line`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="48%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <radialGradient id={`${uid}-aura`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.4" />
          <stop offset="55%" stopColor="#2563EB" stopOpacity="0.13" />
          <stop offset="100%" stopColor="#080B16" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-fade`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="72%" stopColor="#fff" />
          <stop offset="100%" stopColor="#000" />
        </radialGradient>
        <mask id={`${uid}-mask`}>
          <rect width="220" height="190" fill={`url(#${uid}-fade)`} />
        </mask>
        <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-plate`} x1="78" y1="34" x2="142" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.2" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="220" height="190" fill={`url(#${uid}-aura)`} mask={`url(#${uid}-mask)`} />
      <g fill="#E0E7FF" opacity="0.75">
        {STARS.filter(([x]) => x < 240).map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy * 0.8} r={r} />
        ))}
      </g>

      <Platform uid={uid} cx={110} cy={158} rx={82} color="#8B5CF6" />
      <path d="M100 102 L120 102 L134 158 L86 158Z" fill={`url(#${uid}-beam)`} opacity="0.4" />
      <path d="M110 102V150" stroke="#A5F3FC" strokeWidth="2.2" strokeOpacity="0.85" filter={glow} />

      <ellipse cx="110" cy="96" rx="86" ry="27" stroke={line} strokeOpacity="0.55" strokeDasharray="5 9" className="pg-orbit" />

      <g className="pg-float">
        <path d="M142 36 L156 28 V92 L142 100Z" fill="#1B2547" stroke={line} strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="78" y="36" width="64" height="64" rx="9" fill={`url(#${uid}-plate)`} stroke={line} strokeWidth="1.8" filter={glow} />
        <rect x="85" y="43" width="50" height="50" rx="6" stroke="#E0E7FF" strokeOpacity="0.2" />
        <text
          x="110"
          y="70"
          fill="#EDE9FE"
          fontFamily="var(--font-mono)"
          fontSize="30"
          fontWeight="700"
          textAnchor="middle"
          dominantBaseline="central"
        >
          M
        </text>
      </g>

      {nodes.map(([x, y, color, delay]) => (
        <OrbitNode key={`${x}-${y}`} x={x} y={y} color={color} stroke={line} delay={delay} />
      ))}
      <Pulse d="M34 58 L78 66" color="#67E8F9" delay={0.3} />
      <Pulse d="M186 66 L142 66" color="#C084FC" delay={1.4} />
      <Pulse d="M52 126 L80 96" color="#38BDF8" delay={2.2} />
      <Pulse d="M170 130 L140 96" color="#34D399" delay={3} />
      <Pulse d="M106 156 L108 136" color="#67E8F9" delay={0} />
      <Pulse d="M114 156 L112 136" color="#C084FC" delay={1.2} />
    </svg>
  );
}

export { ProviderOrbitVisual, RadarScanVisual, ShieldFingerprintVisual, UpdateOrbitVisual } from "./PrismArt";

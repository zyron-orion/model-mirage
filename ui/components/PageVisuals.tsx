import { useId, type CSSProperties, type ReactNode } from "react";

/* Shared scene furniture: the same aura, star field and light trails as the dashboard hero. */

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

function Scene({ uid, aura, children }: { uid: string; aura: string; children: ReactNode }) {
  const line = `url(#${uid}-line)`;
  return (
    <svg viewBox="0 0 560 230" fill="none" className="pg-scene-svg" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`${uid}-line`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="48%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <radialGradient id={`${uid}-aura`} cx="64%" cy="46%" r="54%">
          <stop offset="0%" stopColor={aura} stopOpacity="0.4" />
          <stop offset="55%" stopColor="#2563EB" stopOpacity="0.13" />
          <stop offset="100%" stopColor="#080B16" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-fade`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="72%" stopColor="#fff" />
          <stop offset="100%" stopColor="#000" />
        </radialGradient>
        <mask id={`${uid}-mask`}>
          <rect width="560" height="230" fill={`url(#${uid}-fade)`} />
        </mask>
        <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="560" height="230" fill={`url(#${uid}-aura)`} mask={`url(#${uid}-mask)`} />
      <g fill="#E0E7FF" opacity="0.75">
        {STARS.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
      <g fill="none" stroke={line}>
        <path d="M-20 212C90 168 180 222 300 176 380 146 460 132 580 150" strokeWidth="1.5" />
        <path d="M-10 226C110 194 200 238 330 198 410 174 480 162 580 176" strokeWidth="1" opacity="0.6" />
      </g>
      {children}
    </svg>
  );
}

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

/** Providers: the endpoint you audit sits on the platform, its satellites orbit it. */
export function ProviderOrbitVisual() {
  const uid = useId();
  const line = `url(#${uid}-line)`;
  const glow = `url(#${uid}-glow)`;
  const nodes: Array<[number, number, string]> = [
    [300, 26, "#67E8F9"],
    [141, 53, "#C084FC"],
    [472, 59, "#38BDF8"],
    [96, 157, "#67E8F9"],
    [504, 157, "#C084FC"],
  ];
  const units: Array<[string, number]> = [
    ["#38BDF8", 58],
    ["#A855F7", 40],
    ["#34D399", 70],
  ];
  return (
    <Scene uid={uid} aura="#3B82F6">
      <g fill="none" stroke={line}>
        <path d="M72 120A228 94 0 0 1 528 120" strokeOpacity="0.3" strokeDasharray="5 9" />
        {nodes.map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M300 120 L${x} ${y}`} strokeOpacity="0.26" strokeWidth="1" />
        ))}
      </g>
      <Platform uid={uid} cx={300} cy={200} rx={152} color="#38BDF8" />

      {nodes
        .filter(([, y]) => y < 120)
        .map(([x, y, color], index) => (
          <OrbitNode key={`${x}-${y}`} x={x} y={y} color={color} stroke={line} delay={index * 0.7} />
        ))}

      <ellipse cx="300" cy="124" rx="98" ry="74" fill="#3B82F6" fillOpacity="0.14" filter={glow} />
      <path d="M300 62V42" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" filter={glow} />
      <circle cx="300" cy="38" r="3" fill="#E0F2FE" />
      <circle cx="300" cy="38" r="9" fill="none" stroke="#67E8F9" className="pg-halo" />

      <g filter={glow}>
        {units.map(([color, bar], index) => (
          <g key={color}>
            <rect x="244" y={62 + index * 44} width="112" height="38" rx="9" fill="#111A33" stroke={line} strokeWidth="1.6" />
            <circle cx="260" cy={81 + index * 44} r="3" fill={color} />
            <rect x="274" y={79 + index * 44} width={bar} height="4" rx="2" fill="#E0E7FF" fillOpacity="0.45" />
            <rect x="334" y={77 + index * 44} width="10" height="6" rx="3" fill={color} fillOpacity="0.4" />
          </g>
        ))}
      </g>

      <path
        d="M72 120A228 94 0 0 0 528 120"
        stroke={line}
        strokeOpacity="0.6"
        strokeDasharray="5 9"
        className="pg-orbit"
      />
      {nodes
        .filter(([, y]) => y > 120)
        .map(([x, y, color], index) => (
          <OrbitNode key={`${x}-${y}`} x={x} y={y} color={color} stroke={line} delay={1.2 + index * 0.8} />
        ))}

      <Pulse d="M300 100 L141 53" color="#67E8F9" delay={0} />
      <Pulse d="M300 124 L472 59" color="#C084FC" delay={1.1} />
      <Pulse d="M300 148 L504 157" color="#67E8F9" delay={2.2} />
      <Pulse d="M300 148 L96 157" color="#38BDF8" delay={3.1} />
    </Scene>
  );
}

/** Run: the probe console feeds the radar, the sweep looks for the endpoint's response. */
export function RadarScanVisual() {
  const uid = useId();
  const line = `url(#${uid}-line)`;
  const rows: Array<[number, number, string]> = [
    [96, 112, "#34D399"],
    [124, 86, "#38BDF8"],
    [152, 128, "#A855F7"],
  ];
  const blips: Array<[number, number, string, number]> = [
    [-46, -44, "#C084FC", 0],
    [40, -20, "#E0F2FE", 0.8],
    [28, 52, "#34D399", 1.5],
    [-30, 34, "#67E8F9", 2.1],
  ];
  return (
    <Scene uid={uid} aura="#8B5CF6">
      <g>
        <rect x="34" y="46" width="236" height="142" rx="14" fill="#0B1020" fillOpacity="0.84" stroke={line} strokeWidth="1.2" />
        <path d="M34 78H270" stroke={line} strokeOpacity="0.5" />
        <circle cx="54" cy="62" r="3" fill="#A855F7" />
        <circle cx="66" cy="62" r="3" fill="#38BDF8" />
        <rect x="166" y="59" width="86" height="6" rx="3" fill="#E0E7FF" fillOpacity="0.25" />
        {rows.map(([y, bar, color]) => (
          <g key={y}>
            <rect x="50" y={y - 9} width="18" height="18" rx="5" fill="#3B82F6" fillOpacity="0.14" stroke={line} />
            <rect x="78" y={y - 3.5} width={bar} height="7" rx="3.5" fill="#E0E7FF" fillOpacity="0.45" />
            <circle cx="256" cy={y} r="3.5" fill={color} />
          </g>
        ))}
      </g>

      <path d="M270 117H306" stroke={line} strokeDasharray="3 5" className="pg-orbit" />
      <Pulse d="M270 96 L306 117" color="#67E8F9" delay={0} />
      <Pulse d="M270 152 L306 117" color="#C084FC" delay={1.4} />

      <circle cx="404" cy="118" r="98" fill="#8B5CF6" fillOpacity="0.08" />
      <g transform="translate(404 118)">
        <g fill="none" stroke={line}>
          <circle r="98" strokeOpacity="0.4" strokeDasharray="2 9" />
          <circle r="70" strokeOpacity="0.55" />
          <circle r="42" strokeOpacity="0.75" />
          <circle r="15" strokeOpacity="0.9" />
          <path d="M-98 0H98M0-98V98" strokeOpacity="0.3" />
        </g>
        <g className="pg-sweep">
          <path d="M0 0L98-34A104 104 0 0 1 98 34Z" fill="#38BDF8" fillOpacity="0.16" />
          <path d="M0 0L98 0" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" />
        </g>
        {blips.map(([cx, cy, color, delay]) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="8" fill="none" stroke={color} strokeOpacity="0.6" className="pg-halo" style={{ animationDelay: `${delay}s` }} />
            <circle cx={cx} cy={cy} r="3.6" fill={color} />
          </g>
        ))}
        <circle r="5" fill="#E0F2FE" filter={`url(#${uid}-glow)`} />
      </g>
    </Scene>
  );
}

/** Results: the verdict seal. Evidence on one side, the shield that weighs it on the other. */
export function ShieldFingerprintVisual() {
  const uid = useId();
  const line = `url(#${uid}-line)`;
  const cards: Array<[number, number, string]> = [
    [44, 0.88, "#34D399"],
    [96, 0.46, "#38BDF8"],
    [148, 0.22, "#A855F7"],
  ];
  return (
    <Scene uid={uid} aura="#34D399">
      <g fill="none" stroke={line} strokeOpacity="0.3">
        {cards.map(([y]) => (
          <path key={y} d={`M248 ${y + 21} C 292 ${y + 21}, 310 112, 346 112`} />
        ))}
      </g>

      {cards.map(([y, ratio, color]) => (
        <g key={y}>
          <rect x="34" y={y} width="214" height="42" rx="10" fill="#0B1020" fillOpacity="0.84" stroke={line} strokeWidth="1.2" />
          <rect x="48" y={y + 10} width="64" height="5" rx="2.5" fill="#E0E7FF" fillOpacity="0.4" />
          <rect x="48" y={y + 24} width="160" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.07" />
          <rect x="48" y={y + 24} width={Math.round(160 * ratio)} height="5" rx="2.5" fill={color} fillOpacity="0.85" />
        </g>
      ))}

      <circle cx="392" cy="112" r="104" stroke={line} strokeOpacity="0.5" strokeDasharray="4 12" className="pg-orbit" />
      <ellipse cx="392" cy="112" rx="92" ry="86" fill="#34D399" fillOpacity="0.12" filter={`url(#${uid}-glow)`} />

      <g transform="translate(392 112)" filter={`url(#${uid}-glow)`}>
        <path
          d="M0-78 62-54v46c0 36-24 62-62 80C-24 54-48 28-48-8v-46L0-78Z"
          fill="#111A33"
          fillOpacity="0.82"
          stroke={line}
          strokeWidth="2"
        />
        <g stroke="#67E8F9" strokeLinecap="round" opacity="0.9">
          <path d="M0-46c-22 0-38 16-38 38 0 14-2 26-7 37" />
          <path d="M0-46c22 0 38 16 38 38 0 13-2 27-7 39" />
          <path d="M0-32c-14 0-24 10-24 24 0 13-2 25-6 35" />
          <path d="M0-32c14 0 24 10 24 24 0 13-3 26-7 37" />
          <path d="M0-18c-6 0-10 4-10 10 0 12-1 23-5 33" />
          <path d="M0-18c6 0 10 4 10 10 0 12-2 24-6 34" />
          <path d="M0-6v34" />
        </g>
        <OrbitNode x={-74} y={-74} color="#C084FC" stroke={line} delay={0} />
        <OrbitNode x={104} y={-6} color="#67E8F9" stroke={line} delay={1} />
        <OrbitNode x={-64} y={82} color="#34D399" stroke={line} delay={2} />
        <circle cx="38" cy="34" r="16" fill="#0F2A22" fillOpacity="0.95" stroke="#34D399" strokeWidth="1.8" />
        <path d="m31 34.5 5 5 9.5-11" stroke="#D1FAE5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      <Pulse d="M248 65 C 292 65, 310 112, 346 112" color="#34D399" delay={0} />
      <Pulse d="M248 117 C 292 117, 310 112, 346 112" color="#38BDF8" delay={1.2} />
      <Pulse d="M248 169 C 292 169, 310 112, 346 112" color="#C084FC" delay={2.4} />
    </Scene>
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

/** Updates: a new build descends the beam onto the platform while the release note waits beside it. */
export function UpdateOrbitVisual() {
  const uid = useId();
  const line = `url(#${uid}-line)`;
  const glow = `url(#${uid}-glow)`;
  const nodes: Array<[number, number, string, number]> = [
    [248, 140, "#67E8F9", 0],
    [544, 140, "#38BDF8", 0.9],
    [450, 178, "#C084FC", 1.7],
    [342, 178, "#67E8F9", 2.5],
  ];
  return (
    <Scene uid={uid} aura="#A855F7">
      <path d="M238 150A158 30 0 0 1 554 150" stroke={line} strokeOpacity="0.35" strokeDasharray="5 9" />
      <Platform uid={uid} cx={396} cy={198} rx={140} color="#A855F7" />
      {nodes
        .filter(([, y]) => y < 150)
        .map(([x, y, color, delay]) => (
          <OrbitNode key={`${x}-${y}`} x={x} y={y} color={color} stroke={line} delay={delay} />
        ))}

      <g>
        <rect x="34" y="66" width="210" height="80" rx="12" fill="#0B1020" fillOpacity="0.84" stroke={line} strokeWidth="1.2" />
        <circle cx="60" cy="94" r="13" fill="#A855F7" fillOpacity="0.16" stroke={line} strokeWidth="1.4" />
        <path d="M60 100V88M55 93l5-5 5 5" stroke="#E9D5FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="84" y="84" width="104" height="6" rx="3" fill="#E0E7FF" fillOpacity="0.45" />
        <rect x="84" y="97" width="68" height="6" rx="3" fill="#E0E7FF" fillOpacity="0.2" />
        <rect x="50" y="118" width="58" height="16" rx="8" fill="#8B5CF6" fillOpacity="0.16" stroke="#A855F7" strokeOpacity="0.6" />
        <rect x="60" y="124" width="38" height="4" rx="2" fill="#D8B4FE" />
        <rect x="118" y="124" width="88" height="4" rx="2" fill="#E0E7FF" fillOpacity="0.18" />
      </g>
      <path d="M244 106 L338 98" stroke={line} strokeOpacity="0.3" />
      <Pulse d="M244 106 L338 98" color="#C084FC" delay={0.6} />

      <path d="M380 164 412 164 426 198 366 198Z" fill={`url(#${uid}-beam)`} opacity="0.45" />
      <path d="M396 164V192" stroke="#A5F3FC" strokeWidth="2.4" strokeOpacity="0.85" filter={glow} />

      <g className="pg-float">
        <path d="M396 34 454 66 396 98 338 66Z" fill="#1B2547" stroke={line} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M338 66 396 98V164L338 132Z" fill="#111A33" stroke={line} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M454 66 396 98V164L454 132Z" fill="#151F3F" stroke={line} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M367 82 396 98M425 82 396 98" stroke="#E0F2FE" strokeOpacity="0.35" />
        <circle cx="470" cy="44" r="14" fill="#0B1020" fillOpacity="0.9" stroke="#34D399" strokeWidth="1.6" />
        <path d="M470 37v12M464.5 44l5.5 5.5 5.5-5.5M463 55h14" stroke="#6EE7B7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      <path d="M238 150A158 30 0 0 0 554 150" stroke={line} strokeOpacity="0.6" strokeDasharray="5 9" className="pg-orbit" />
      {nodes
        .filter(([, y]) => y > 150)
        .map(([x, y, color, delay]) => (
          <OrbitNode key={`${x}-${y}`} x={x} y={y} color={color} stroke={line} delay={delay} />
        ))}

      <Pulse d="M390 192 L384 166" color="#67E8F9" delay={0} />
      <Pulse d="M396 192 L396 166" color="#C084FC" delay={0.9} />
      <Pulse d="M402 192 L408 166" color="#67E8F9" delay={1.8} />
    </Scene>
  );
}

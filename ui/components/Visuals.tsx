import { useId } from "react";

export function BrandMarkM() {
  const gradId = useId();
  return (
    <svg viewBox="0 0 40 36" fill="none" className="mm-brand-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`${gradId}-a`} x1="2" y1="4" x2="38" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={`${gradId}-b`} x1="12" y1="6" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <path
        d="M3 31 11.2 5.5c.6-1.8 3-2 3.9-.3L20 14.5l4.9-9.3c.9-1.7 3.3-1.5 3.9.3L37 31h-6.6l-4.5-14.2L21.5 25a1.7 1.7 0 0 1-3 0l-4.4-8.2L9.6 31H3Z"
        fill={`url(#${gradId}-a)`}
      />
      <path d="M14.1 16.8 18.5 25a1.7 1.7 0 0 0 3 0l4.4-8.2-5.9 3.6-5.9-3.6Z" fill={`url(#${gradId}-b)`} opacity="0.9" />
    </svg>
  );
}

export function HologramBrain() {
  const uid = useId();
  return (
    <svg
      viewBox="0 0 420 278"
      fill="none"
      className="mm-brain-svg"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <radialGradient id={`${uid}-aura`} cx="58%" cy="44%" r="50%">
          <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.48" />
          <stop offset="45%" stopColor="#3B82F6" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#080B16" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-core`} cx="50%" cy="46%" r="52%">
          <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.65" />
          <stop offset="70%" stopColor="#8B5CF6" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.08" />
        </radialGradient>
        <linearGradient id={`${uid}-brain-l`} x1="150" y1="36" x2="260" y2="178" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={`${uid}-brain-r`} x1="230" y1="36" x2="328" y2="178" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="50%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={`${uid}-beam`} x1="236" y1="138" x2="236" y2="246" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-trail`} x1="10" y1="210" x2="410" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" stopOpacity="0" />
          <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.45" />
          <stop offset="70%" stopColor="#A855F7" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Cosmic aura & light trails */}
      <rect width="420" height="278" fill={`url(#${uid}-aura)`} />
      <path d="M-20 225 C 85 180, 180 235, 295 192 C 350 171, 395 155, 430 165" stroke={`url(#${uid}-trail)`} strokeWidth="1.5" />
      <path d="M-10 245 C 110 212, 195 256, 315 215 C 365 198, 405 188, 430 198" stroke={`url(#${uid}-trail)`} strokeWidth="1" opacity="0.7" />
      <path d="M20 185 C 120 142, 195 170, 278 135 C 340 109, 385 95, 425 112" stroke={`url(#${uid}-trail)`} strokeWidth="1" opacity="0.45" />

      {/* Subtle stars */}
      <g fill="#E0E7FF" opacity="0.75">
        <circle cx="52" cy="42" r="1.1" />
        <circle cx="114" cy="28" r="1.4" />
        <circle cx="136" cy="76" r="0.9" />
        <circle cx="88" cy="128" r="1" />
        <circle cx="358" cy="38" r="1.3" />
        <circle cx="384" cy="96" r="1" />
        <circle cx="342" cy="182" r="1.1" />
        <circle cx="105" cy="212" r="1" />
        <circle cx="378" cy="222" r="1.3" />
      </g>

      {/* Glowing circular platform */}
      <g transform="translate(236 236)">
        <ellipse cx="0" cy="0" rx="124" ry="26" stroke="#38BDF8" strokeOpacity="0.28" strokeWidth="1.2" />
        <ellipse cx="0" cy="0" rx="96" ry="20" stroke="#60A5FA" strokeOpacity="0.52" strokeWidth="1.4" />
        <ellipse cx="0" cy="0" rx="68" ry="14" stroke="#A855F7" strokeOpacity="0.65" strokeWidth="1.5" />
        <ellipse cx="0" cy="0" rx="44" ry="9" fill="#38BDF8" fillOpacity="0.24" filter={`url(#${uid}-glow)`} />
        <ellipse cx="0" cy="0" rx="22" ry="5" fill="#E0F2FE" fillOpacity="0.75" />
      </g>

      {/* Vertical energy beam */}
      <path d="M222 146 L250 146 L264 236 L208 236 Z" fill={`url(#${uid}-beam)`} opacity="0.42" />
      <path d="M236 146 L236 226" stroke="#A5F3FC" strokeWidth="2.4" strokeOpacity="0.85" filter={`url(#${uid}-glow)`} />

      {/* 3D Brain Silhouette + Neural Lattice */}
      <g filter={`url(#${uid}-glow)`}>
        {/* Outer translucent volume */}
        <path
          d="M235 42
             C 208 38, 178 48, 164 70
             C 146 77, 138 97, 143 116
             C 138 134, 148 154, 168 161
             C 178 175, 198 182, 217 176
             C 223 185, 232 192, 236 196
             C 242 192, 250 185, 256 177
             C 276 182, 298 174, 308 158
             C 325 150, 333 130, 326 112
             C 332 92, 320 71, 302 65
             C 289 47, 261 38, 235 42 Z"
          fill={`url(#${uid}-core)`}
          fillOpacity="0.42"
          stroke={`url(#${uid}-brain-l)`}
          strokeWidth="1.8"
        />
      </g>

      {/* Brain folds & neural mesh */}
      <g strokeLinecap="round" fill="none">
        {/* Left hemisphere sulci (cyan-blue) */}
        <path d="M233 48 C 228 74, 229 120, 234 176" stroke="#93C5FD" strokeWidth="1.4" strokeOpacity="0.7" />
        <path d="M174 68 C 188 64, 206 72, 216 86 C 204 94, 184 96, 169 88" stroke="#67E8F9" strokeWidth="1.5" strokeOpacity="0.9" />
        <path d="M150 105 C 166 100, 186 108, 204 102 C 216 98, 224 108, 222 120" stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.88" />
        <path d="M152 136 C 170 126, 190 132, 206 144 C 216 151, 224 146, 228 138" stroke="#60A5FA" strokeWidth="1.4" strokeOpacity="0.85" />
        <path d="M175 158 C 192 152, 205 162, 218 168" stroke="#A5F3FC" strokeWidth="1.3" strokeOpacity="0.8" />
        <path d="M192 52 C 204 58, 218 60, 228 54" stroke="#67E8F9" strokeWidth="1.3" strokeOpacity="0.85" />

        {/* Right hemisphere sulci (violet-magenta) */}
        <path d="M242 54 C 260 56, 282 64, 294 78 C 280 88, 260 88, 246 80" stroke="#C084FC" strokeWidth="1.5" strokeOpacity="0.9" />
        <path d="M244 98 C 264 96, 284 104, 304 98 C 314 95, 320 104, 318 114" stroke="#E879F9" strokeWidth="1.45" strokeOpacity="0.86" />
        <path d="M244 126 C 262 118, 282 124, 300 134 C 312 141, 314 150, 304 156" stroke="#A855F7" strokeWidth="1.5" strokeOpacity="0.9" />
        <path d="M246 156 C 262 150, 276 156, 292 164" stroke="#818CF8" strokeWidth="1.35" strokeOpacity="0.85" />
        <path d="M254 44 C 266 50, 278 54, 290 58" stroke="#D8B4FE" strokeWidth="1.3" strokeOpacity="0.82" />

        {/* Neural connections */}
        <path d="M176 86 L204 102 L222 86 L246 80 L282 96 L262 124 L234 114 L204 144 L236 154 L274 148" stroke="#E0F2FE" strokeWidth="0.9" strokeOpacity="0.6" />
      </g>

      {/* Luminous synaptic nodes */}
      <g>
        <circle cx="176" cy="86" r="2.6" fill="#67E8F9" />
        <circle cx="204" cy="102" r="2.4" fill="#E0F2FE" />
        <circle cx="222" cy="86" r="2.2" fill="#93C5FD" />
        <circle cx="246" cy="80" r="2.5" fill="#E879F9" />
        <circle cx="282" cy="96" r="2.6" fill="#C084FC" />
        <circle cx="262" cy="124" r="2.3" fill="#A855F7" />
        <circle cx="234" cy="114" r="3" fill="#FFFFFF" />
        <circle cx="204" cy="144" r="2.4" fill="#38BDF8" />
        <circle cx="236" cy="154" r="2.6" fill="#A5F3FC" />
        <circle cx="274" cy="148" r="2.3" fill="#C084FC" />
        <circle cx="158" cy="122" r="2" fill="#67E8F9" />
        <circle cx="310" cy="120" r="2" fill="#E879F9" />
      </g>
    </svg>
  );
}

export function NeonFingerprint() {
  const uid = useId();
  return (
    <svg viewBox="0 0 180 180" fill="none" className="mm-dna-svg" aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}-bg`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#3B82F6" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#141827" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-line`} x1="35" y1="25" x2="145" y2="155" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="48%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="90" cy="90" r="80" fill={`url(#${uid}-bg)`} />
      <g stroke={`url(#${uid}-line)`} strokeWidth="2.1" strokeLinecap="round" filter={`url(#${uid}-glow)`}>
        <path d="M90 30c-30 0-52 22-52 52 0 19-3 35-9 50" strokeDasharray="95 14 48 12" />
        <path d="M90 30c30 0 52 22 52 52 0 18-3 36-10 53" strokeDasharray="110 14 40 12" />
        <path d="M90 42c-23 0-40 17-40 40 0 18-3 34-9 48" strokeDasharray="78 10 42 10" />
        <path d="M90 42c23 0 40 17 40 40 0 19-4 35-10 51" strokeDasharray="88 12 38 10" />
        <path d="M90 54c-16 0-28 12-28 28 0 18-3 33-8 46" strokeDasharray="65 10 34 10" />
        <path d="M90 54c16 0 28 12 28 28 0 18-3 34-9 48" strokeDasharray="72 10 30 10" />
        <path d="M90 66c-9 0-17 7-17 16 0 17-2 31-7 45" />
        <path d="M90 66c9 0 17 7 17 16 0 17-3 32-8 46" />
        <path d="M90 78c-3.5 0-6 2.7-6 6 0 15-2 29-6 42" />
        <path d="M90 78c3.5 0 6 2.7 6 6 0 15-2 29-5 42" />
        <path d="M90 90c0 13-1 26-3 38" />
      </g>
    </svg>
  );
}

export function MiniSparkline({
  points,
  color,
  height = 36,
}: {
  points: number[];
  color: string;
  height?: number;
}) {
  const uid = useId();
  const width = 200;
  // Scale to the observed range. Forcing a zero baseline flattened real
  // latency differences (800ms vs 900ms) into a straight line.
  const max = points.length ? Math.max(...points) : 1;
  const min = points.length ? Math.min(...points) : 0;
  const span = Math.max(max - min, 1);
  const coords = points.map((p, i) => {
    const x = (i / Math.max(points.length - 1, 1)) * width;
    const y = height - 4 - ((p - min) / span) * (height - 10);
    return [x, y] as const;
  });
  const line = coords
    .map(([x, y], idx) => {
      if (idx === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = coords[idx - 1];
      const cx = ((px + x) / 2).toFixed(1);
      return `C ${cx} ${py.toFixed(1)}, ${cx} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mm-sparkline" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${uid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ActivityModelBadge({ kind }: { kind: "claude" | "llama" | "gpt" | "gemini" }) {
  if (kind === "claude") {
    return (
      <span className="mm-activity-badge claude" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
        </svg>
      </span>
    );
  }
  if (kind === "llama") {
    return (
      <span className="mm-activity-badge llama" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M7.5 8.5c-2.2 0-4 1.6-4 3.5s1.8 3.5 4 3.5c2.7 0 4.5-3.5 4.5-3.5s1.8-3.5 4.5-3.5c2.2 0 4 1.6 4 3.5s-1.8 3.5-4 3.5c-2.7 0-4.5-3.5-4.5-3.5s-1.8-3.5-4.5-3.5Z" />
        </svg>
      </span>
    );
  }
  if (kind === "gpt") {
    return (
      <span className="mm-activity-badge gpt" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65">
          <circle cx="12" cy="12" r="8" strokeDasharray="16 6" />
          <path d="M12 4v5.5M18.9 8l-4.8 2.8M18.9 16l-4.8-2.8M12 20v-5.5M5.1 16l4.8-2.8M5.1 8l4.8 2.8" />
        </svg>
      </span>
    );
  }
  return (
    <span className="mm-activity-badge gemini" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z" />
      </svg>
    </span>
  );
}

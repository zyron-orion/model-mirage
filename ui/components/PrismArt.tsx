import { useId, type ReactNode } from "react";
import "./prism.css";

const cyan = "#67faff", violet = "#ae78ff";
const steps = (count: number) => Array.from({ length: count }, (_, i) => i);

function Studio({ children, accent = cyan, compact = false }: {
  children: ReactNode; accent?: string; compact?: boolean;
}) {
  const id = useId();
  return <svg aria-hidden="true" className={compact ? "mm-dna-svg prism" : "pg-scene-svg prism"}
    viewBox={compact ? "-100 -100 200 200" : "-280 -115 560 230"} fill="none"
    strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={id} x2="1" y2=".45">
        <stop stopColor="#6847fa"/><stop offset=".29" stopColor="#cd9aff"/>
        <stop offset=".55" stopColor="#526aff"/><stop offset=".83" stopColor={accent}/>
        <stop offset="1" stopColor="#edffff"/>
      </linearGradient>
      <radialGradient id={id+"a"}>
        <stop stopColor={accent} stopOpacity=".38"/><stop offset=".48" stopColor="#4751fa" stopOpacity=".23"/>
        <stop offset="1" stopColor="#7837fe" stopOpacity="0"/>
      </radialGradient>
      <pattern id={id+"dots"} width="10" height="10" patternUnits="userSpaceOnUse">
        <circle r=".85" cx="5" cy="5" fill="#adbcff" opacity=".36"/>
      </pattern>
    </defs>
    <ellipse rx={compact ? 100 : 278} ry="114" fill={`url(#${id}a)`}/>
    {!compact && <g>
      <path d="M-253 0 0 -110 253 0 0 110Z" fill={`url(#${id}dots)`}/>
      {[-1,1].map(side => <g key={side} transform={`scale(${side} 1)`} stroke={side===1 ? accent : violet}>
        {steps(6).map(i => <g key={i} transform={`translate(0 ${i*21-54})`}>
          <path d={`M62 0h55l24 ${i*6-15}h${85-Math.abs(i-2)*18}`} opacity=".28"/>
          <circle cx={141+i*11} cy={i*6-15} r={i%2+1} fill="white" className="prism-light"/>
        </g>)}
      </g>)}
    </g>}
    <g stroke={`url(#${id})`}>{children}</g>
  </svg>;
}

export function ModelHelix() {
  const x = (i:number) => 39*Math.sin(i*Math.PI/12);
  return <Studio compact>
    <circle r="87" strokeWidth="3" strokeDasharray="1 8" className="prism-spin"/>
    <circle r="78" strokeDasharray="69 54"/>
    <g transform="rotate(34)">
      {steps(33).map(i => <g key={i} transform={`translate(0 ${i*5-80})`}>
        <path d={`M${-x(i+2)} 0H${x(i+2)}`} stroke="#aceeff" opacity=".53" strokeWidth="2"/>
        {[1,-1].map(s => <circle key={s} cx={s*x(i+2)} r={4.5+s*1.6*Math.cos((i+2)*Math.PI/12)}
          fill={s===1 ? cyan : violet} stroke="white" strokeWidth=".65"/>)}
      </g>)}
    </g>
  </Studio>;
}

export function ProviderOrbitVisual() {
  return <Studio>
    {[-1,1].map(s => <g key={s} transform={`scale(${s} 1)`}>
      {[-62,0,62].map(y => <g key={y}>
        <path d={`M65 0H96L148 ${y}H182`} stroke={s===1?cyan:violet} strokeDasharray="8 6" className="prism-flow"/>
        <circle cx="182" cy={y} r="13" fill="#141939" strokeWidth="2"/>
        <circle cx="182" cy={y} r="5" fill={s===1?cyan:violet} className="prism-light"/>
      </g>)}
    </g>)}
    <g className="prism-lift">
      {[36,0,-36].map(y => <g key={y} transform={`translate(0 ${y})`}>
        <path d="M-82 0v17l82 38 82-38V0" fill="#131444" strokeWidth="2"/>
        <path d="M-82 0v17L0 55V38Z" fill="#7939fc" opacity=".55"/>
        <path d="M-82 0 0-38 82 0 0 38Z" fill="#212260" strokeWidth="2"/>
        <path d="M-66 0 0-30 66 0 0 30Z" fill="#6d75ff" fillOpacity=".33"/>
        <path d="M15 39l51-24" stroke={cyan} strokeWidth="4" className="prism-light"/>
        {[0,1,2].map(i => <circle key={i} cx={-68+i*9} cy={15+i*4} r="2" fill="white"/>)}
      </g>)}
      <path d="M-32-36 0-51 32-36 0-21Z" fill={cyan} className="prism-light"/>
    </g>
  </Studio>;
}

export function RadarScanVisual() {
  return <Studio accent="#55ffcf">
    <g transform="scale(1.55 .91)">
      <circle r="106" fill="#0b1230" strokeWidth="3"/>
      <circle r="99" strokeDasharray="1 4" strokeWidth="5"/>
      {[22,44,66,88].map(r => <circle key={r} r={r} fill="#4662fd" fillOpacity=".09"/>)}
      {steps(12).map(i => <path key={i} transform={`rotate(${i*30})`} d="M0 0H92" stroke="#879eff" opacity=".4"/>)}
      <g className="prism-spin prism-fast">
        {steps(15).map(i => <path key={i} transform={`rotate(${-95+i*5})`} d="M0 0H88L87.66 7.68Z" stroke="none" fill="#46ffdf" opacity={i*.036}/>)}
        <path d="M0 0 82-30" stroke="#caffff" strokeWidth="2" className="prism-light"/>
      </g>
      {[[0,0],[41,35],[-23,61],[-52,-32],[29,-49]].map(([x,y]) =>
        <g key={x} transform={`translate(${x} ${y}) scale(.6 1)`}>
          <circle r="10" stroke={x<0? violet:cyan}/><circle r="4" fill="white" className="prism-light"/>
        </g>)}
    </g>
  </Studio>;
}

export function ShieldFingerprintVisual() {
  return <Studio accent="#59ffba">
    {[-1,1].map(s => <g key={s} transform={`scale(${s} 1)`}>
      {steps(5).map(i => <path key={i} transform={`translate(${-i*12} ${i*23})`}
        d="M69-46 212-77 189-55 69-30Z" fill={s===1?"#21ffd5":violet} fillOpacity={.36-i*.05}/>)}
    </g>)}
    <g className="prism-lift">
      <path d="M0-98 88-64Q89 55 0 101Q-89 55-88-64Z" fill="#372774" strokeWidth="4"/>
      <path d="M0-86 77-56Q76 44 0 87Q-76 44-77-56Z" fill="#0c1c38" strokeWidth="2"/>
      <path d="M0-86 77-56Q76 44 0 87Z" fill="#38ffce" opacity=".14"/>
      <g transform="translate(0 -12)" strokeWidth="3.5">
        {[10,19,28,37,46].map((r,i) => <path key={r} d={`M${-r-5} ${25-i*6}Q${-r} 12 ${-r} 0A${r} ${r} 0 0 1 ${r} 0q0 24 -9 ${48-i*9}`}/>)}
        <path d="M0 0Q0 27-8 41" stroke={cyan}/>
      </g>
      <circle cx="59" cy="46" r="26" fill="#053739" stroke="#4cffbd" strokeWidth="2"/>
      <path d="M47 46l9 8 15-18" stroke="#89ffdb" strokeWidth="5" className="prism-light"/>
    </g>
  </Studio>;
}

export function UpdateOrbitVisual() {
  return <Studio>
    {[84,130,177].map(r => <ellipse key={r} cy="72" rx={r} ry={r*.2} strokeWidth="1.6" strokeDasharray="30 6" className="prism-flow"/>)}
    <path d="M-65-30V76Q0 101 65 76V-30" fill="#646aff" opacity=".2"/>
    <g className="prism-lift" strokeWidth="2">
      <path d="M-71-14 0-49 71-14 0 21Z" fill="#ab87ff"/>
      <path d="M-71-14V27L0 63V21Z" fill="#6035cb"/>
      <path d="M0 21V63L71 27V-14Z" fill="#174391"/>
      <path d="M-71-37V-25L0 10 71-25V-37" fill="#181b50"/>
      <path d="M-71-37 0-73 71-37 0-2Z" fill="#424cca"/>
      <path d="M-71-22 0 13 71-22" stroke={cyan} strokeWidth="4" className="prism-light"/>
      <path d="M-13-43 10-31M-10-29 16-28 14-42" stroke="white" strokeWidth="6"/>
    </g>
    {[-1,1].map(s => <g key={s} transform={`translate(${s*125} -16)`} strokeWidth="4">
      <path d="M-15-16 0-5 15-16M-15 0 0 11 15 0M-15 16 0 27 15 16"/>
    </g>)}
  </Studio>;
}

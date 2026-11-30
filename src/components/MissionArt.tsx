// ─── Mission art ──────────────────────────────────────────────────────────────
// One small animated scene per mission, drawn in translucent white so it sits
// on any mission colour (the detail hero, the "Up next" card). Each loops
// slowly and quietly — a picture of the question, not a distraction from it —
// and holds still for anyone who has asked for reduced motion.
//
// Identity: a mirror whose reflection isn't quite the same as the person.
// Purpose: a compass needle that swings, then settles on a path.
// Connection: people round a fire, joined by the stars above them.
// Meaning: a road to the horizon as the sun comes up.

const W = "#FFFFFF";

function Identity() {
  return (
    <g>
      {/* floor line */}
      <path d="M20 150 H300" stroke={W} strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
      {/* the person */}
      <g className="ma-breathe">
        <circle cx="104" cy="64" r="15" fill={W} fillOpacity="0.9" />
        <path d="M78 150 C78 110 86 86 104 86 C122 86 130 110 130 150 Z" fill={W} fillOpacity="0.9" />
      </g>
      {/* the mask, lifting away from the face */}
      <g className="ma-mask">
        <path
          d="M90 58 C89 70 95 78 104 79 C113 78 119 70 118 58 C112 53 96 53 90 58 Z"
          fill={W}
          stroke={W}
          strokeOpacity="0.6"
        />
        <path d="M96 64 q3 1.5 6 0 M106 64 q3 1.5 6 0" stroke="#000" strokeOpacity="0.35" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </g>
      {/* the mirror */}
      <rect x="170" y="22" width="96" height="128" rx="48" fill={W} fillOpacity="0.1" stroke={W} strokeOpacity="0.7" strokeWidth="3" />
      <path d="M186 50 L204 32 M190 70 L224 36" stroke={W} strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
      {/* the reflection: the same shape, standing a little differently */}
      <g className="ma-reflect">
        <circle cx="218" cy="68" r="13" fill={W} fillOpacity="0.55" />
        <path d="M196 146 C196 112 202 90 218 90 C234 90 240 112 240 146 Z" fill={W} fillOpacity="0.55" />
        <path d="M234 104 L252 86" stroke={W} strokeOpacity="0.55" strokeWidth="7" strokeLinecap="round" />
      </g>
      {[[252, 34], [184, 120], [276, 96]].map(([x, y], i) => (
        <path
          key={i}
          className="ma-twinkle"
          style={{ animationDelay: `${i * 0.9}s` }}
          d={`M${x} ${y - 6} V${y + 6} M${x - 6} ${y} H${x + 6}`}
          stroke={W}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}

function Purpose() {
  return (
    <g>
      {/* hills and the path */}
      <path d="M0 150 C60 118 110 128 160 112 C210 96 250 104 320 84 V160 H0 Z" fill={W} fillOpacity="0.1" />
      <path
        className="ma-path"
        d="M30 156 C90 150 110 132 150 128 C200 122 220 104 262 92"
        stroke={W}
        strokeOpacity="0.8"
        strokeWidth="3"
        strokeDasharray="6 8"
        fill="none"
        strokeLinecap="round"
      />
      {/* the flag at the end of it */}
      <path d="M262 92 V58" stroke={W} strokeWidth="3" strokeLinecap="round" />
      <path className="ma-flag" d="M262 58 L288 66 L262 74 Z" fill={W} fillOpacity="0.9" />
      {/* the compass */}
      <g transform="translate(96 72)">
        <circle r="44" fill={W} fillOpacity="0.12" stroke={W} strokeOpacity="0.8" strokeWidth="3" />
        <circle r="36" fill="none" stroke={W} strokeOpacity="0.3" strokeWidth="1.5" />
        {[0, 90, 180, 270].map((a) => (
          <path key={a} d="M0 -36 V-28" stroke={W} strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${a})`} />
        ))}
        <g className="ma-needle">
          <path d="M0 -30 L6 0 L0 6 L-6 0 Z" fill={W} />
          <path d="M0 30 L6 0 L0 -6 L-6 0 Z" fill={W} fillOpacity="0.4" />
        </g>
        <circle r="3.5" fill={W} />
      </g>
    </g>
  );
}

function Connection() {
  const stars: [number, number][] = [
    [70, 30], [118, 18], [168, 34], [214, 20], [262, 38],
  ];
  return (
    <g>
      {/* the constellation: separate points, joined */}
      <path
        className="ma-join"
        d={`M${stars.map((s) => s.join(" ")).join(" L")}`}
        stroke={W}
        strokeOpacity="0.45"
        strokeWidth="1.5"
        fill="none"
      />
      {stars.map(([x, y], i) => (
        <circle key={i} className="ma-twinkle" style={{ animationDelay: `${i * 0.6}s` }} cx={x} cy={y} r="3.2" fill={W} />
      ))}
      {/* ground */}
      <path d="M10 150 H310" stroke={W} strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
      {/* the fire */}
      <g transform="translate(160 146)">
        <path d="M-18 4 L18 -4 M-18 -4 L18 4" stroke={W} strokeOpacity="0.7" strokeWidth="5" strokeLinecap="round" />
        <g className="ma-flame">
          <path d="M0 -40 C14 -24 12 -10 0 -4 C-12 -10 -14 -24 0 -40 Z" fill={W} fillOpacity="0.9" />
          <path d="M0 -24 C6 -16 5 -10 0 -7 C-5 -10 -6 -16 0 -24 Z" fill={W} fillOpacity="0.5" />
        </g>
        <circle r="60" cy="-14" fill={W} fillOpacity="0.07" className="ma-glow" />
      </g>
      {/* three people, sitting close */}
      {[
        [78, 0],
        [242, 0.7],
        [116, 1.4],
      ].map(([x, d], i) => (
        <g key={i} className="ma-nod" style={{ animationDelay: `${d}s`, transformOrigin: `${x}px 150px` }}>
          <circle cx={x} cy={i === 2 ? 98 : 94} r="12" fill={W} fillOpacity={i === 2 ? 0.6 : 0.9} />
          <path
            d={`M${x - 20} 150 C${x - 20} ${i === 2 ? 122 : 118} ${x - 12} ${i === 2 ? 110 : 106} ${x} ${i === 2 ? 110 : 106} C${x + 12} ${i === 2 ? 110 : 106} ${x + 20} ${i === 2 ? 122 : 118} ${x + 20} 150 Z`}
            fill={W}
            fillOpacity={i === 2 ? 0.6 : 0.9}
          />
        </g>
      ))}
    </g>
  );
}

function Meaning() {
  return (
    <g>
      {/* the sun, rising behind the horizon */}
      <g className="ma-sun">
        <circle cx="200" cy="96" r="30" fill={W} fillOpacity="0.85" />
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d="M200 52 V42"
            stroke={W}
            strokeOpacity="0.6"
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(${i * 22.5 - 78} 200 96)`}
          />
        ))}
      </g>
      {/* horizon hides the lower half of the sun */}
      <rect x="0" y="96" width="320" height="64" fill="var(--ma-bg, #1B3A5C)" />
      <path d="M0 96 H320" stroke={W} strokeOpacity="0.5" strokeWidth="2" />
      {/* the road, narrowing to the horizon */}
      <path d="M110 160 L194 96 H206 L290 160 Z" fill={W} fillOpacity="0.16" />
      <path className="ma-dash" d="M200 158 V98" stroke={W} strokeWidth="3" strokeDasharray="10 10" />
      {/* birds */}
      {[[70, 46, 0], [96, 32, 0.4], [270, 50, 0.8]].map(([x, y, d], i) => (
        <path
          key={i}
          className="ma-bird"
          style={{ animationDelay: `${d}s` }}
          d={`M${x - 8} ${y} q4 -5 8 0 q4 -5 8 0`}
          stroke={W}
          strokeOpacity="0.8"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}

const ART: Record<number, () => JSX.Element> = {
  1: Identity,
  2: Purpose,
  3: Connection,
  4: Meaning,
};

const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .ma-breathe { transform-box: fill-box; transform-origin: center bottom; animation: ma-breathe 4s ease-in-out infinite; }
  @keyframes ma-breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.015); } }
  .ma-mask { animation: ma-mask 7s ease-in-out infinite; }
  @keyframes ma-mask { 0%,30% { transform: translate(0,0) rotate(0); opacity: 1; } 55%,80% { transform: translate(-34px,-18px) rotate(-14deg); opacity: 0.85; } 100% { transform: translate(0,0) rotate(0); opacity: 1; } }
  .ma-reflect { transform-box: fill-box; transform-origin: center bottom; animation: ma-reflect 7s ease-in-out infinite; }
  @keyframes ma-reflect { 0%,30% { opacity: 0.5; } 55%,80% { opacity: 1; } 100% { opacity: 0.5; } }
  .ma-twinkle { transform-box: fill-box; transform-origin: center; animation: ma-twinkle 2.8s ease-in-out infinite; }
  @keyframes ma-twinkle { 0%,100% { opacity: 0.25; transform: scale(0.7); } 50% { opacity: 1; transform: scale(1.15); } }
  .ma-needle { animation: ma-needle 6s cubic-bezier(.4,1.6,.5,1) infinite; }
  @keyframes ma-needle { 0% { transform: rotate(-120deg); } 18% { transform: rotate(80deg); } 30% { transform: rotate(30deg); } 40%,90% { transform: rotate(62deg); } 100% { transform: rotate(-120deg); } }
  .ma-path { animation: ma-path 2.4s linear infinite; }
  @keyframes ma-path { to { stroke-dashoffset: -28; } }
  .ma-flag { transform-box: fill-box; transform-origin: left center; animation: ma-flag 1.6s ease-in-out infinite; }
  @keyframes ma-flag { 0%,100% { transform: scaleX(1); } 50% { transform: scaleX(0.8) skewY(4deg); } }
  .ma-join { stroke-dasharray: 260; animation: ma-join 6s ease-in-out infinite; }
  @keyframes ma-join { 0% { stroke-dashoffset: 260; } 50%,85% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -260; } }
  .ma-flame { transform-box: fill-box; transform-origin: center bottom; animation: ma-flame 1s ease-in-out infinite; }
  @keyframes ma-flame { 0%,100% { transform: scale(1,1) rotate(0); } 33% { transform: scale(1.06,1.12) rotate(-3deg); } 66% { transform: scale(0.95,0.92) rotate(3deg); } }
  .ma-glow { transform-box: fill-box; transform-origin: center; animation: ma-glow 2s ease-in-out infinite; }
  @keyframes ma-glow { 0%,100% { opacity: 0.6; transform: scale(1); } 50% { opacity: 1; transform: scale(1.08); } }
  .ma-nod { animation: ma-nod 5s ease-in-out infinite; }
  @keyframes ma-nod { 0%,100% { transform: rotate(0); } 50% { transform: rotate(-2.5deg); } }
  .ma-sun { animation: ma-sun 9s ease-out infinite; }
  @keyframes ma-sun { 0% { transform: translateY(34px); opacity: 0.4; } 60%,100% { transform: translateY(0); opacity: 1; } }
  .ma-dash { animation: ma-dash 1.6s linear infinite; }
  @keyframes ma-dash { to { stroke-dashoffset: -20; } }
  .ma-bird { animation: ma-bird 3.4s ease-in-out infinite; }
  @keyframes ma-bird { 0%,100% { transform: translate(0,0); } 50% { transform: translate(10px,-6px); } }
}
`;

/**
 * The mission's picture. `bg` should be the colour it sits on — Meaning's
 * horizon is drawn in it so the sun can rise from behind the ground.
 */
export default function MissionArt({
  mission,
  bg,
  className = "",
}: {
  mission: number;
  bg: string;
  className?: string;
}) {
  const Art = ART[mission];
  if (!Art) return null;
  return (
    <svg
      viewBox="0 0 320 160"
      className={`block w-full h-auto ${className}`}
      style={{ ["--ma-bg" as string]: bg }}
      aria-hidden="true"
    >
      <style>{CSS}</style>
      <Art />
    </svg>
  );
}

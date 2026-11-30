"use client";

import type { ReactNode } from "react";
import FilmPlayer, { type FilmScene } from "./FilmPlayer";
import { Figure, RIG_CSS, type Look } from "./rig";

/**
 * "Enough", told as an animated film instead of prose.
 *
 * It opens on a checklist ticking itself off and a results-day phone, then
 * lets the colour drain out of the celebration: the feeling is relief, then
 * flat. The checklist comes back as a blank line with a cursor. The second
 * half is warm and slow — a grandmother's garden, two cups of tea, a pause
 * before the answer — and ends with Grace writing the sentence down in the
 * morning light, still working out what it means.
 */

/* ---------------------------------------------------------------- cast -- */

const GRACE: Look = {
  skin: "#F0CBA8", skinShade: "#D8AE88", hair: "#B45309", hairShade: "#92400E", hairStyle: "long",
  top: "#6366F1", topShade: "#4F46E5", topStyle: "hoodie",
  bottom: "#1F2937", bottomStyle: "pants", shoes: "#F4F1EA",
};
const GRAN: Look = {
  skin: "#EAC6A6", skinShade: "#CFA987", hair: "#D1D5DB", hairShade: "#9CA3AF", hairStyle: "bun",
  top: "#4D7C5A", topShade: "#3B6146", topStyle: "cardigan",
  bottom: "#6B5B4B", bottomStyle: "skirt", shoes: "#3B2F28", glasses: true, shawl: "#C8982A",
};

/* ------------------------------------------------------------ helpers -- */

function Pop({ at, children }: { at: number; children: ReactNode }) {
  return (
    <g className="en-pop" style={{ animationDelay: `${at}s` }}>
      {children}
    </g>
  );
}

function Beat({ at, until, children }: { at: number; until: number; children: ReactNode }) {
  return (
    <g style={{ animation: `en-beat-${Math.round(at * 10)}-${Math.round(until * 10)} 10s linear both` }}>
      {children}
    </g>
  );
}

function Vignette({ id, strength = 0.22 }: { id: string; strength?: number }) {
  return (
    <>
      <defs>
        <radialGradient id={id} cx="50%" cy="45%" r="75%">
          <stop offset="60%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity={strength} />
        </radialGradient>
      </defs>
      <rect width="480" height="300" fill={`url(#${id})`} pointerEvents="none" />
    </>
  );
}

function Bubble({ x, y, w, text, tail = "left", italic }: { x: number; y: number; w: number; text: string; tail?: "left" | "right"; italic?: boolean }) {
  const tx = tail === "left" ? x + 22 : x + w - 22;
  return (
    <g>
      <rect x={x} y={y} width={w} height="34" rx="17" fill="#FFFFFF" stroke="#E2DDD5" />
      <path
        d={tail === "left" ? `M${tx - 6} ${y + 32} L${tx - 12} ${y + 46} L${tx + 6} ${y + 32} Z` : `M${tx - 6} ${y + 32} L${tx + 12} ${y + 46} L${tx + 6} ${y + 32} Z`}
        fill="#FFFFFF"
      />
      <text x={x + w / 2} y={y + 22} fontSize="14" fontWeight={italic ? 400 : 600} fontStyle={italic ? "italic" : undefined} fill="#1E1A24" textAnchor="middle">
        {text}
      </text>
    </g>
  );
}

function Tick({ x, y, at }: { x: number; y: number; at: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-9" y="-9" width="18" height="18" rx="4" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
      <path className="en-tick" style={{ animationDelay: `${at}s` }} d="M-5 0 l3.5 3.5 l6.5 -8" stroke="#16A34A" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Phone({ glow }: { glow?: boolean }) {
  return (
    <g>
      <rect x="-6" y="-5" width="12" height="19" rx="2.4" fill="#111827" />
      <rect x="-4.6" y="-3.4" width="9.2" height="15" rx="1.2" fill={glow ? "#A7F3D0" : "#E0E7FF"} />
    </g>
  );
}

function Plant({ x, y, c = "#4D7C4F", f = "#F472B6" }: { x: number; y: number; c?: string; f?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="en-sway">
      <path d="M0 0 C-2 -14 -10 -22 -14 -30 M0 0 C1 -16 4 -26 2 -38 M0 0 C4 -10 12 -16 16 -24" stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="-14" cy="-31" r="5" fill={f} />
      <circle cx="2" cy="-40" r="5.5" fill={f} />
      <circle cx="16" cy="-25" r="4.5" fill={f} />
      </g>
    </g>
  );
}

function Cup({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path className="en-steam" d="M-4 -14 c-4 -6 4 -10 0 -16 M4 -14 c-4 -6 4 -10 0 -16" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M-10 -10 H10 L8 4 H-8 Z" fill="#F5EBD6" />
      <path d="M10 -6 c6 0 6 8 0 8" stroke="#F5EBD6" strokeWidth="2.4" fill="none" />
      <ellipse cx="0" cy="5" rx="14" ry="3" fill="#E8DCC2" />
    </g>
  );
}

/* -------------------------------------------------------------- scenes -- */

function SceneChecklist() {
  const items = ["Good ATAR", "The right subjects", "Uni offer", "Busy social life", "Make everyone proud"];
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#EEF2FF" />
      <rect y="250" width="480" height="50" fill="#C7D2FE" />
      <g className="en-cam">
        {/* the checklist, tall as she is */}
        <g transform="translate(230 30)">
          <rect width="200" height="220" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <text x="100" y="30" textAnchor="middle" fontSize="13" fontWeight="700" fill="#312E81" letterSpacing="1.5">YEAR 12</text>
          {items.map((t, i) => (
            <g key={t}>
              <Tick x={28} y={60 + i * 34} at={0.8 + i * 1.2} />
              <text x="46" y={65 + i * 34} fontSize="13" fill="#1E293B">{t}</text>
            </g>
          ))}
        </g>
        <g transform="translate(130 262)">
          <Figure look={GRACE} expression="neutral" headCls="en-nod-tick" rightArm={{ a: 40, b: -30 }} leftArm={{ a: 6, b: 4 }} />
        </g>
      </g>
      <Vignette id="en1-vig" strength={0.15} />
    </svg>
  );
}

function SceneResults() {
  const confetti = Array.from({ length: 26 }, (_, i) => ({
    x: (i * 41) % 480,
    d: (i % 7) * 0.35,
    c: ["#F472B6", "#FACC15", "#34D399", "#60A5FA", "#A78BFA"][i % 5],
  }));
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#FEF3C7" />
      <rect y="250" width="480" height="50" fill="#FDE68A" />
      {/* confetti that stops falling */}
      <g className="en-party">
        {confetti.map((p, i) => (
          <rect key={i} className="en-confetti" style={{ animationDelay: `${p.d}s` }} x={p.x} y="-12" width="7" height="11" rx="1.5" fill={p.c} />
        ))}
      </g>
      <Beat at={0.6} until={4.2}>
        <Bubble x={36} y={50} w={120} text="So proud!!" tail="right" />
      </Beat>
      <Beat at={1.4} until={4.6}>
        <Bubble x={318} y={70} w={130} text="Congrats 🎉" />
      </Beat>
      <Beat at={2.2} until={4.8}>
        <Bubble x={300} y={140} w={150} text="You got in!" />
      </Beat>
      {/* Grace: the smile, then the flat */}
      <g transform="translate(240 266)">
        <g className="en-face-out">
          <Figure look={GRACE} expression="smile" rightArm={{ a: 24, b: -112 }} leftArm={{ a: 8, b: 4 }} rightHand={<Phone glow />} />
        </g>
        <g className="en-face-in">
          <Figure look={GRACE} expression="flat" rightArm={{ a: 14, b: -70 }} leftArm={{ a: 6, b: 4 }} rightHand={<Phone />} />
        </g>
      </g>
      {/* the colour draining out of the room */}
      <rect className="en-drain" width="480" height="300" fill="#94A3B8" style={{ mixBlendMode: "saturation" }} pointerEvents="none" />
      <rect className="en-drain-dim" width="480" height="300" fill="#64748B" pointerEvents="none" />
      <Vignette id="en2-vig" strength={0.2} />
    </svg>
  );
}

function SceneFlat() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#CBD5E1" />
      <rect y="236" width="480" height="64" fill="#94A3B8" />
      {/* the list on the wall, now with nothing on it */}
      <g transform="translate(276 36)">
        <rect width="170" height="140" rx="6" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2" />
        {[0, 1, 2].map((i) => (
          <g key={i} opacity="0.35">
            <path d={`M20 ${28 + i * 22} l3 3 l6 -7`} stroke="#16A34A" strokeWidth="2" fill="none" />
            <path d={`M36 ${30 + i * 22} H140`} stroke="#94A3B8" strokeWidth="2" />
          </g>
        ))}
        <text x="20" y="112" fontSize="14" fontWeight="700" fill="#334155">Next:</text>
        <path d="M64 114 H150" stroke="#334155" strokeWidth="1.5" strokeDasharray="3 4" />
        <rect className="en-cursor" x="66" y="99" width="2" height="16" fill="#334155" />
      </g>
      {/* a wall clock, the afternoon going nowhere */}
      <g transform="translate(90 70)">
        <circle r="26" fill="#F8FAFC" stroke="#64748B" strokeWidth="3" />
        <g className="en-hour"><path d="M0 0 V-12" stroke="#334155" strokeWidth="3" strokeLinecap="round" /></g>
        <g className="en-minute"><path d="M0 0 V-20" stroke="#334155" strokeWidth="2" strokeLinecap="round" /></g>
      </g>
      {/* the bed */}
      <rect x="40" y="196" width="230" height="44" rx="6" fill="#E2E8F0" />
      <rect x="40" y="226" width="230" height="22" fill="#64748B" />
      <rect x="48" y="180" width="56" height="22" rx="8" fill="#F8FAFC" />
      {/* Grace, sitting on the edge of it */}
      <g transform="translate(190 272)">
        <Figure look={GRACE} expression="flat" seated headCls="en-sigh" leftArm={{ a: 10, b: -40 }} rightArm={{ a: 10, b: -40 }} />
      </g>
      <Vignette id="en3-vig" strength={0.3} />
    </svg>
  );
}

function SceneArrive() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#DBEAFE" />
      <circle cx="420" cy="50" r="22" fill="#FDE68A" />
      {/* the cottage */}
      <rect x="20" y="96" width="170" height="140" fill="#FAF3E3" />
      <path d="M8 100 L105 36 L202 100 Z" fill="#9A3412" />
      <rect x="40" y="130" width="44" height="40" fill="#BFDBFE" stroke="#FFFFFF" strokeWidth="3" />
      <rect x="120" y="160" width="40" height="76" fill="#4D7C5A" />
      <circle cx="152" cy="200" r="2.5" fill="#C8982A" />
      {/* the garden */}
      <rect y="236" width="480" height="64" fill="#86A86B" />
      <rect x="196" y="244" width="284" height="10" fill="#C2A878" />
      {[220, 252, 286, 410, 444].map((x, i) => (
        <Plant key={x} x={x} y={238} f={["#F472B6", "#FACC15", "#A78BFA", "#FB923C", "#F472B6"][i]} />
      ))}
      {/* Gran, watering, then waving */}
      <g transform="translate(320 262)">
        <Figure
          look={GRAN}
          expression="smile"
          leftArm={{ a: 30, b: -10, cls: "en-wave", clsLower: "en-wave-lower" }}
          rightArm={{ a: 20, b: -40 }}
          rightHand={
            <g>
              <path d="M-12 -2 h18 v14 h-18 Z" fill="#64748B" />
              <path d="M6 2 l14 -8" stroke="#64748B" strokeWidth="3" />
            </g>
          }
        />
      </g>
      <path className="en-water" d="M342 236 q6 6 4 14" stroke="#93C5FD" strokeWidth="2" strokeDasharray="3 4" fill="none" />
      {/* Grace, walking in with her bag */}
      <g className="en-arrive">
        <g transform="translate(0 262)">
          <Figure
            look={GRACE}
            expression="soft"
            leftLeg={{ a: 0, cls: "en-step-a" }}
            rightLeg={{ a: 0, cls: "en-step-b" }}
            leftArm={{ a: 10, b: 4 }}
            rightArm={{ a: 6, b: 2 }}
            rightHand={<rect x="-12" y="-2" width="24" height="20" rx="4" fill="#7C2D12" />}
          />
        </g>
      </g>
      <Beat at={4.2} until={8.4}>
        <Bubble x={270} y={70} w={96} text="Grace!" tail="right" />
      </Beat>
      <Vignette id="en4-vig" strength={0.14} />
    </svg>
  );
}

function SceneSecret() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <g className="en-cam">
        <rect width="480" height="300" fill="#FBEFD9" />
        {/* kitchen: shelf, window with the garden in it */}
        <rect x="180" y="40" width="120" height="90" fill="#BFE3B4" stroke="#FFFFFF" strokeWidth="6" />
        <path d="M240 40 V130 M180 85 H300" stroke="#FFFFFF" strokeWidth="4" />
        <Plant x={200} y={128} />
        <Plant x={278} y={128} f="#FACC15" />
        <rect x="30" y="70" width="110" height="6" fill="#B08968" />
        {[44, 66, 92, 116].map((x, i) => (
          <rect key={x} x={x} y={50 + (i % 2) * 6} width="16" height={20 - (i % 2) * 6} rx="3" fill={["#F87171", "#60A5FA", "#FBBF24", "#34D399"][i]} />
        ))}
        {/* the two of them across the table */}
        <g transform="translate(150 286)">
          <Figure look={GRACE} expression="speak" upper headCls="en-ask" leftArm={{ a: 10, b: -70 }} rightArm={{ a: 10, b: -70 }} />
        </g>
        <g transform="translate(330 286)">
          <Figure look={GRAN} expression="soft" upper headCls="en-think" leftArm={{ a: 10, b: -70 }} rightArm={{ a: 10, b: -70 }} />
        </g>
        <rect x="40" y="214" width="400" height="86" fill="#B08968" />
        <rect x="40" y="208" width="400" height="10" rx="3" fill="#C49A78" />
        <Cup x={196} y={206} />
        <Cup x={286} y={206} />
        <Beat at={0.6} until={3.2}>
          <Bubble x={40} y={36} w={170} text="What's the secret?" />
        </Beat>
        <Beat at={3.4} until={5.2}>
          <Bubble x={300} y={36} w={70} text="…" tail="right" />
        </Beat>
      </g>
      {/* the answer, given room to land */}
      <Beat at={5.4} until={9.8}>
        <g>
          <rect x="40" y="18" width="400" height="66" rx="16" fill="#FFFFFF" opacity="0.95" />
          <text x="240" y="44" textAnchor="middle" fontSize="13" fontStyle="italic" fill="#1E1A24">“I stopped trying to build a life worth showing people.</text>
          <text x="240" y="66" textAnchor="middle" fontSize="13" fontStyle="italic" fill="#1E1A24">I started building one worth waking up inside.”</text>
        </g>
      </Beat>
      <Vignette id="en5-vig" strength={0.2} />
    </svg>
  );
}

function SceneNotebook() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <defs>
        <linearGradient id="en6-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FBCFE8" />
          <stop offset="1" stopColor="#FDE68A" />
        </linearGradient>
        <clipPath id="en6-write">
          <rect className="en-writing" x="0" y="-20" width="200" height="70" />
        </clipPath>
      </defs>
      <rect width="480" height="300" fill="#FDF2E9" />
      {/* the window, sun coming up */}
      <g transform="translate(150 24)">
        <rect width="180" height="130" fill="url(#en6-sky)" />
        <g className="en-sunrise">
          <circle cx="90" cy="110" r="26" fill="#FDBA74" />
        </g>
        <rect y="104" width="180" height="26" fill="#86A86B" />
        <rect width="180" height="130" fill="none" stroke="#FFFFFF" strokeWidth="8" />
        <path d="M90 0 V130" stroke="#FFFFFF" strokeWidth="5" />
      </g>
      {/* sunlight across the room */}
      <path className="en-light" d="M150 154 L330 154 L420 300 L60 300 Z" fill="#FDE68A" opacity="0.25" />
      {/* Grace, writing */}
      <g transform="translate(160 290)">
        <Figure
          look={GRACE}
          expression="soft"
          upper
          leftArm={{ a: 10, b: -70 }}
          rightArm={{ a: 14, b: -76, clsLower: "en-pen" }}
        />
      </g>
      <rect x="0" y="226" width="480" height="74" fill="#C49A78" />
      <rect x="0" y="220" width="480" height="10" fill="#D4AA88" />
      {/* the notebook, close up on the right */}
      <g transform="translate(244 172) rotate(-4)">
        <rect x="0" y="0" width="210" height="88" rx="4" fill="#FFFFFF" stroke="#E5E7EB" />
        <path d="M0 0 V80" stroke="#E5E7EB" strokeWidth="3" />
        {[26, 46, 66].map((y) => (
          <path key={y} d={`M10 ${y} H200`} stroke="#DBEAFE" />
        ))}
        <g clipPath="url(#en6-write)" transform="translate(12 22)">
          <text x="0" y="0" fontSize="13" fontStyle="italic" fill="#1E3A5F">a life worth</text>
          <text x="0" y="20" fontSize="13" fontStyle="italic" fill="#1E3A5F">waking up inside.</text>
          <text x="0" y="40" fontSize="12" fontStyle="italic" fill="#64748B">— what is that, for me?</text>
        </g>
      </g>
      <Vignette id="en6-vig" strength={0.14} />
    </svg>
  );
}

function Poster() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#FBEFD9" />
      <rect x="180" y="40" width="120" height="90" fill="#BFE3B4" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M240 40 V130 M180 85 H300" stroke="#FFFFFF" strokeWidth="4" />
      <g transform="translate(150 286)">
        <Figure look={GRACE} expression="soft" upper leftArm={{ a: 10, b: -70 }} rightArm={{ a: 10, b: -70 }} />
      </g>
      <g transform="translate(330 286)">
        <Figure look={GRAN} expression="smile" upper leftArm={{ a: 10, b: -70 }} rightArm={{ a: 10, b: -70 }} />
      </g>
      <rect x="40" y="214" width="400" height="86" fill="#B08968" />
      <rect x="40" y="208" width="400" height="10" rx="3" fill="#C49A78" />
      <Cup x={196} y={206} />
      <Cup x={286} y={206} />
      <Vignette id="en0-vig" strength={0.25} />
    </svg>
  );
}

/* -------------------------------------------------------------- script -- */

const SCENES: FilmScene[] = [
  {
    id: "checklist",
    art: <SceneChecklist />,
    duration: 8500,
    caption:
      "By the end of Year 12, Grace had achieved almost everything she'd aimed at. Good ATAR, a place in the degree she'd said she wanted, a social life that looked full from the outside.",
  },
  {
    id: "results",
    art: <SceneResults />,
    duration: 9000,
    caption:
      "She'd been told she should feel proud. She did feel something — but it was more like relief, followed quickly by a strange flatness.",
  },
  {
    id: "flat",
    art: <SceneFlat />,
    duration: 8000,
    caption: "She didn't know what to point herself at next. The checklist had run out.",
  },
  {
    id: "arrive",
    art: <SceneArrive />,
    duration: 9000,
    caption:
      "She took a gap semester and spent time with her grandmother, who was 78 and one of the most contented people she'd ever known.",
  },
  {
    id: "secret",
    art: <SceneSecret />,
    duration: 10000,
    caption:
      "She asked her grandmother what the secret was. Her grandmother thought about it for a while and said: “I stopped trying to build a life worth showing people. I started building one worth waking up inside.”",
  },
  {
    id: "notebook",
    art: <SceneNotebook />,
    duration: 9500,
    caption:
      "Grace wrote it down. She's still figuring out what it means for her, but it feels like the right question.",
  },
];

export default function EnoughFilm({ storyId }: { storyId: string }) {
  return <FilmPlayer storyId={storyId} scenes={SCENES} poster={<Poster />} css={RIG_CSS + FILM_CSS + BEAT_CSS} />;
}

/* --------------------------------------------------------------- style -- */

const BEATS: [number, number][] = [
  [0.6, 4.2],
  [1.4, 4.6],
  [2.2, 4.8],
  [4.2, 8.4],
  [0.6, 3.2],
  [3.4, 5.2],
  [5.4, 9.8],
];
const BEAT_CSS = BEATS.map(([a, b]) => {
  const p = (s: number) => `${Math.min(100, s * 10).toFixed(1)}%`;
  return `@keyframes en-beat-${Math.round(a * 10)}-${Math.round(b * 10)} {
  0%, ${p(a)} { opacity: 0; }
  ${p(a + 0.3)}, ${p(b)} { opacity: 1; }
  ${p(Math.min(b + 0.3, 10))}, 100% { opacity: ${b >= 9.5 ? 1 : 0}; }
}`;
}).join("\n");

const FILM_CSS = `
.en-cam { transform-origin: 240px 150px; animation: en-cam 10s ease-out both; }
@keyframes en-cam { from { transform: scale(1); } to { transform: scale(1.06); } }
.en-pop { opacity: 0; transform-box: fill-box; transform-origin: center; animation: en-pop 0.5s cubic-bezier(.2,.9,.3,1.3) both; }
@keyframes en-pop { from { opacity: 0; transform: scale(0.8) translateY(6px); } to { opacity: 1; transform: none; } }
.en-sway { transform-box: fill-box; transform-origin: center bottom; animation: en-sway 3.4s ease-in-out infinite; }
@keyframes en-sway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }

/* checklist */
.en-tick { stroke-dasharray: 20; stroke-dashoffset: 20; animation: en-tick 0.35s ease-out both; }
@keyframes en-tick { to { stroke-dashoffset: 0; } }
.en-nod-tick { transform-box: fill-box; transform-origin: center bottom; animation: en-nod-tick 1.2s ease-in-out 0.8s 5; }
@keyframes en-nod-tick { 0%, 100% { transform: rotate(0); } 40% { transform: rotate(-4deg); } }

/* results: celebration, then the colour goes */
.en-confetti { animation: en-confetti 2.2s linear infinite; }
@keyframes en-confetti { from { transform: translateY(0) rotate(0); } to { transform: translateY(320px) rotate(360deg); } }
.en-party { animation: en-party 9s linear both; }
@keyframes en-party { 0%, 48% { opacity: 1; } 60%, 100% { opacity: 0; } }
.en-face-out { animation: en-face-out 9s linear both; }
.en-face-in { animation: en-face-in 9s linear both; }
@keyframes en-face-out { 0%, 50% { opacity: 1; } 54%, 100% { opacity: 0; } }
@keyframes en-face-in { 0%, 50% { opacity: 0; } 54%, 100% { opacity: 1; } }
.en-drain { animation: en-drain 9s ease-in-out both; }
@keyframes en-drain { 0%, 50% { opacity: 0; } 72%, 100% { opacity: 1; } }
.en-drain-dim { animation: en-drain-dim 9s ease-in-out both; }
@keyframes en-drain-dim { 0%, 50% { opacity: 0; } 72%, 100% { opacity: 0.18; } }

/* flat */
.en-cursor { animation: en-cursor 1s steps(1) infinite; }
@keyframes en-cursor { 50% { opacity: 0; } }
.en-minute { animation: en-spin 2s linear infinite; }
.en-hour { animation: en-spin 24s linear infinite; }
@keyframes en-spin { to { transform: rotate(360deg); } }
.en-sigh { transform-box: fill-box; transform-origin: center bottom; animation: en-sigh 8s ease-in-out both; }
@keyframes en-sigh { 0%, 30% { transform: rotate(0); } 45%, 100% { transform: rotate(-7deg) translateY(2px); } }

/* arrive */
.en-arrive { animation: en-arrive 9s ease-out both; }
@keyframes en-arrive { 0% { transform: translateX(520px); } 45%, 100% { transform: translateX(400px); } }
.en-step-a { animation: en-step 0.6s ease-in-out 7; }
.en-step-b { animation: en-step 0.6s ease-in-out -0.3s 7; }
@keyframes en-step { 0%, 100% { transform: rotate(-14deg); } 50% { transform: rotate(14deg); } }
.en-wave { animation: en-wave 9s ease-in-out both; }
@keyframes en-wave { 0%, 40% { transform: rotate(30deg); } 46%, 80% { transform: rotate(150deg); } 88%, 100% { transform: rotate(30deg); } }
.en-wave-lower { animation: en-wave-lower 0.5s ease-in-out infinite; }
@keyframes en-wave-lower { 0%, 100% { transform: rotate(-10deg); } 50% { transform: rotate(20deg); } }
.en-water { animation: en-water 0.6s linear infinite; }
@keyframes en-water { to { stroke-dashoffset: -14; } }

/* the secret */
.en-steam { animation: en-steam 2.4s ease-in-out infinite; }
@keyframes en-steam { 0% { transform: translateY(2px); opacity: 0; } 40% { opacity: 0.8; } 100% { transform: translateY(-8px); opacity: 0; } }
.en-ask { transform-box: fill-box; transform-origin: center bottom; animation: en-ask 10s ease-in-out both; }
@keyframes en-ask { 0%, 6% { transform: rotate(0); } 12%, 30% { transform: rotate(5deg); } 40%, 100% { transform: rotate(0); } }
.en-think { transform-box: fill-box; transform-origin: center bottom; animation: en-think 10s ease-in-out both; }
@keyframes en-think { 0%, 32% { transform: rotate(0); } 40%, 52% { transform: rotate(-8deg) translateY(-1px); } 58%, 100% { transform: rotate(0); } }

/* notebook */
.en-sunrise { animation: en-sunrise 9.5s ease-out both; }
@keyframes en-sunrise { from { transform: translateY(40px); } to { transform: translateY(-30px); } }
.en-light { animation: en-light 9.5s ease-out both; }
@keyframes en-light { from { opacity: 0; } to { opacity: 0.35; } }
.en-pen { animation: en-pen 0.5s ease-in-out infinite; }
@keyframes en-pen { 0%, 100% { transform: rotate(-80deg); } 50% { transform: rotate(-70deg); } }
.en-writing { transform: scaleX(0); animation: en-writing 6s linear 1.2s both; }
@keyframes en-writing { from { transform: scaleX(0); } to { transform: scaleX(1); } }
`;

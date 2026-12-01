"use client";

import type { ReactNode } from "react";
import FilmPlayer, { type FilmScene } from "./FilmPlayer";
import { Figure, RIG_CSS, type Look } from "./rig";

/**
 * "The Thing She Couldn't Ignore", told as an animated film instead of prose.
 *
 * The creek is the through-line: Amara walks past it for three years without
 * looking, then sits beside it and sees the foam. Everything after is the
 * creek again in another form — a diagram on a laptop at midnight, a drawing
 * on a petition, a photo projected behind her at council. The last scene is
 * back on the bank: nothing fixed, but the direction is hers.
 */

/* ---------------------------------------------------------------- cast -- */

const AMARA: Look = {
  skin: "#8D5A3B", skinShade: "#734631", hair: "#1C1210", hairShade: "#33231C", hairStyle: "curly",
  top: "#1E3A5F", topShade: "#152B47", topStyle: "jumper", collar: "#F8FAFC",
  bottom: "#374151", bottomStyle: "pants", shoes: "#1F2937", socks: "#F8FAFC",
};
const COUNCILLOR_A: Look = {
  skin: "#E8C2A0", skinShade: "#CFA582", hair: "#9CA3AF", hairShade: "#6B7280", hairStyle: "short",
  top: "#334155", topShade: "#1E293B", topStyle: "blazer",
  bottom: "#1F2937", bottomStyle: "pants", shoes: "#111827", glasses: true,
};
const COUNCILLOR_B: Look = {
  skin: "#C68E64", skinShade: "#A9744F", hair: "#2A1A12", hairShade: "#4A3020", hairStyle: "bun",
  top: "#7C2D12", topShade: "#5C200C", topStyle: "cardigan",
  bottom: "#1F2937", bottomStyle: "pants", shoes: "#111827",
};
const COUNCILLOR_C: Look = {
  skin: "#F1D2B6", skinShade: "#D9B597", hair: "#7C4A2A", hairShade: "#5E361D", hairStyle: "short",
  top: "#0F766E", topShade: "#0B5A54", topStyle: "jumper",
  bottom: "#1F2937", bottomStyle: "pants", shoes: "#111827",
};

/* ------------------------------------------------------------ helpers -- */

/** Pops its children in at `at` seconds into the scene and leaves them. */
function Pop({ at, children }: { at: number; children: ReactNode }) {
  return (
    <g className="ci-pop" style={{ animationDelay: `${at}s` }}>
      {children}
    </g>
  );
}

/** Shows its children from `at` to `until` seconds (needs an entry in BEATS). */
function Beat({ at, until, children }: { at: number; until: number; children: ReactNode }) {
  return (
    <g style={{ animation: `ci-beat-${Math.round(at * 10)}-${Math.round(until * 10)} 10s linear both` }}>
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

/** Water: a band with ripples sliding along it. */
function Creek({ y, h, colour = "#5B8FA8", dark = "#4A7A92" }: { y: number; h: number; colour?: string; dark?: string }) {
  return (
    <g>
      <rect x="0" y={y} width="480" height={h} fill={colour} />
      <g className="ci-flow">
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={`M${(i * 83) % 560 - 40} ${y + 8 + ((i * 17) % Math.max(10, h - 14))} q12 -4 24 0 q12 4 24 0`}
            stroke={dark}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        ))}
      </g>
    </g>
  );
}

/** The wrong kind of foam: off-white clumps with an oily sheen. */
function Foam({ x, y, n = 7, cls = "ci-foam" }: { x: number; y: number; n?: number; cls?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} className={cls} style={{ animationDelay: `${i * 0.25}s` }}>
          <circle cx={i * 13} cy={(i % 3) * 3} r={6 + (i % 3) * 2} fill="#F1EFE4" />
          <circle cx={i * 13 + 3} cy={(i % 3) * 3 - 2} r={2.4} fill="#C4B5FD" opacity="0.7" />
          <circle cx={i * 13 - 3} cy={(i % 3) * 3 + 1} r={1.8} fill="#A7F3D0" opacity="0.7" />
        </g>
      ))}
    </g>
  );
}

function Reeds({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="ci-sway">
      <path d="M0 0 C-2 -20 -4 -34 -8 -46 M6 0 C6 -24 8 -38 12 -52 M12 0 C14 -16 18 -28 22 -36" stroke="#4D7C4F" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="12" cy="-50" rx="2.6" ry="7" fill="#6B4F2A" transform="rotate(12 12 -50)" />
      </g>
    </g>
  );
}

/** The stormwater pipe in the bank, with a trickle. */
function Outlet({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-18" y="-16" width="36" height="32" rx="4" fill="#9CA3AF" />
      <circle cx="0" cy="0" r="11" fill="#374151" />
      <path className="ci-trickle" d="M0 8 C2 18 -2 26 2 38" stroke="#C7D2D9" strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="6 5" />
    </g>
  );
}

/* -------------------------------------------------------------- scenes -- */

function SceneWalk() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#DCEBF2" />
      {/* the sun crossing the sky — three years of afternoons */}
      <g className="ci-days">
        <circle cx="0" cy="0" r="14" fill="#FCD34D" />
      </g>
      {/* school building */}
      <rect x="20" y="70" width="190" height="120" fill="#E7D7C1" />
      <rect x="20" y="62" width="190" height="10" fill="#B45309" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={34 + (i % 4) * 44} y={86 + Math.floor(i / 4) * 44} width="28" height="26" fill="#93C5FD" stroke="#F8FAFC" strokeWidth="2" />
      ))}
      <text x="115" y="58" textAnchor="middle" fontSize="11" fontWeight="700" fill="#7C5A3A" letterSpacing="2">CREEKSIDE HIGH</text>
      {/* fence and path */}
      <rect y="190" width="480" height="36" fill="#C9D9A8" />
      {Array.from({ length: 25 }, (_, i) => (
        <rect key={i} x={i * 20 + 4} y="164" width="4" height="30" fill="#9CA3AF" />
      ))}
      <path d="M0 168 H480 M0 182 H480" stroke="#9CA3AF" strokeWidth="2.5" />
      <rect y="214" width="480" height="18" fill="#D6C7A8" />
      <Creek y={240} h={60} />
      <Reeds x={410} y={242} />
      <Reeds x={60} y={242} />
      {/* Amara, walking past, eyes on her phone */}
      <g className="ci-walk">
        <g transform="translate(0 226) scale(0.72)">
          <Figure
            look={AMARA}
            expression="flat"
            leftLeg={{ a: 0, cls: "ci-step-a" }}
            rightLeg={{ a: 0, cls: "ci-step-b" }}
            leftArm={{ a: 8, b: 6, cls: "ci-swing" }}
            rightArm={{ a: 18, b: -110 }}
            rightHand={<rect x="-5" y="-4" width="10" height="15" rx="2" fill="#111827" />}
          />
        </g>
      </g>
      <Beat at={0.6} until={2.6}>
        <text x="380" y="40" textAnchor="middle" fontSize="20" fontWeight="700" fill="#1E3A5F">Year 7</text>
      </Beat>
      <Beat at={2.8} until={4.8}>
        <text x="380" y="40" textAnchor="middle" fontSize="20" fontWeight="700" fill="#1E3A5F">Year 8</text>
      </Beat>
      <Beat at={5} until={7.6}>
        <text x="380" y="40" textAnchor="middle" fontSize="20" fontWeight="700" fill="#1E3A5F">Year 9</text>
      </Beat>
      <Vignette id="ci1-vig" />
    </svg>
  );
}

function SceneFoam() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <g className="ci-cam">
        <rect width="480" height="300" fill="#B9CFD8" />
        {/* far bank */}
        <rect y="70" width="480" height="40" fill="#8FAF7E" />
        <Reeds x={330} y={110} />
        <Reeds x={120} y={110} />
        <Creek y={110} h={110} colour="#6D8F98" dark="#5A7A84" />
        <Outlet x={400} y={130} />
        {/* near bank */}
        <path d="M0 214 C120 206 260 222 480 210 V300 H0 Z" fill="#8B7355" />
        <path d="M0 226 C140 218 260 232 480 222" stroke="#6F5A42" strokeWidth="3" fill="none" />
        {/* the foam, gathering at the edge */}
        <Foam x={250} y={202} n={9} />
        <Foam x={360} y={170} n={4} />
        {/* Amara, sitting on a rock after a hard day */}
        <ellipse cx="130" cy="262" rx="44" ry="16" fill="#78716C" />
        <g transform="translate(130 282)">
          <Figure look={AMARA} expression="worried" seated headCls="ci-look" leftArm={{ a: 10, b: -50 }} rightArm={{ a: 10, b: -50 }} />
        </g>
        <Pop at={4.2}>
          <g transform="translate(176 104)">
            <circle cx="-14" cy="34" r="4" fill="#FFFFFF" />
            <circle cx="-6" cy="22" r="6" fill="#FFFFFF" />
            <rect x="0" y="-14" width="34" height="34" rx="17" fill="#FFFFFF" />
            <text x="17" y="11" textAnchor="middle" fontSize="22" fontWeight="700" fill="#1E3A5F">?</text>
          </g>
        </Pop>
      </g>
      <Vignette id="ci2-vig" strength={0.3} />
    </svg>
  );
}

function SceneResearch() {
  const tabs = ["stormwater runoff", "why is creek foam", "phosphates + detergent", "council drain map"];
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#1E2235" />
      {/* window with moon */}
      <rect x="420" y="20" width="50" height="60" fill="#0F172A" stroke="#334155" strokeWidth="4" />
      <circle cx="446" cy="42" r="8" fill="#FEF3C7" />
      {/* sticky notes appearing on the wall */}
      {[
        [40, 40, "#FDE68A", "drains → creek"],
        [130, 30, "#BBF7D0", "not normal!!"],
        [60, 100, "#FBCFE8", "ask council?"],
      ].map(([x, y, c, t], i) => (
        <Pop key={i} at={3 + i * 1.6}>
          <g transform={`translate(${x} ${y}) rotate(${i % 2 ? 4 : -4})`}>
            <rect width="78" height="44" fill={c as string} />
            <text x="39" y="27" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1F2937">{t}</text>
          </g>
        </Pop>
      ))}
      {/* the desk */}
      <rect x="0" y="232" width="480" height="68" fill="#5B4636" />
      <rect x="0" y="226" width="480" height="10" fill="#6F5641" />
      {/* Amara, behind it */}
      <g transform="translate(150 300)">
        <Figure
          look={AMARA}
          expression="neutral"
          upper
          leftArm={{ a: 8, b: -82, clsLower: "ci-type" }}
          rightArm={{ a: 8, b: -82, clsLower: "ci-type-late" }}
        />
      </g>
      {/* laptop, side-on so we can see the screen */}
      <g transform="translate(230 112)">
        <rect x="0" y="0" width="220" height="118" rx="6" fill="#111827" />
        <rect x="8" y="8" width="204" height="102" fill="#F8FAFC" className="ci-screen" />
        {/* the diagram drawing itself: roof → street → drain → creek */}
        <g transform="translate(14 22)" stroke="#1E3A5F" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path className="ci-draw" style={{ animationDelay: "0.6s" }} d="M6 40 L22 26 L38 40 V58 H6 Z" />
          <path className="ci-draw" style={{ animationDelay: "1.2s" }} d="M38 58 H96" />
          <rect className="ci-draw" style={{ animationDelay: "1.8s" }} x="96" y="54" width="16" height="10" />
          <path className="ci-draw" style={{ animationDelay: "2.4s" }} d="M112 60 C140 60 150 70 186 70" stroke="#2E7D8C" />
          <path className="ci-draw" style={{ animationDelay: "3s" }} d="M150 70 q8 -4 16 0 q8 4 16 0" stroke="#2E7D8C" />
        </g>
        <Pop at={3.6}>
          <text x="110" y="100" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B45309">soap · fertiliser · oil → creek</text>
        </Pop>
        <rect x="-10" y="118" width="240" height="8" rx="3" fill="#374151" />
      </g>
      {/* tabs stacking up above the laptop */}
      {tabs.map((t, i) => (
        <Pop key={t} at={1 + i * 1.3}>
          <g transform={`translate(${244 + (i % 2) * 18} ${12 + i * 22})`}>
            <rect width="150" height="18" rx="4" fill="#E0E7FF" />
            <text x="8" y="13" fontSize="10" fill="#1E3A5F">{t}</text>
          </g>
        </Pop>
      ))}
      {/* the screen's glow on her */}
      <rect width="480" height="300" fill="#93C5FD" opacity="0.06" pointerEvents="none" />
      <Vignette id="ci3-vig" strength={0.35} />
    </svg>
  );
}

function ScenePetition() {
  const counts = ["0", "4", "17", "33", "48", "60"];
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#FDF6E3" />
      <rect y="250" width="480" height="50" fill="#E9DCC0" />
      {/* Amara, holding the clipboard out */}
      <g transform="translate(110 266)">
        <Figure
          look={AMARA}
          expression="smile"
          headCls="ci-nod"
          rightArm={{ a: 30, b: -78 }}
          leftArm={{ a: 8, b: 6 }}
        />
      </g>
      {/* the petition, big */}
      <g transform="translate(220 30) rotate(2)">
        <rect x="0" y="0" width="200" height="236" rx="8" fill="#92400E" />
        <rect x="80" y="-8" width="40" height="18" rx="4" fill="#9CA3AF" />
        <rect x="10" y="14" width="180" height="212" fill="#FFFFFF" />
        <text x="100" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1E3A5F">CLEAN UP OUR CREEK</text>
        <text x="100" y="54" textAnchor="middle" fontSize="9" fill="#6B7280">Fix the drains behind our school</text>
        {/* her little drawing of the creek */}
        <path d="M30 70 q12 -6 24 0 q12 6 24 0 q12 -6 24 0 q12 6 24 0 q12 -6 24 0" stroke="#2E7D8C" strokeWidth="2" fill="none" />
        {Array.from({ length: 9 }, (_, i) => (
          <g key={i}>
            <path d={`M24 ${96 + i * 13} H176`} stroke="#E5E7EB" />
            <Pop at={0.8 + i * 0.75}>
              <path
                d={`M${30 + (i % 3) * 8} ${93 + i * 13} c6 -6 10 4 16 -2 s8 -4 14 0 s8 2 ${20 + (i % 4) * 6} -3`}
                stroke={["#1E3A5F", "#7C3AED", "#0F766E", "#B91C1C"][i % 4]}
                strokeWidth="1.6"
                fill="none"
                strokeLinecap="round"
              />
            </Pop>
          </g>
        ))}
      </g>
      {/* the count, climbing */}
      {counts.map((c, i) => (
        <Beat key={c} at={i * 1.4} until={i === counts.length - 1 ? 9.4 : i * 1.4 + 1.3}>
          <g transform="translate(110 40)">
            <rect x="-62" y="-26" width="124" height="44" rx="22" fill={i === counts.length - 1 ? "#2E7D8C" : "#1E3A5F"} />
            <text x="0" y="4" textAnchor="middle" fontSize="18" fontWeight="700" fill="#FFFFFF">{c} signed</text>
          </g>
        </Beat>
      ))}
      <Vignette id="ci4-vig" strength={0.15} />
    </svg>
  );
}

function SceneCouncil() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <g className="ci-cam">
        <rect width="480" height="300" fill="#EDE7DC" />
        {/* wood panelling */}
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={i * 40} y="0" width="38" height="190" fill="#D9CBB4" />
        ))}
        {/* crest */}
        <circle cx="240" cy="34" r="18" fill="#C8982A" />
        <path d="M232 34 l6 6 l10 -12" stroke="#FFFFFF" strokeWidth="3" fill="none" />
        {/* the projected photo of the foam, behind the bench */}
        <g transform="translate(176 58)">
          <rect width="128" height="74" fill="#1F2937" />
          <rect x="4" y="4" width="120" height="66" fill="#6D8F98" />
          <Foam x={24} y={44} n={7} cls="" />
          <text x="64" y="20" textAnchor="middle" fontSize="9" fontWeight="700" fill="#FFFFFF">behind our school</text>
        </g>
        {/* councillors at the bench */}
        <g transform="translate(110 246)">
          <Figure look={COUNCILLOR_A} expression="neutral" upper leftArm={{ a: 10, b: -60 }} rightArm={{ a: 10, b: -60 }} />
        </g>
        <g transform="translate(240 246)">
          <Figure look={COUNCILLOR_B} expression="neutral" upper headCls="ci-listen" leftArm={{ a: 10, b: -60 }} rightArm={{ a: 10, b: -60 }} />
        </g>
        <g transform="translate(370 246)">
          <Figure look={COUNCILLOR_C} expression="soft" upper leftArm={{ a: 10, b: -60 }} rightArm={{ a: 10, b: -60 }} />
        </g>
        <rect x="40" y="186" width="400" height="60" fill="#7C5A3A" />
        <rect x="40" y="180" width="400" height="10" fill="#8B6A48" />
        {/* Amara, from behind-ish at the lectern in the foreground */}
        <g transform="translate(240 352) scale(1.25)">
          <Figure look={AMARA} expression="speak" upper headCls="ci-nervous" leftArm={{ a: 10, b: -60 }} rightArm={{ a: 10, b: -60 }} />
        </g>
        <path d="M184 300 L200 262 H280 L296 300 Z" fill="#5B4636" />
        <rect x="190" y="254" width="100" height="12" rx="2" fill="#6F5641" />
        {/* her handwritten notes, not quite steady */}
        <g transform="translate(240 252)">
          <g className="ci-jitter">
            <g transform="rotate(-6)">
              <rect x="-30" y="-22" width="34" height="26" fill="#FFFFFF" stroke="#D1D5DB" />
              <path d="M-26 -16 H0 M-26 -11 H-2 M-26 -6 H-6 M-26 -1 H0" stroke="#1E3A5F" strokeWidth="1" />
            </g>
            <g transform="rotate(5)">
              <rect x="-2" y="-24" width="34" height="26" fill="#FFFFFF" stroke="#D1D5DB" />
              <path d="M2 -18 H28 M2 -13 H24 M2 -8 H26 M2 -3 H20" stroke="#1E3A5F" strokeWidth="1" />
            </g>
          </g>
        </g>
      </g>
      <Vignette id="ci5-vig" strength={0.25} />
    </svg>
  );
}

function SceneHers() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <defs>
        <linearGradient id="ci6-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FDBA74" />
          <stop offset="1" stopColor="#FDE68A" />
        </linearGradient>
      </defs>
      <g className="ci-cam">
        <rect width="480" height="300" fill="url(#ci6-sky)" />
        <circle cx="380" cy="110" r="34" fill="#FEF3C7" opacity="0.9" />
        <rect y="120" width="480" height="40" fill="#A3B97F" />
        <Reeds x={60} y={160} />
        <Reeds x={150} y={160} />
        <Reeds x={430} y={160} />
        <Creek y={160} h={70} colour="#7FA9B5" dark="#6896A3" />
        {/* the foam hasn't gone — but there's less of it */}
        <Foam x={392} y={198} n={3} />
        <path d="M0 226 C140 218 260 232 480 222 V300 H0 Z" fill="#9C8160" />
        {/* the new drain stencil */}
        <g transform="translate(320 262)">
          <rect x="-50" y="-16" width="100" height="32" rx="4" fill="#6B7280" />
          <path d="M-42 -8 H42 M-42 0 H42 M-42 8 H42" stroke="#4B5563" strokeWidth="3" />
          <Pop at={2.4}>
            <g>
              <path d="M-74 -28 c8 -10 20 -10 28 0 c-8 10 -20 10 -28 0 Z M-46 -28 l8 -6 v12 Z" fill="#2E7D8C" />
              <text x="-32" y="-24" fontSize="9" fontWeight="700" fill="#1E3A5F">ONLY RAIN DOWN THE DRAIN</text>
            </g>
          </Pop>
        </g>
        {/* Amara, standing on the bank, looking out */}
        <g transform="translate(170 280)">
          <Figure look={AMARA} expression="soft" headCls="ci-breath" leftArm={{ a: 6, b: 4 }} rightArm={{ a: 6, b: 4 }} />
        </g>
        {/* a compass arrow, swinging and settling on the creek */}
        <Pop at={4.4}>
          <g transform="translate(170 70)">
            <circle r="20" fill="#FFFFFF" opacity="0.85" />
            <g className="ci-needle">
              <path d="M0 -15 L4 0 L0 3 L-4 0 Z" fill="#B91C1C" />
              <path d="M0 15 L4 0 L0 -3 L-4 0 Z" fill="#9CA3AF" />
            </g>
          </g>
        </Pop>
      </g>
      <Vignette id="ci6-vig" strength={0.18} />
    </svg>
  );
}

function Poster() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto block" aria-hidden="true">
      <rect width="480" height="300" fill="#B9CFD8" />
      <rect y="70" width="480" height="40" fill="#8FAF7E" />
      <Reeds x={330} y={110} />
      <Reeds x={120} y={110} />
      <Creek y={110} h={110} colour="#6D8F98" dark="#5A7A84" />
      <Outlet x={400} y={130} />
      <path d="M0 214 C120 206 260 222 480 210 V300 H0 Z" fill="#8B7355" />
      <Foam x={250} y={202} n={9} cls="" />
      <ellipse cx="130" cy="262" rx="44" ry="16" fill="#78716C" />
      <g transform="translate(130 282)">
        <Figure look={AMARA} expression="worried" seated leftArm={{ a: 10, b: -50 }} rightArm={{ a: 10, b: -50 }} />
      </g>
      <Vignette id="ci0-vig" strength={0.3} />
    </svg>
  );
}

/* -------------------------------------------------------------- script -- */

const SCENES: FilmScene[] = [
  {
    id: "walk",
    art: <SceneWalk />,
    duration: 8000,
    caption:
      "Amara had walked past the creek behind her school every day for three years without really seeing it.",
  },
  {
    id: "foam",
    art: <SceneFoam />,
    duration: 9000,
    caption:
      "Then one afternoon she was sitting near it after a hard day, and she noticed the foam at the edge of the water. Not normal foam.",
  },
  {
    id: "research",
    art: <SceneResearch />,
    duration: 9500,
    caption:
      "She looked it up. She started reading. Within a week she knew more about stormwater runoff than her science teacher, and she couldn't stop thinking about it.",
  },
  {
    id: "petition",
    art: <ScenePetition />,
    duration: 9500,
    caption:
      "She started small — a petition she didn't expect anyone to sign. Then sixty people signed it.",
  },
  {
    id: "council",
    art: <SceneCouncil />,
    duration: 9500,
    caption:
      "Then she was presenting to the local council at 16, nervous and underprepared, reading from notes she'd handwritten the night before.",
  },
  {
    id: "hers",
    art: <SceneHers />,
    duration: 10000,
    caption:
      "She didn't change everything. But something shifted inside her — a feeling that she was pointing in a direction that was actually hers. The problem was real. Her anger was real. And that was enough to start.",
  },
];

export default function CouldntIgnoreFilm({ storyId }: { storyId: string }) {
  return <FilmPlayer storyId={storyId} scenes={SCENES} poster={<Poster />} css={RIG_CSS + FILM_CSS + BEAT_CSS} />;
}

/* --------------------------------------------------------------- style -- */

const BEATS: [number, number][] = [
  [0.6, 2.6],
  [2.8, 4.8],
  [5, 7.6],
  [0, 1.3],
  [1.4, 2.7],
  [2.8, 4.1],
  [4.2, 5.5],
  [5.6, 6.9],
  [7, 9.4],
];
const BEAT_CSS = BEATS.map(([a, b]) => {
  const p = (s: number) => `${Math.min(100, s * 10).toFixed(1)}%`;
  return `@keyframes ci-beat-${Math.round(a * 10)}-${Math.round(b * 10)} {
  0%, ${p(a)} { opacity: 0; }
  ${p(a + 0.3)}, ${p(b)} { opacity: 1; }
  ${p(b + 0.3)}, 100% { opacity: 0; }
}`;
}).join("\n");

const FILM_CSS = `
.ci-cam { transform-origin: 240px 150px; animation: ci-cam 10s ease-out both; }
@keyframes ci-cam { from { transform: scale(1); } to { transform: scale(1.06); } }
.ci-pop { opacity: 0; transform-box: fill-box; transform-origin: center; animation: ci-pop 0.5s cubic-bezier(.2,.9,.3,1.3) both; }
@keyframes ci-pop { from { opacity: 0; transform: scale(0.8) translateY(6px); } to { opacity: 1; transform: none; } }

.ci-flow { animation: ci-flow 3s linear infinite; }
@keyframes ci-flow { from { transform: translateX(0); } to { transform: translateX(-83px); } }
.ci-sway { transform-box: fill-box; transform-origin: center bottom; animation: ci-sway 3.2s ease-in-out infinite; }
@keyframes ci-sway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
.ci-foam { transform-box: fill-box; transform-origin: center; animation: ci-foam 2.4s ease-in-out infinite; }
@keyframes ci-foam { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.12) translateX(2px); } }
.ci-trickle { animation: ci-trickle 0.8s linear infinite; }
@keyframes ci-trickle { to { stroke-dashoffset: -22; } }

/* walking past, three years in a row */
.ci-walk { animation: ci-walk 8s linear both; }
@keyframes ci-walk {
  0% { transform: translateX(-40px); } 32% { transform: translateX(520px); }
  32.01% { transform: translateX(-40px); } 64% { transform: translateX(520px); }
  64.01% { transform: translateX(-40px); } 100% { transform: translateX(520px); }
}
.ci-step-a { animation: ci-step 0.6s ease-in-out infinite; }
.ci-step-b { animation: ci-step 0.6s ease-in-out -0.3s infinite; }
@keyframes ci-step { 0%, 100% { transform: rotate(-16deg); } 50% { transform: rotate(16deg); } }
.ci-swing { animation: ci-swing 0.6s ease-in-out infinite; }
@keyframes ci-swing { 0%, 100% { transform: rotate(-12deg); } 50% { transform: rotate(18deg); } }
.ci-days { animation: ci-days 2.6s linear infinite; }
@keyframes ci-days {
  0% { transform: translate(-20px, 120px); } 50% { transform: translate(240px, 24px); } 100% { transform: translate(500px, 120px); }
}

/* noticing */
.ci-look { transform-box: fill-box; transform-origin: center bottom; animation: ci-look 9s ease-in-out both; }
@keyframes ci-look { 0%, 30% { transform: rotate(0deg); } 42%, 100% { transform: rotate(10deg) translateX(2px); } }

/* research */
.ci-type { animation: ci-type 0.3s linear infinite; }
.ci-type-late { animation: ci-type 0.3s linear 0.15s infinite; }
@keyframes ci-type { 0%, 100% { transform: rotate(-84deg); } 50% { transform: rotate(-78deg); } }
.ci-draw { stroke-dasharray: 120; stroke-dashoffset: 120; animation: ci-draw 0.8s ease-out both; }
@keyframes ci-draw { to { stroke-dashoffset: 0; } }
.ci-screen { animation: ci-screen 3s ease-in-out infinite; }
@keyframes ci-screen { 0%, 100% { opacity: 1; } 50% { opacity: 0.94; } }

/* petition */
.ci-nod { transform-box: fill-box; transform-origin: center bottom; animation: ci-nod 1.8s ease-in-out infinite; }
@keyframes ci-nod { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-4deg); } }

/* council */
.ci-jitter { animation: ci-jitter 0.22s linear infinite; }
@keyframes ci-jitter { 0%, 100% { transform: translate(0, 0) rotate(0); } 50% { transform: translate(0.6px, -0.6px) rotate(0.8deg); } }
.ci-nervous { transform-box: fill-box; transform-origin: center bottom; animation: ci-nervous 9.5s ease-in-out both; }
@keyframes ci-nervous { 0%, 20% { transform: rotate(0); } 30%, 45% { transform: rotate(4deg) translateY(1px); } 60%, 100% { transform: rotate(-2deg); } }
.ci-listen { transform-box: fill-box; transform-origin: center bottom; animation: ci-listen 9.5s ease-in-out both; }
@keyframes ci-listen { 0%, 50% { transform: rotate(0); } 60%, 100% { transform: rotate(6deg); } }

/* hers */
.ci-breath { transform-box: fill-box; transform-origin: center bottom; animation: ci-breath 4s ease-in-out infinite; }
@keyframes ci-breath { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-3deg) translateY(-1px); } }
.ci-needle { animation: ci-needle 3s cubic-bezier(.4,1.6,.5,1) both; animation-delay: 4.6s; }
@keyframes ci-needle { 0% { transform: rotate(-140deg); } 40% { transform: rotate(60deg); } 70% { transform: rotate(15deg); } 100% { transform: rotate(32deg); } }
`;

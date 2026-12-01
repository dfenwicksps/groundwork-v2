"use client";

import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import MissionArt from "@/components/MissionArt";
import type { Spine } from "@/lib/spine";
import type { Strand } from "@/lib/program";

interface MissionCard {
  id: number;
  title: string;
  subtitle: string;
  question: string;
  description: string;
  colour: string;
  strands: Strand[];
  done: number;
  total: number;
  complete: boolean;
}

/**
 * The missions overview — deliberately the mirror image of /program.
 *
 * Same shape, same order, same words where the words mean the same thing:
 * a banner saying which track comes first, a progress bar in the same units,
 * one card offering the next thing, then the full list. Two tracks that look
 * like rivals shouldn't also be navigated differently.
 */
export default function MissionsClient({
  missions,
  activeMission,
  spine,
}: {
  missions: MissionCard[];
  activeMission: number;
  spine: Spine;
}) {
  const doneCount = missions.filter((m) => m.complete).length;
  const allDone = doneCount === missions.length;
  // The one to offer: the first unfinished mission, falling back to whichever
  // is flagged active. Never a finished one — that was the old nav's mistake.
  const next =
    missions.find((m) => !m.complete && m.id === activeMission) ||
    missions.find((m) => !m.complete) ||
    missions.find((m) => m.id === activeMission) ||
    missions[0];
  const started = next.done > 0;

  return (
    <AppShell>
      <div className="page space-y-8">
        {/* Desktop: the intro and the progress bar share the top row */}
        <div className="split lg:items-end">
        <div data-animate="1">
          <p className="text-sm text-ink-muted mb-1">Four missions</p>
          <h1
            className="text-3xl lg:text-4xl text-navy mb-2"
            style={{ fontFamily: "var(--font-display)", fontWeight: 400 }}
          >
            The deep dives.
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            One big question each — identity, purpose, connection, meaning. Six or
            seven steps per mission: a few reflections, a milestone, one
            challenge you carry through the week, and a conversation with
            someone you trust. Nothing expires, and nothing nags you.
          </p>
          {/* Which track comes first, in one sentence. */}
          <p className="text-sm text-ink leading-relaxed mt-4">{spine.orderLine}</p>
        </div>

        {/* Progress, in the same units the program uses */}
        <div data-animate="2">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
              Progress
            </h2>
            <span className="text-xs text-ink-muted">
              {doneCount} of {missions.length} missions
            </span>
          </div>
          <div className="h-2 bg-surface-muted rounded-full overflow-hidden border border-surface-border">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.max(2, (doneCount / missions.length) * 100)}%`,
                background: "var(--teal)",
              }}
            />
          </div>
        </div>
        </div>

        {/* The mission being offered */}
        {!allDone ? (
          <div data-animate="2">
            <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-3">
              {started ? "Carry on with" : "Up next"}
            </h2>
            <Link
              href={`/missions/${next.id}`}
              data-mission={next.id}
              className="block rounded-2xl p-5 lg:p-8 text-white lg:flex lg:items-center lg:justify-between lg:gap-10 group"
              style={{ background: next.colour }}
            >
              <div className="min-w-0 lg:flex lg:items-center lg:gap-8">
              <MissionArt
                mission={next.id}
                bg={next.colour}
                className="max-w-[220px] lg:w-[220px] lg:flex-shrink-0 mb-3 lg:mb-0"
              />
              <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-widest opacity-80 mb-1">
                {next.subtitle}
              </div>
              <p
                className="text-xl lg:text-3xl mb-2"
                style={{
                  fontFamily: "var(--font-story)",
                  fontWeight: 400,
                  fontStyle: "italic",
                }}
              >
                {next.question}
              </p>
              <p className="text-sm leading-relaxed opacity-90">
                Step {Math.min(next.done + 1, next.total)} of {next.total}
              </p>
              </div>
              </div>
              {/* A phone taps the card; a wide card wants somewhere to aim. */}
              <span className="hidden lg:inline-flex flex-shrink-0 items-center gap-2 bg-black/20 group-hover:bg-black/30 transition-colors px-5 py-2.5 rounded-lg text-sm font-medium">
                {started ? "Carry on" : "Start"} <span aria-hidden>→</span>
              </span>
            </Link>
          </div>
        ) : (
          <div
            data-animate="2"
            className="rounded-2xl p-5 text-white"
            style={{ background: "var(--navy)" }}
          >
            <div className="text-xs font-bold uppercase tracking-widest opacity-80 mb-1">
              All four missions
            </div>
            <p className="text-sm leading-relaxed">
              The foundation is laid. Any mission can be reread or redone — and
              the ten-week program is where what you found in them turns into
              habit.
            </p>
          </div>
        )}

        {/* All four */}
        <div data-animate="4">
          <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-3">
            The four missions
          </h2>
          <div className="grid gap-2 lg:grid-cols-2 lg:gap-4">
            {missions.map((m) => (
              <Link
                key={m.id}
                href={`/missions/${m.id}`}
                data-mission={m.id}
                className={`card p-4 lg:p-5 flex items-center lg:items-start gap-3 lg:gap-4 transition-all ${
                  m.complete ? "bg-sage/5 border-sage/30" : "hover:border-navy/30"
                }`}
              >
                <div
                  className={`mission-badge w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold ${m.complete ? "text-on-accent" : "text-white"}`}
                  style={{ background: m.complete ? "var(--sage)" : m.colour }}
                >
                  {m.complete ? "✓" : m.id}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-ink leading-snug">
                    {m.title}
                  </div>
                  <div
                    className="text-xs lg:text-sm text-ink-muted leading-snug truncate lg:whitespace-normal"
                    style={{ fontStyle: "italic" }}
                  >
                    {m.question}
                  </div>
                  {/* Room for what the mission is about, which a phone row hasn't */}
                  <p className="hidden lg:[display:-webkit-box] line-clamp-3 text-sm text-ink-muted leading-relaxed mt-2">
                    {m.description}
                  </p>
                </div>
                <span className="text-xs font-bold text-ink-muted uppercase tracking-wide flex-shrink-0">
                  {m.done}/{m.total}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <p className="text-xs text-ink-muted leading-relaxed pt-2 border-t border-surface-border">
          Every mission has real stories alongside it:{" "}
          <Link href="/stories" className="text-teal hover:underline">
            Stories
          </Link>{" "}
          — other people&apos;s situations, no tidy endings.
        </p>
      </div>
    </AppShell>
  );
}

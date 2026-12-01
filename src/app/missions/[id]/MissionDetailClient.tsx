"use client";

import { useState } from "react";
import MissionArt from "@/components/MissionArt";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import { cn, tint } from "@/lib/utils";
import { requiredSteps, requiredDone, type Mission } from "@/lib/missions";
import AppShell from "@/components/layout/AppShell";
import { WEEKLY_BY_KEY } from "@/lib/program";
import IdentityCard from "@/components/IdentityCard";
import type { IdentityCard as IdentityCardData } from "@/lib/identityCard";

interface StoryPreview {
  id: string;
  title: string;
  teaser: string;
  tags: string[];
}

interface Props {
  mission: Mission;
  userId: string;
  completedActivities: Set<string>;
  stories: StoryPreview[];
  /** Mission 1 only: the Who I Am card, filled as far as the student has got */
  identityCard?: IdentityCardData | null;
}

export default function MissionDetailClient({
  mission,
  userId,
  completedActivities,
  stories,
  identityCard,
}: Props) {
  const router = useRouter();
  const [confirmingRestart, setConfirmingRestart] = useState(false);
  const [restarting, setRestarting] = useState(false);

  // Optional extras (Parts of Who You Are, Culture and Heritage) never count towards the mission.
  const totalUnlocked = requiredSteps(mission).length;
  const totalCompleted = requiredDone(mission, completedActivities);
  const progressPct = Math.round((totalCompleted / totalUnlocked) * 100);

  // Reset this mission's progress so every activity can be redone. Journal
  // entries are intentionally NOT deleted — they stay in the Journal as a
  // record of what the user wrote. RLS scopes the delete to the user's rows.
  async function restartMission() {
    setRestarting(true);
    const db = createClient() as any;
    await db
      .from("mission_progress")
      .delete()
      .eq("user_id", userId)
      .eq("mission_id", mission.id);
    setRestarting(false);
    setConfirmingRestart(false);
    router.refresh();
  }

  return (
    <AppShell>
      {/* Desktop: the mission stays put as a panel on the left while its
          steps scroll beside it. On a phone it's the banner across the top. */}
      <div className="lg:mx-auto lg:max-w-6xl lg:px-10 lg:py-10 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10 lg:items-start">
      {/* Mission hero */}
      <div
        className="px-4 pt-8 pb-10 lg:p-8 lg:rounded-3xl xl:sticky xl:top-10 xl:max-h-[calc(100vh-5rem)] xl:overflow-y-auto text-white relative overflow-hidden"
        style={{ background: mission.colour }}
      >
        <div
          className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-10"
          style={{ background: "white", transform: "translate(40%, -40%)" }}
          aria-hidden
        />
        <div className="max-w-2xl mx-auto relative">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-white/70 hover:text-white text-sm mb-6 transition-colors"
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M9 11L5 7l4-4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Back
          </Link>

          <MissionArt
            mission={mission.id}
            bg={mission.colour}
            className="max-w-[280px] lg:max-w-[340px] -mt-2 mb-4"
          />

          <div className="flex items-center gap-2 mb-2">
            <div className="text-xs font-semibold opacity-60 uppercase tracking-wider">
              {mission.subtitle}
            </div>
          </div>
          <h1
            className="text-3xl lg:text-4xl text-white mb-2"
            style={{
              fontFamily: "var(--font-story)",
              fontWeight: 400,
              fontStyle: "italic",
            }}
          >
            {mission.question}
          </h1>
          <p className="text-white/75 text-sm leading-relaxed mb-1 max-w-md">
            {mission.description}
          </p>
          <p className="text-white/50 text-xs leading-relaxed mb-3 max-w-md italic">
            {mission.phaseDescription}
          </p>

          {/* Which of the weekly five this mission is the ground for. The
              weekly questions outlive the program; without this the missions
              read as a finished thing rather than what they stand on. */}
          <Link
            href="/program#weekly"
            className="inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-1 mb-5 text-xs text-white/70 hover:text-white transition-colors"
          >
            <span className="text-white/50">Builds the foundation for</span>
            {mission.strands.map((k) => (
              <span
                key={k}
                className="font-semibold px-1.5 py-0.5 rounded bg-black/20 text-white"
              >
                {WEEKLY_BY_KEY[k].emoji} {WEEKLY_BY_KEY[k].name}
              </span>
            ))}
            <span className="text-white/50">in the weekly five →</span>
          </Link>

          {/* Progress */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5 opacity-80">
              <span>
                {totalCompleted} of {totalUnlocked} activities completed
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-white/80 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-8 lg:max-w-none lg:mx-0 lg:p-0">
        {identityCard && <IdentityCard card={identityCard} colour={mission.colour} />}

        {identityCard ? (
          // The card is the mission's navigation; what isn't on it (optional
          // steps, stories) sits just below it.
          <MissionExtras mission={mission} stories={stories} completedActivities={completedActivities} />
        ) : (
          // No card (its answers couldn't be loaded): the full list of steps.
          <>
          {/* Journey — activities with stories woven in */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
                The steps
              </h2>
              {stories.length > 0 && (
                <Link href="/stories" className="text-xs text-teal hover:underline">
                  All stories
                </Link>
              )}
            </div>

            {/* Build a map: which story appears before which activity index */}
            {(() => {
              const storySlots = new Map<number, StoryPreview>();
              mission.activities.forEach((a, idx) => {
                const s = stories.find((st) => st.title === a.storyBefore);
                if (s) storySlots.set(idx, s);
              });

              const firstIncompleteIdx = mission.activities.findIndex(
                (a) => !a.locked && !a.optional && !completedActivities.has(a.id)
              );
              const firstOptionalIdx = mission.activities.findIndex((a) => a.optional);

              return (
                <div className="space-y-2">
                  {mission.activities.map((activity, idx) => {
                    const completed = completedActivities.has(activity.id);
                    const isLocked = activity.locked;
                    const isCurrent = idx === firstIncompleteIdx;
                    const story = storySlots.get(idx) ?? null;

                    return (
                      <div key={activity.id}>
                        {idx === firstOptionalIdx && (
                          <div className="pt-3 pb-1 px-0.5">
                            <div className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
                              {mission.activities.filter((a) => a.optional).length > 1
                                ? "Optional extras"
                                : "Optional extra"}
                            </div>
                            <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                              These don&apos;t count towards the mission. Do them when
                              you&apos;re ready, or not at all.
                            </p>
                          </div>
                        )}
                        {/* Story card woven in before this activity */}
                        {story && (
                          <Link
                            href={`/stories/${story.id}`}
                            className="flex items-center gap-3 px-4 py-3 mb-2 rounded-xl border border-dashed transition-all hover:border-solid hover:shadow-soft group"
                            style={{ borderColor: `${tint(mission.colour, "40")}`, background: `${tint(mission.colour, "06")}` }}
                          >
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-base"
                              style={{ background: mission.colour }}
                              aria-hidden
                            >
                              📖
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-bold uppercase tracking-widest mb-0.5" style={{ color: mission.colour }}>
                                Based on a real student · goes with the next step
                              </div>
                              <div className="text-sm font-medium text-ink truncate">
                                {story.title}
                              </div>
                              <div className="text-xs text-ink-muted mt-0.5 truncate">
                                {story.teaser}
                              </div>
                            </div>
                            <svg aria-hidden="true"
                              width="14" height="14" viewBox="0 0 14 14" fill="none"
                              className="text-ink-muted flex-shrink-0"
                            >
                              <path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </Link>
                        )}

                        {isLocked ? (
                          <div className="card p-4 opacity-50">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full border-2 border-dashed border-surface-border flex items-center justify-center text-xs text-ink-muted">
                                🔒
                              </div>
                              <div>
                                <div className="text-sm font-medium text-ink-muted">
                                  Coming soon
                                </div>
                                <div className="text-xs text-ink-muted mt-0.5">
                                  More activities being added
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <Link
                            href={`/missions/${mission.id}/activities/${activity.id}`}
                            className={cn(
                              "card p-4 flex items-center gap-3 transition-all",
                              completed
                                ? "hover:shadow-soft"
                                : isCurrent
                                ? "ring-2 ring-teal hover:shadow-card"
                                : activity.optional
                                ? "hover:shadow-soft"
                                : "hover:shadow-soft"
                            )}
                          >
                            <div
                              className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm",
                                completed
                                  ? "bg-sage text-on-accent"
                                  : isCurrent
                                  ? "bg-teal text-on-accent"
                                  : "bg-surface-muted text-ink-muted border border-surface-border"
                              )}
                            >
                              {completed ? (
                                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
                                  <path d="M2.5 7L5.5 10L11.5 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              ) : activity.optional ? (
                                <span aria-hidden>{activity.interviewQuestions ? "💬" : "✦"}</span>
                              ) : (
                                <span>{idx + 1}</span>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={cn("text-sm font-medium", completed ? "text-ink-muted" : "text-ink")}>
                                  {activity.title}
                                </span>
                                {activity.isMilestone && (
                                  <span className="text-xs text-coral bg-coral/10 px-1.5 py-0.5 rounded font-medium">
                                    ★ Milestone
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs text-ink-muted">{activity.subtitle}</span>
                                {activity.timeEstimate && !completed && !activity.optional && (
                                  <span className="text-xs text-ink-muted">· {activity.timeEstimate}</span>
                                )}
                              </div>
                            </div>

                            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-ink-muted flex-shrink-0">
                              <path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Remaining stories not woven into activities */}
          {(() => {
            const usedStoryTitles = new Set(
              mission.activities.map((a) => a.storyBefore).filter((t): t is string => t !== undefined)
            );
            const remainingStories = stories.filter((s) => !usedStoryTitles.has(s.title));
            if (remainingStories.length === 0) return null;
            return (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
                    More stories
                  </h2>
                  <Link href="/stories" className="text-xs text-teal hover:underline">
                    All stories
                  </Link>
                </div>
                <div className="space-y-2">
                  {remainingStories.map((story) => (
                    <Link
                      key={story.id}
                      href={`/stories/${story.id}`}
                      className="card p-4 flex items-center gap-3 hover:shadow-card transition-all"
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-white text-sm"
                        style={{ background: mission.colour }}
                      >
                        📖
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-ink truncate">{story.title}</div>
                        <div className="text-xs text-ink-muted mt-0.5 truncate">{story.teaser}</div>
                      </div>
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-ink-muted flex-shrink-0">
                        <path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })()}
          </>
        )}

        {/* Restart mission — only shown once there's progress to reset */}
        {totalCompleted > 0 && (
          <div className="pt-4 mt-2 border-t border-surface-border">
            {!confirmingRestart ? (
              <button
                onClick={() => setConfirmingRestart(true)}
                className="flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-ink transition-colors"
              >
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M11.5 7a4.5 4.5 0 1 1-1.32-3.18M11.5 1.5V4H9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Restart this mission
              </button>
            ) : (
              <div className="card p-5">
                <p className="text-sm font-medium text-ink mb-1">
                  Restart {mission.title}?
                </p>
                <p className="text-xs text-ink-muted mb-4 leading-relaxed">
                  Every activity opens up again so you can redo it. Your existing
                  journal entries are kept — nothing you&apos;ve written is
                  deleted.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setConfirmingRestart(false)}
                    disabled={restarting}
                    className="btn btn-secondary flex-1 py-2.5 rounded-xl text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={restartMission}
                    disabled={restarting}
                    className="btn btn-primary flex-1 py-2.5 rounded-xl text-sm"
                    style={{ background: mission.colour }}
                  >
                    {restarting ? "Restarting…" : "Yes, restart"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </AppShell>
  );
}

/**
 * Below the mission's card: the optional steps (not on the card, and not
 * counted towards the mission) and the mission's stories, each story saying
 * which step it goes with.
 */
function MissionExtras({
  mission,
  stories,
  completedActivities,
}: {
  mission: Mission;
  stories: StoryPreview[];
  completedActivities: Set<string>;
}) {
  const optional = mission.activities.filter((a) => a.optional);
  const required = mission.activities.filter((a) => !a.optional);
  const goesWith = (title: string) => {
    const i = required.findIndex((a) => a.storyBefore === title);
    return i === -1 ? null : { step: i + 1, title: required[i].title };
  };
  // Stories in step order, the unplaced ones after.
  const ordered = [...stories].sort((x, y) => (goesWith(x.title)?.step ?? 99) - (goesWith(y.title)?.step ?? 99));
  if (optional.length === 0 && ordered.length === 0) return null;

  const arrow = (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-ink-muted flex-shrink-0">
      <path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  return (
    <section aria-labelledby="mission-extras">
      <div className="flex items-baseline justify-between mb-1">
        <h2 id="mission-extras" className="text-xs font-semibold text-ink-muted uppercase tracking-wider">
          Extras
        </h2>
        {ordered.length > 0 && (
          <Link href="/stories" className="text-xs text-teal hover:underline">
            All stories
          </Link>
        )}
      </div>
      <p className="text-xs text-ink-muted leading-relaxed mb-3">
        Optional, and they don&apos;t count towards the mission. Do them when you&apos;re ready, or not at all.
      </p>
      <div className="space-y-2">
        {optional.map((a) => {
          const done = completedActivities.has(a.id);
          return (
            <Link
              key={a.id}
              href={`/missions/${mission.id}/activities/${a.id}`}
              className="card p-4 flex items-center gap-3 hover:shadow-soft transition-all"
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm",
                  done ? "bg-sage text-on-accent" : "bg-surface-muted text-ink-muted border border-surface-border"
                )}
              >
                {done ? (
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M2.5 7L5.5 10L11.5 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <span aria-hidden>{a.interviewQuestions ? "💬" : "✦"}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-ink">{a.title}</div>
                <div className="text-xs text-ink-muted mt-0.5">
                  {a.subtitle}
                  {done && " · done"}
                </div>
              </div>
              {arrow}
            </Link>
          );
        })}
        {ordered.map((story) => {
          const w = goesWith(story.title);
          return (
            <Link
              key={story.id}
              href={`/stories/${story.id}`}
              className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed transition-all hover:border-solid hover:shadow-soft"
              style={{ borderColor: tint(mission.colour, "40"), background: tint(mission.colour, "06") }}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-base"
                style={{ background: mission.colour }}
                aria-hidden
              >
                📖
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold uppercase tracking-widest mb-0.5" style={{ color: mission.colour }}>
                  {w ? `A real story · goes with Step ${w.step}` : "A real story"}
                </div>
                <div className="text-sm font-medium text-ink truncate">{story.title}</div>
                <div className="text-xs text-ink-muted mt-0.5 truncate">{story.teaser}</div>
              </div>
              {arrow}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import { useState, useEffect, useRef, useCallback, useId, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase";
import { cn, parseReflection, tint } from "@/lib/utils";
import {
  TIERS,
  insertText,
  type Tier,
} from "@/lib/scaffold";
import { scaffoldForStep } from "@/lib/missionScaffolds";
import { phaseToTier, ANCHOR_ACTIVITY_IDS, type Phase, type PhaseMeta } from "@/lib/phase";
import type { LifeStage } from "@/lib/lifeStage";
import type { Mission, Activity } from "@/lib/missions";
import { VALUES_WITH_DEFINITIONS, MISSIONS, requiredSteps, requiredDone } from "@/lib/missions";
import {
  splitScaffoldedResponse,
  LEFT_OUT_ANSWER as LEFT_OUT,
  smallStepOf,
  withSmallStep,
  isRetiredEntry,
} from "@/lib/journal";
import { hardOnSelfRecently } from "@/lib/hardOnSelf";
import GentleCheck from "@/components/help/GentleCheck";
import SmallStep from "@/components/SmallStep";
import ListenButton from "@/components/ListenButton";
import ActivityBackLink, { ReturnToWeekButton } from "@/components/ActivityBackLink";
import StoryFilm from "@/components/stories/StoryFilm";
import GetHelpButton from "@/components/help/GetHelpButton";
import SupportCard from "@/components/help/SupportCard";
import AskByLink from "@/components/AskByLink";
import CardRecap from "@/components/CardRecap";
import type { IdentityCard } from "@/lib/identityCard";
import { canAskByLink } from "@/lib/askLink";
import { mentionsCrisis } from "@/lib/help";
import {
  INHERITANCE_GROUPS,
  INHERITANCE_ITEMS,
  PILES,
  SORT_MIN,
  sortToText,
  parseSort,
  itemsIn,
  type SortChoices,
  type Pile,
} from "@/lib/inheritance";
import { storyHasFilm } from "@/components/stories/films";
import {
  scenariosFor,
  scoreAssessment,
  topStrengths,
  strengthName,
  STRENGTH_BY_KEY,
} from "@/lib/strengths";
import type { JournalEntry, Challenge } from "@/types/database";
import { useScrollToTop } from "@/lib/useScrollToTop";
import { resumeDraft } from "@/lib/draftResume";

interface Props {
  mission: Mission;
  activity: Activity;
  userId: string;
  /** The student's Settings choice: send writing to the AI for follow-up questions. */
  aiReflectionsEnabled: boolean;
  isCompleted: boolean;
  existingEntry: JournalEntry | null;
  existingChallenge: Challenge | null;
  pairedStory?: { id: string; title: string; teaser: string; context: string; turning_point: string } | null;
  /** Strengths + values from earlier Mission 1 steps, surfaced in the Mask
      Check ("test your compass") and Identity Letter ("write from it"). */
  compass?: { strengths: string[]; values: string[]; growthEdges: string[]; moralStyle?: string | null } | null;
  /** Saved VIA profile for the strengths assessment: previous ranking + raw
      picks, so a retake pre-fills the user's answers for editing. */
  strengthProfile?: {
    ranking: string[];
    answers: { most: (string | null)[]; least: (string | null)[] } | null;
  } | null;
  /** An earlier entry this step reads back (Activity.recall) */
  recalled?: { label: string; text: string } | null;
  /** Earlier missions' cards (Mission 4's Through-Line) */
  priorCards?: { colour: string; card: IdentityCard }[] | null;
  /** Where the student is, for the hints and sentence starters */
  lifeStage: LifeStage;
  /** The global journey phase — sets the default writing depth (lib/phase.ts). */
  phase: Phase;
}

// ─── Shared: "go deeper" depth control ────────────────────────────────────────
// The phase sets the default writing depth (Phase 1 → tap, 2 → sentence
// starters, 3 → open writing). This is the quiet, optional control that lets a
// student go a level deeper within a single activity without changing their
// phase — the tier is a floor, never a ceiling (see lib/scaffold.ts). `floor` is
// the phase's default tier, so "Simpler" returns there rather than all the way
// down.

const OTHER_OPTION = "__other__";

const TIER_ORDER: Tier[] = ["quick", "extended", "open"];

function GoDeeper({
  tier,
  floor,
  onChange,
}: {
  tier: Tier;
  floor: Tier;
  onChange: (t: Tier) => void;
}) {
  const i = TIER_ORDER.indexOf(tier);
  const canDeeper = i < TIER_ORDER.length - 1;
  const atFloor = tier === floor;
  if (!canDeeper && atFloor) return null;
  return (
    <div className="inline-flex items-center gap-3 text-xs">
      {canDeeper && (
        <button
          type="button"
          onClick={() => onChange(TIER_ORDER[i + 1])}
          className="inline-flex items-center gap-1 font-semibold text-[--teal] hover:underline"
        >
          <span aria-hidden>✎</span>
          {tier === "quick" ? "Add it in my own words" : "Write it fully"}
        </button>
      )}
      {!atFloor && (
        <button
          type="button"
          onClick={() => onChange(floor)}
          className="text-[--ink-muted] hover:underline"
        >
          Simpler
        </button>
      )}
    </div>
  );
}

/**
 * "Stuck? Try this" — angles into the question rather than answers to it,
 * offered at every tier including Open. Keyed by step so it re-collapses when
 * the student moves on.
 */
function StuckHints({ hints }: { hints: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[--teal] hover:underline"
      >
        <span aria-hidden>💡</span>
        {open ? "Hide these" : "Stuck? Try this"}
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5 rounded-xl bg-[--surface-muted] border border-[--border] p-3">
          {hints.map((h) => (
            <li key={h} className="text-xs text-[--ink-muted] leading-relaxed flex gap-2">
              <span className="text-[--ink-faint] flex-shrink-0" aria-hidden>
                —
              </span>
              {h}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Conversational journal flow ──────────────────────────────────────────────

type ConvPhase = "intro" | "q" | "done";

interface CompletedTurn {
  question: string;
  answer: string;
}


// ─── Shared: an earlier answer, read back ─────────────────────────────────────

function RecallCard({ recalled, accent }: { recalled: { label: string; text: string }; accent: string }) {
  return (
    <div className="rounded-2xl p-4 mb-5 bg-white border-2" style={{ borderColor: `${tint(accent, "35")}` }}>
      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: accent }}>
        {recalled.label}
      </div>
      <blockquote className="text-sm text-[--ink] leading-relaxed border-l-2 pl-3 whitespace-pre-line" style={{ borderColor: `${tint(accent, "55")}` }}>
        {recalled.text}
      </blockquote>
    </div>
  );
}

// ─── Shared: sorting what you were handed ─────────────────────────────────────
// Keep / rework / leave for each thing on the list; tapping the chosen pile
// again unsorts it. Anything unsorted doesn't apply. See lib/inheritance.ts.

function InheritanceSort({
  choices,
  customItems,
  accent,
  onChoose,
  onAdd,
  onRemove,
}: {
  choices: SortChoices;
  customItems: string[];
  accent: string;
  onChoose: (item: string, pile: Pile) => void;
  onAdd: (item: string) => void;
  onRemove: (item: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const inputId = useId();

  function add() {
    // ";" separates items in the saved answer, so it can't be part of one.
    const item = draft.replace(/[;\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (item.length < 2) return;
    onAdd(item);
    setDraft("");
  }

  function row(item: string, removable = false) {
    const chosen = choices[item];
    return (
      <div key={item} role="group" aria-label={item} className="py-2.5 first:pt-0 last:pb-0">
        <div className="flex items-start gap-2 mb-2">
          <span className="flex-1 text-sm text-[--ink] leading-snug">{item}</span>
          {removable && (
            <button
              type="button"
              onClick={() => onRemove(item)}
              aria-label={`Remove ${item}`}
              className="text-[--ink-muted] hover:text-[--ink] text-sm leading-none px-1"
            >
              ×
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PILES.map(({ key, label }) => {
            const sel = chosen === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChoose(item, key)}
                aria-pressed={sel}
                className={cn(
                  "py-1.5 rounded-lg border text-xs font-semibold transition-all",
                  sel ? "text-white" : "bg-white text-[--ink-muted] border-[--border] hover:text-[--ink]"
                )}
                style={sel ? { background: accent, borderColor: accent } : undefined}
              >
                {sel && <span aria-hidden className="mr-1">✓</span>}
                {label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div data-animate="3" className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5 text-center">
        {PILES.map(({ key, heading, hint }) => (
          <div key={key} className="rounded-xl bg-white border border-[--border] px-2 py-2">
            <div className="text-xs font-bold text-[--ink]">{heading}</div>
            <div className="text-xs text-[--ink-muted] leading-tight mt-0.5">{hint}</div>
          </div>
        ))}
      </div>
      {INHERITANCE_GROUPS.map((group) => (
        <div key={group.title} className="card p-4">
          <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-wider mb-2.5">
            {group.title}
          </div>
          <div className="divide-y divide-[--border]">{group.items.map((item) => row(item))}</div>
        </div>
      ))}
      <div className="card p-4">
        <label htmlFor={inputId} className="block text-xs font-bold text-[--ink-muted] uppercase tracking-wider mb-2.5">
          Something else you were handed
        </label>
        {customItems.length > 0 && (
          <div className="divide-y divide-[--border] mb-3">{customItems.map((item) => row(item, true))}</div>
        )}
        <div className="flex gap-2">
          <input
            id={inputId}
            type="text"
            className="input text-sm flex-1"
            placeholder="e.g. Always be early"
            value={draft}
            maxLength={60}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <button
            type="button"
            onClick={add}
            disabled={draft.trim().length < 2}
            className="btn btn-secondary px-4 rounded-xl text-sm"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

function ConversationalActivity({
  mission,
  activity,
  userId,
  existingEntry,
  previousResponse,
  pairedStory,
  compass,
  recalled,
  priorCards,
  lifeStage,
  phase,
  aiReflectionsEnabled,
  onComplete,
}: {
  mission: Mission;
  activity: Activity;
  userId: string;
  recalled?: { label: string; text: string } | null;
  /** Earlier missions' cards, for a step that builds on all of them */
  priorCards?: { colour: string; card: IdentityCard }[] | null;
  lifeStage: LifeStage;
  phase: Phase;
  aiReflectionsEnabled: boolean;
  existingEntry: JournalEntry | null;
  /** Latest saved response even when the step isn't marked complete (e.g.
      after a mission restart) — shown as a reference, never auto-filled. */
  previousResponse?: string | null;
  pairedStory?: { id: string; title: string; teaser: string; context: string; turning_point: string } | null;
  compass?: { strengths: string[]; values: string[]; growthEdges: string[]; moralStyle?: string | null } | null;
  onComplete: (response: string) => void;
}) {
  const db = createClient() as any;

  // Questions: use scaffolding steps if available, else single prompt
  const questions =
    activity.scaffoldingSteps && activity.scaffoldingSteps.length > 0
      ? activity.scaffoldingSteps
      : [activity.prompt];

  // Next unlocked activity in this mission, for a "continue" action.
  const currentIdx = mission.activities.findIndex((a) => a.id === activity.id);
  const nextActivity =
    mission.activities.slice(currentIdx + 1).find((a) => !a.locked && !a.optional) || null;

  const [convPhase, setConvPhase] = useState<ConvPhase>(
    existingEntry ? "done" : "intro"
  );
  // The journey phase sets the default writing depth (lib/phase.ts). It's a
  // server prop, identical on server and client, so seeding state with it
  // directly is hydration-safe — no post-mount read needed.
  const floorTier = phaseToTier(phase);
  const [mode, setModeState] = useState<Tier>(floorTier);
  const [qIdx, setQIdx] = useState(0);
  const [turns, setTurns] = useState<CompletedTurn[]>([]);
  const [current, setCurrent] = useState("");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const prevAnswersRef = useRef<string[]>([]);

  // A sort step is answered by sorting, not writing (see lib/inheritance.ts).
  const isSortStep = activity.sortStep === qIdx;
  // Quick tier uses multiple-choice when the current step has options. A sort
  // step's slot in starterOptions is an empty placeholder, never a choice list.
  const stepOptions = activity.starterOptions?.[qIdx];
  const usingStarter = mode === "quick" && !isSortStep && !!stepOptions?.length;
  // Extended offers half-written sentences; "stuck" hints show at every tier.
  const stepScaffold = scaffoldForStep(activity.id, qIdx, activity.starterOptions, lifeStage);
  const [sortChoices, setSortChoices] = useState<SortChoices>({});
  const [customItems, setCustomItems] = useState<string[]>([]);
  const sortedCount = Object.keys(sortChoices).length;
  const canLeaveOut = !!activity.skippableSteps?.includes(qIdx);
  const writingOther = !isSortStep && (!usingStarter || selectedOption === OTHER_OPTION);

  /** Restore the sort from a saved answer; anything off the list is the student's own. */
  function loadSort(text: string) {
    const choices = parseSort(text);
    setSortChoices(choices);
    setCustomItems(Object.keys(choices).filter((item) => !INHERITANCE_ITEMS.includes(item)));
  }

  function changeMode(m: Tier) {
    if (m === mode) return;
    // Per-activity only: not persisted, so each activity opens at the phase's
    // default depth (lib/phase.ts) and "go deeper" is a local choice.
    setModeState(m);
    if (m !== "quick") {
      // Starter picks become editable text the user can extend or replace.
      if (selectedOption && selectedOption !== OTHER_OPTION) {
        setCurrent(selectedOption);
      }
      setSelectedOption(null);
      setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), 100);
    } else {
      // Back to Starter: re-select the matching option, or keep custom text
      // under "Something else" so nothing the user wrote is lost.
      const opts = activity.starterOptions?.[qIdx];
      const trimmed = current.trim();
      if (opts?.includes(trimmed)) {
        setSelectedOption(trimmed);
        setCurrent("");
      } else if (trimmed && opts) {
        setSelectedOption(OTHER_OPTION);
      } else {
        setSelectedOption(null);
      }
    }
  }

  function pickOption(opt: string) {
    setSelectedOption(opt);
    if (opt !== OTHER_OPTION) {
      setCurrent("");
    } else {
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }

  // Build the saved response string from a set of answered turns.
  function buildResponse(allTurns: CompletedTurn[]) {
    return allTurns.length === 1
      ? allTurns[0].answer
      : allTurns
          .map((t, i) => `${i + 1}. ${t.question}\n${t.answer}`)
          .join("\n\n");
  }

  // Shared with the program weeks, which recall these entries back to the
  // student — see src/lib/journal.ts.
  function parsePrevAnswers(saved: string): string[] {
    return splitScaffoldedResponse(saved, questions);
  }

  // When editing, pre-fill a step with the user's previous answer so they can
  // adjust it rather than start from scratch.
  function applyPrefill(idx: number) {
    prefillWith(prevAnswersRef.current[idx] || "", idx);
  }
  /** Puts an answer back on question `idx`: as the chosen option if it is one, else as writing. */
  function prefillWith(prev: string, idx: number) {
    const opts = activity.starterOptions?.[idx];
    if (idx === activity.sortStep) {
      loadSort(prev);
      setSelectedOption(null);
      setCurrent("");
    } else if (prev === LEFT_OUT) {
      setSelectedOption(null);
      setCurrent("");
    } else if (mode === "quick" && opts) {
      if (opts.includes(prev)) {
        setSelectedOption(prev);
        setCurrent("");
      } else if (prev) {
        setSelectedOption(OTHER_OPTION);
        setCurrent(prev);
      } else {
        setSelectedOption(null);
        setCurrent("");
      }
    } else {
      setSelectedOption(null);
      setCurrent(prev);
    }
  }
  const [expandedTurns, setExpandedTurns] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [aiReflection, setAiReflection] = useState<string | null>(
    existingEntry?.ai_reflection || null
  );
  const [reflectionFailed, setReflectionFailed] = useState(false);
  // Set by the on-device phrase check or the AI's concern flag; replaces the
  // follow-up questions with the support card.
  const [supportNeeded, setSupportNeeded] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [existingResponse] = useState(existingEntry?.response || "");
  // Written under questions this step has since replaced (Activity.retiredQuestions):
  // kept as written, but reopening starts fresh and saves a new entry.
  const retiredEntry = isRetiredEntry(existingResponse || previousResponse, activity.retiredQuestions);
  const [freshStart, setFreshStart] = useState(false);
  // The entry as last saved, so the small step can be added to it in place.
  const [latestResponse, setLatestResponse] = useState(existingEntry?.response || "");
  // Set when several recent entries read as hard on the self (lib/hardOnSelf).
  const [hardOnSelf, setHardOnSelf] = useState(false);
  // Year 7–9 open each question's scene with a tap; it closes again on the next question.
  const tapForScenes = lifeStage === "junior";
  const [scenarioOpen, setScenarioOpen] = useState(false);
  useEffect(() => setScenarioOpen(false), [qIdx]);
  const entryIdRef = useRef<string | null>(existingEntry?.id || null);

  // ── Draft persistence ── an activity takes 10-15 minutes; losing answers to
  // an accidental refresh or app switch is unacceptable. Drafts live in
  // localStorage per activity and are cleared on successful save.
  const draftKey = `gw_draft_${mission.id}_${activity.id}`;

  const [storyOpen, setStoryOpen] = useState(false);

  // Make previous answers visible for reference on fresh runs too (post-restart)
  useEffect(() => {
    if (prevAnswersRef.current.length === 0 && previousResponse && !retiredEntry) {
      prevAnswersRef.current = parsePrevAnswers(previousResponse);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (existingEntry) return; // completed activities don't resume drafts
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const d = JSON.parse(raw);
      const hasSort = d.sort && Object.keys(d.sort).length > 0;
      if (Array.isArray(d.turns) && (d.turns.length > 0 || d.current || hasSort)) {
        // A draft left by a failed save already holds the answer to the
        // question it reopens; resumeDraft hands it back instead of keeping it
        // in the answers, so it isn't added twice.
        const r = resumeDraft(d.turns, d.qIdx, questions.length);
        setTurns(r.turns);
        setQIdx(r.qIdx);
        setCurrent(d.current || "");
        if (!d.current && r.pending && r.qIdx !== activity.sortStep) prefillWith(r.pending, r.qIdx);
        if (hasSort) setSortChoices(d.sort);
        if (Array.isArray(d.custom)) setCustomItems(d.custom);
        setRestoredDraft(true);
      }
    } catch {
      // corrupt draft — ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (convPhase !== "q" || editing) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ qIdx, turns, current, sort: sortChoices, custom: customItems, ts: Date.now() })
      );
    } catch {
      // storage full/unavailable — non-fatal
    }
  }, [qIdx, turns, current, sortChoices, customItems, convPhase, editing, draftKey]);

  function clearDraft() {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
  }

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const questionTopRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Every new screen (intro → each question → done) opens at the top, so
  // the student reads it from the start. On a phone the page itself scrolls,
  // so the window is reset as well as the inner scroll area.
  useScrollToTop(`${convPhase}-${qIdx}`, scrollAreaRef);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [current]);

  // Focus the textarea when writing — but never let focusing scroll the page
  // (that was pushing the scenario off the top of the screen).
  useEffect(() => {
    if (convPhase === "q" && writingOther) {
      setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), 200);
    }
  }, [qIdx, convPhase, writingOther]);

  function canSubmitCurrent() {
    if (isSortStep) return sortedCount >= SORT_MIN;
    if (usingStarter) {
      if (selectedOption && selectedOption !== OTHER_OPTION) return true;
      if (selectedOption === OTHER_OPTION) return current.trim().length > 2;
      return false;
    }
    return current.trim().length > 5;
  }

  async function handleNextQuestion() {
    if (!canSubmitCurrent()) return;

    const answer = isSortStep
      ? sortToText(sortChoices)
      : usingStarter && selectedOption !== OTHER_OPTION
        ? selectedOption ?? ""
        : current.trim();
    await advance(answer);
  }

  /** Choosing not to answer is an answer: saved as such, and the step still counts. */
  async function leaveOut() {
    if (!canLeaveOut || submitting) return;
    await advance(LEFT_OUT);
  }

  async function advance(answer: string) {
    // One answer per question: answering a question again replaces its answer.
    const newTurns = [...turns.slice(0, qIdx), { question: questions[qIdx], answer }];
    setCurrent("");
    setSelectedOption(null);
    setTurns(newTurns);

    if (qIdx + 1 < questions.length) {
      const nextIdx = qIdx + 1;
      setQIdx(nextIdx);
      if (editing) applyPrefill(nextIdx);
    } else {
      // All questions answered — build final response and save
      await finalise(newTurns);
    }
  }

  async function finalise(allTurns: CompletedTurn[]) {
    setSubmitting(true);
    setSaveError(null);

    // Editing keeps the small step the student already added.
    // A fresh start (retired questions) doesn't inherit the old entry's small step.
    const finalResponse = withSmallStep(buildResponse(allTurns), freshStart ? "" : smallStepOf(latestResponse));

    let entryId = entryIdRef.current;
    if (entryId) {
      const { error } = await db
        .from("journal_entries")
        .update({ response: finalResponse, updated_at: new Date().toISOString() })
        .eq("id", entryId);
      if (error) {
        setSaveError("Couldn't save your answers — your writing is still here. Check your connection and try again.");
        setSubmitting(false);
        return;
      }
    } else {
      const { data, error } = await db
        .from("journal_entries")
        .insert({
          user_id: userId,
          mission_id: mission.id,
          activity_id: activity.id,
          prompt: activity.prompt,
          response: finalResponse,
          is_milestone: activity.isMilestone || false,
        })
        .select("id")
        .single();
      if (error || !data?.id) {
        setSaveError("Couldn't save your answers — your writing is still here. Check your connection and try again.");
        setSubmitting(false);
        return;
      }
      entryId = data.id;
      entryIdRef.current = data.id;
    }

    // Saved for real — safe to drop the local draft now.
    clearDraft();

    setLatestResponse(finalResponse);
    // The replacement is saved; editing it from here keeps its own small step.
    setFreshStart(false);
    if (mentionsCrisis(finalResponse)) {
      setSupportNeeded(true);
    } else {
      checkHardOnSelf(finalResponse);
    }

    // Request AI reflection async (non-blocking, with a timeout so the done
    // screen never shows an eternal spinner).
    if (sendsToAi && finalResponse.length > 20 && entryId) {
      fetchAiReflection(finalResponse, entryId);
    } else {
      setReflectionFailed(true);
    }

    onComplete(finalResponse);
    setConvPhase("done");
    setSubmitting(false);
  }

  /** Saves the done screen's small step onto the end of this entry. */
  async function saveSmallStep(step: string): Promise<boolean> {
    const next = withSmallStep(latestResponse, step);
    const { error: err } = await db
      .from("journal_entries")
      .update({ response: next, updated_at: new Date().toISOString() })
      .eq("id", entryIdRef.current);
    if (err) return false;
    setLatestResponse(next);
    return true;
  }

  async function checkHardOnSelf(justWritten: string) {
    if (await hardOnSelfRecently(db, userId, justWritten)) setHardOnSelf(true);
  }

  async function fetchAiReflection(text: string, entryId: string) {
    // Hard cap: if nothing has arrived after 25s, stop promising one.
    const timeout = setTimeout(() => setReflectionFailed(true), 25000);
    try {
      const res = await fetch("/api/reflect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, entryId }),
      });
      if (res.ok) {
        const { reflection, concern } = await res.json();
        if (concern) {
          setSupportNeeded(true);
        } else if (reflection) {
          setAiReflection(reflection);
          setReflectionFailed(false);
        } else {
          setReflectionFailed(true);
        }
      } else {
        setReflectionFailed(true);
      }
    } catch {
      setReflectionFailed(true);
    } finally {
      clearTimeout(timeout);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Cmd+Enter or Ctrl+Enter to advance
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleNextQuestion();
    }
  }

  // Reopen a completed activity to revise the answer. entryIdRef still holds
  // the saved entry id, so finalise() will UPDATE it in place rather than
  // create a duplicate. Single-question activities pre-fill the existing text;
  // multi-step ones start fresh (the saved response can't be reliably split).
  function startEdit() {
    const saved = turns.length ? buildResponse(turns) : existingResponse;
    if (retiredEntry && !turns.length) {
      // Old answers don't belong under the new questions. Start blank, and
      // save as a new entry so the old one stays in the Journal as written.
      prevAnswersRef.current = [];
      entryIdRef.current = null;
      setFreshStart(true);
      // The old entry's follow-up questions were about the old answers.
      setAiReflection(null);
      setReflectionFailed(false);
    } else {
      prevAnswersRef.current = parsePrevAnswers(saved);
      setFreshStart(false);
    }
    clearDraft(); // edit sessions start from the saved entry, not a stale draft
    setEditing(true);
    setSaveError(null);
    setTurns([]);
    setQIdx(0);
    applyPrefill(0);
    setConvPhase("q");
  }

  const isLastQuestion = qIdx === questions.length - 1;
  // Writing leaves Groundwork only when the student hasn't turned follow-up
  // questions off and the step isn't one of the never-sent ones.
  const sendsToAi = aiReflectionsEnabled && !activity.keepFromAi;
  const progressPct = Math.round((qIdx / questions.length) * 100);

  // ── Intro ──────────────────────────────────────────────────────────────────
  if (convPhase === "intro") {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--surface-muted)" }}>
        {/* Minimal header */}
        <div className="activity-header">
          <div className="max-w-lg lg:max-w-2xl mx-auto flex items-center gap-3">
            <ActivityBackLink missionId={mission.id} />
            <span className="text-xs font-semibold text-[--ink-muted] tracking-wide truncate">
              {mission.title}
            </span>
            <GetHelpButton variant="inline" />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-8 pb-40" data-animate="1">
            {/* Activity header */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-3">
                <span
                  className="text-xs font-semibold px-2.5 py-1 rounded-full"
                  style={{ background: `${tint(mission.colour, "18")}`, color: mission.colour }}
                >
                  {mission.subtitle} — {mission.title}
                </span>
                {activity.isMilestone && (
                  <span className="text-xs text-[--coral] bg-[rgba(225,29,72,0.08)] px-2.5 py-1 rounded-full font-semibold">
                    ★ Milestone
                  </span>
                )}
              </div>
              <h1
                className="text-[1.75rem] leading-tight text-[--navy] mb-2"
                style={{ fontFamily: "var(--font-display)", fontWeight: 400 }}
              >
                {activity.title}
              </h1>
              {activity.subtitle && (
                <p className="text-sm text-[--ink-muted]">{activity.subtitle}</p>
              )}
              {activity.timeEstimate && (
                <div className="flex items-center gap-1.5 mt-2 text-xs text-[--ink-muted]">
                  <svg aria-hidden="true" width="11" height="11" viewBox="0 0 12 12" fill="none">
                    <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.2" />
                    <path d="M6 3.5V6l2 1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                  </svg>
                  {activity.timeEstimate}
                </div>
              )}
            </div>

            {/* Depth: the phase sets the default; "go deeper" is optional. */}
            {activity.starterOptions && activity.starterOptions.length > 0 && (
              <div className="mb-6 rounded-2xl border border-[--border] bg-white p-4">
                <p className="text-xs text-[--ink-muted] leading-relaxed">
                  {TIERS.find((t) => t.key === mode)?.blurb}
                </p>
                <div className="mt-2">
                  <GoDeeper tier={mode} floor={floorTier} onChange={changeMode} />
                </div>
              </div>
            )}

            {/* Intro text */}
            {activity.intro && (
              <p className="text-[--ink-muted] text-sm leading-relaxed mb-5">
                {activity.intro}
              </p>
            )}

            {/* Inner compass — the user's own signature strengths + chosen
                values, injected wherever a step references them. */}
            {compass && (compass.strengths.length > 0 || compass.values.length > 0) && (
              <div
                className="rounded-2xl p-4 mb-5 bg-white border-2"
                style={{ borderColor: `${tint(mission.colour, "35")}` }}
              >
                <div
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest mb-3"
                  style={{ color: mission.colour }}
                >
                  <span aria-hidden>🧭</span> Your inner compass so far
                </div>
                {compass.strengths.length > 0 && (
                  <div className="mb-3">
                    <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-wider mb-1.5">
                      Your signature strengths
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {compass.strengths.map((st) => (
                        <span
                          key={st}
                          className="px-2.5 py-1 rounded-full text-xs font-semibold text-white"
                          style={{ background: mission.colour }}
                        >
                          {st}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {compass.values.length > 0 && (
                  <div className="mb-3">
                    <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-wider mb-1.5">
                      Your values
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {compass.values.map((v) => (
                        <span
                          key={v}
                          className="px-2.5 py-1 rounded-full text-xs font-semibold border"
                          style={{ color: mission.colour, borderColor: `${tint(mission.colour, "55")}` }}
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {compass.moralStyle && (
                  <div className="mb-3">
                    <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-wider mb-1.5">
                      How you decide
                    </div>
                    <span
                      className="px-2.5 py-1 rounded-full text-xs font-semibold border inline-block capitalize"
                      style={{ color: mission.colour, borderColor: `${tint(mission.colour, "55")}` }}
                    >
                      {compass.moralStyle}-led
                    </span>
                  </div>
                )}
                <p className="text-xs text-[--ink-muted] leading-relaxed">
                  {activity.id === "mask-check"
                    ? "These are the strengths and values you mapped. This step tests them: which ones make it into every room — and which get hidden?"
                    : "Everything you've mapped so far. This step builds directly on it."}
                </p>
              </div>
            )}

            {/* Warm-up */}
            {activity.warmUp && (
              <div className="question-card mb-5">
                <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-widest mb-2">
                  Before you start
                </div>
                <p className="text-[--ink] leading-relaxed">{activity.warmUp}</p>
              </div>
            )}

            {/* An earlier answer this step builds on, read back in the student's own words */}
            {recalled && <RecallCard recalled={recalled} accent={mission.colour} />}

            {/* Earlier missions' cards, for the step that joins them up */}
            {priorCards && <CardRecap cards={priorCards} />}

            {/* A conversation step: the questions to take with you, before the write-up */}
            {activity.interviewQuestions && activity.interviewQuestions.length > 0 && (
              <div
                className="rounded-2xl p-4 mb-5 bg-white border-2"
                style={{ borderColor: `${tint(mission.colour, "35")}` }}
              >
                <div
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest mb-3"
                  style={{ color: mission.colour }}
                >
                  <span aria-hidden>💬</span> Questions you could ask
                </div>
                <ol className="space-y-2 mb-3">
                  {activity.interviewQuestions.map((q, i) => (
                    <li key={q} className="flex gap-2.5 text-sm text-[--ink] leading-relaxed">
                      <span className="text-[--ink-muted] font-semibold flex-shrink-0">{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-[--ink-muted] leading-relaxed">
                  Screenshot these, or just remember one or two. Let them talk and
                  follow whatever&apos;s interesting. Once you&apos;ve had the
                  conversation, come back here and write it up.
                </p>
              </div>
            )}

            {/* Or send the questions as a private link, and read the answers here */}
            {canAskByLink(activity.id) && !!activity.interviewQuestions?.length && (
              <AskByLink
                missionId={mission.id}
                activityId={activity.id}
                questions={activity.interviewQuestions}
                accent={mission.colour}
              />
            )}

            {/* Another way in, so having nobody to ask never means being stuck */}
            {activity.alternative && (
              <div className="rounded-2xl p-4 mb-5 bg-white border border-[--border]">
                <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-widest mb-1.5">
                  Another way to do it
                </div>
                <p className="text-sm text-[--ink] leading-relaxed">{activity.alternative}</p>
              </div>
            )}

            {/* Story — read inline, inside the activity */}
            {pairedStory && (
              <div
                className="rounded-2xl mb-5 overflow-hidden"
                style={{ border: `2px solid ${tint(mission.colour, "45")}`, background: `${tint(mission.colour, "0E")}` }}
              >
                <button
                  type="button"
                  onClick={() => setStoryOpen((v) => !v)}
                  aria-expanded={storyOpen}
                  className="w-full flex items-center gap-3.5 p-4 text-left"
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 text-xl"
                    style={{ background: mission.colour }}
                    aria-hidden
                  >
                    {storyHasFilm(pairedStory.title) ? "▶" : "📖"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div
                      className="text-xs font-bold uppercase tracking-widest mb-0.5"
                      style={{ color: mission.colour }}
                    >
                      {storyHasFilm(pairedStory.title)
                        ? "An animated story · about a minute"
                        : "Based on a real student · 2-min read"}
                    </div>
                    <div className="text-sm font-semibold text-[--ink]">{pairedStory.title}</div>
                    <div className="text-xs text-[--ink-muted] mt-0.5">
                      {storyOpen
                        ? "Someone's been where you're about to go."
                        : storyHasFilm(pairedStory.title)
                          ? "Tap to watch it right here — it sets up this activity."
                          : "Tap to read it right here — it sets up this activity."}
                    </div>
                  </div>
                  <svg
                    width="16" height="16" viewBox="0 0 14 14" fill="none"
                    className={cn("flex-shrink-0 transition-transform", storyOpen && "rotate-90")}
                    style={{ color: mission.colour }} aria-hidden
                  >
                    <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {storyOpen && storyHasFilm(pairedStory.title) && (
                  <div className="px-4 pb-1">
                    <StoryFilm storyId={pairedStory.id} title={pairedStory.title} />
                  </div>
                )}
                {storyOpen && !storyHasFilm(pairedStory.title) && (
                  <div className="px-4 pb-4 space-y-3">
                    <p className="text-sm text-[--ink] leading-relaxed whitespace-pre-line">
                      {pairedStory.context}
                    </p>
                    <div
                      className="rounded-xl px-4 py-3 bg-white border"
                      style={{ borderColor: `${tint(mission.colour, "35")}` }}
                    >
                      <div
                        className="text-xs font-bold uppercase tracking-widest mb-1"
                        style={{ color: mission.colour }}
                      >
                        The turning point
                      </div>
                      <p className="text-sm text-[--ink] leading-relaxed whitespace-pre-line">
                        {pairedStory.turning_point}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* What's coming. Collapsed: the questions come one at a time
                anyway, and listing them all here doubled the reading before
                the first one. Open it to see them in advance. */}
            {questions.length > 1 && (
              <details className="mb-5 px-1">
                <summary className="text-xs text-[--ink-muted] font-medium cursor-pointer">
                  {questions.length} questions, one at a time. See them all
                </summary>
                <ol className="space-y-1.5 mt-2">
                  {questions.map((q, i) => (
                    <li key={i} className="flex gap-2.5 text-xs text-[--ink-muted]">
                      <span
                        className="flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold text-white mt-0.5"
                        style={{ background: mission.colour }}
                      >
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{q}</span>
                    </li>
                  ))}
                </ol>
              </details>
            )}

            {/* Resumed draft notice */}
            {restoredDraft && (
              <div
                role="status"
                className="mb-3 px-4 py-3 rounded-xl border text-sm text-[--ink] leading-relaxed"
                style={{ background: `${tint(mission.colour, "0D")}`, borderColor: `${tint(mission.colour, "25")}` }}
              >
                We saved where you got to last time — you can pick up from
                question {Math.min(qIdx + 1, questions.length)}.
              </div>
            )}

            {/* Begin button */}
            <button
              onClick={() => setConvPhase("q")}
              className="btn btn-primary w-full py-4 text-base rounded-xl mt-2"
              style={{ background: mission.colour }}
            >
              {restoredDraft
                ? "Continue where you left off →"
                : activity.interviewQuestions?.length
                ? "I've done it. Write it up →"
                : usingStarter
                ? "Begin →"
                : questions.length === 1
                ? "Start writing"
                : "Begin →"}
            </button>
            <p className="text-xs text-[--ink-muted] text-center mt-3 leading-relaxed">
              All entries are private. Only you can see this.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Conversation ─────────────────────────────────────────────────────────────
  if (convPhase === "q") {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--surface-muted)" }}>
        {/* Header with progress */}
        <div className="activity-header">
          <div className="max-w-lg lg:max-w-2xl mx-auto">
            <div className="flex items-center gap-3 mb-2">
              <button
                onClick={() => {
                  if (qIdx > 0) {
                    const prevIdx = qIdx - 1;
                    setQIdx(prevIdx);
                    setTurns(turns.slice(0, -1));
                    if (editing) applyPrefill(prevIdx);
                  } else {
                    setConvPhase("intro");
                  }
                }}
                aria-label="Back"
                className="p-1.5 -ml-1.5 rounded-lg text-[--ink-muted] hover:text-[--ink] transition-colors"
              >
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M13 16L7 10l6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <span role="heading" aria-level={1} className="flex-1 text-sm font-medium text-[--ink] truncate">
                {activity.title}
              </span>
              <span className="text-xs text-[--ink-muted] flex-shrink-0">
                {qIdx + 1} of {questions.length}
              </span>
              <GetHelpButton variant="inline" />
            </div>
            {/* Progress bar */}
            <div
              role="progressbar"
              aria-label="Activity progress"
              aria-valuemin={0}
              aria-valuemax={questions.length}
              aria-valuenow={qIdx}
              className="h-1 bg-[--border] rounded-full overflow-hidden"
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%`, background: mission.colour }}
              />
            </div>
            {activity.starterOptions && activity.starterOptions.length > 0 && (
              <div className="flex justify-end mt-2">
                <GoDeeper tier={mode} floor={floorTier} onChange={changeMode} />
              </div>
            )}
          </div>
        </div>

        {/* Scrollable conversation area */}
        <div
          ref={scrollAreaRef}
          className="flex-1 overflow-y-auto"
          style={{ paddingBottom: "calc(9rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="max-w-lg lg:max-w-2xl mx-auto px-4 pt-6 space-y-4">
            {/* Completed turns */}
            {turns.map((turn, i) => (
              <div key={i} className="group">
                <button
                  onClick={() =>
                    setExpandedTurns((prev) => {
                      const next = new Set(prev);
                      next.has(i) ? next.delete(i) : next.add(i);
                      return next;
                    })
                  }
                  className="w-full flex items-start gap-2.5 text-left"
                >
                  <span
                    className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-on-accent mt-0.5"
                    style={{ background: "var(--sage)" }}
                  >
                    ✓
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[--ink-muted] leading-relaxed line-clamp-1">
                      {turn.question}
                    </p>
                    {expandedTurns.has(i) && (
                      <p className="text-sm text-[--ink] leading-relaxed mt-1 whitespace-pre-wrap">
                        {turn.answer}
                      </p>
                    )}
                    {!expandedTurns.has(i) && (
                      <p className="text-sm text-[--ink] leading-relaxed mt-0.5 line-clamp-2 italic">
                        &ldquo;{turn.answer}&rdquo;
                      </p>
                    )}
                  </div>
                  <svg aria-hidden="true"
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    fill="none"
                    className={cn("flex-shrink-0 mt-0.5 text-[--ink-muted] transition-transform", expandedTurns.has(i) && "rotate-180")}
                  >
                    <path d="M3 5l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <div className="mt-3 ml-7 h-px bg-[--border]" />
              </div>
            ))}

            {/* Anchor for scrolling a new question's top into view */}
            <div ref={questionTopRef} style={{ scrollMarginTop: "1rem" }} />

            {/* Scenario setup. Shown above the question so students react to a
                concrete situation rather than introspect from a blank page.
                For Year 7–9 it waits behind a tap: a scene of about fifty words
                before every question doubled what a younger reader had to get
                through, so it's there for anyone who wants an example. */}
            {activity.scenarios?.[qIdx] && (scenarioOpen || !tapForScenes ? (
              <div
                data-animate="1"
                className="rounded-2xl p-4 border"
                style={{
                  background: `${tint(mission.colour, "0D")}`,
                  borderColor: `${tint(mission.colour, "25")}`,
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest"
                    style={{ color: mission.colour }}
                  >
                    <span aria-hidden>✦</span> Picture this
                  </div>
                  <ListenButton targetId={`scenario-${qIdx}`} label="Listen to the scene" />
                </div>
                <p id={`scenario-${qIdx}`} className="text-[--ink] leading-relaxed text-[0.95rem] italic">
                  {activity.scenarios[qIdx]}
                </p>
              </div>
            ) : (
              <button
                type="button"
                data-animate="1"
                onClick={() => setScenarioOpen(true)}
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest px-1"
                style={{ color: mission.colour }}
              >
                <span aria-hidden>✦</span> Picture this: tap for an example
              </button>
            ))}

            {/* Current question */}
            <div data-animate="2" className="question-card">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div
                  className="text-xs font-bold uppercase tracking-widest"
                  style={{ color: mission.colour }}
                >
                  {activity.scenarios?.[qIdx]
                    ? "Now — you"
                    : `Question ${qIdx + 1}`}
                </div>
                <ListenButton targetId={`question-${qIdx}`} label="Listen to the question" />
              </div>
              <h2 id={`question-${qIdx}`} className="text-[--ink] leading-relaxed text-base" style={{ fontFamily: "var(--font-sans)", fontWeight: 400 }}>
                {questions[qIdx]}
              </h2>
              {/* The user's own diagnosed data appears inline with the question */}
              {compass && compass.strengths.length > 0 && (
                <p className="text-xs text-[--ink-muted] mt-2.5 leading-relaxed">
                  <span className="font-semibold" style={{ color: mission.colour }}>
                    Your signature strengths:
                  </span>{" "}
                  {compass.strengths.join(" · ")}
                </p>
              )}
            </div>

            {freshStart && qIdx === 0 && (
              <div className="rounded-xl px-4 py-3 bg-[--surface-muted] border border-[--border] text-sm text-[--ink] leading-relaxed">
                This step&apos;s questions have changed since you last did it, so it
                starts fresh. What you wrote before is still in your Journal.
              </div>
            )}

            {/* Previous answer — shown while editing AND on fresh re-runs, so
                the user can always see what they said last time */}
            {prevAnswersRef.current[qIdx] && !(isSortStep && editing) && (
              <div className="rounded-xl px-4 py-3 bg-[--surface-muted] border border-[--border]">
                <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-widest mb-1">
                  {editing ? "Previously you " + (usingStarter ? "chose" : "wrote") : "Last time you said"}
                </div>
                <p className="text-sm text-[--ink-muted] italic leading-relaxed whitespace-pre-wrap">
                  &ldquo;{prevAnswersRef.current[qIdx]}&rdquo;
                </p>
              </div>
            )}

            {recalled && activity.recall?.step === qIdx && (
              <RecallCard recalled={recalled} accent={mission.colour} />
            )}

            {/* Through-Line: questions 1–3 are each about one mission's card;
                the last one, the thread, has all three. */}
            {priorCards && (
              <CardRecap
                cards={qIdx < 3 ? priorCards.filter(({ card }) => (card.missionId ?? 1) === qIdx + 1) : priorCards}
              />
            )}

            {/* Answers that came back by link, to quote from while writing it up */}
            {canAskByLink(activity.id) && !!activity.interviewQuestions?.length && (
              <AskByLink
                variant="answers"
                missionId={mission.id}
                activityId={activity.id}
                questions={activity.interviewQuestions}
                accent={mission.colour}
              />
            )}

            {/* What you were handed — sorted rather than written */}
            {isSortStep && (
              <InheritanceSort
                choices={sortChoices}
                customItems={customItems}
                accent={mission.colour}
                onChoose={(item, pile) =>
                  setSortChoices((prev) => {
                    const next = { ...prev };
                    if (next[item] === pile) delete next[item];
                    else next[item] = pile;
                    return next;
                  })
                }
                onAdd={(item) => {
                  setCustomItems((prev) => (prev.includes(item) ? prev : [...prev, item]));
                }}
                onRemove={(item) => {
                  setCustomItems((prev) => prev.filter((i) => i !== item));
                  setSortChoices((prev) => {
                    const next = { ...prev };
                    delete next[item];
                    return next;
                  });
                }}
              />
            )}

            {/* The step after the sort works on one thing from it, so show the pile */}
            {activity.sortStep !== undefined && qIdx === activity.sortStep + 1 && (() => {
              const sorted = turns[activity.sortStep]?.answer;
              const rework = itemsIn(sorted, "rework");
              const shown = rework.length ? rework : itemsIn(sorted, "keep");
              if (!shown.length) return null;
              return (
                <div
                  data-animate="3"
                  className="rounded-2xl p-4 bg-white border-2"
                  style={{ borderColor: `${tint(mission.colour, "35")}` }}
                >
                  <div
                    className="text-xs font-bold uppercase tracking-widest mb-2"
                    style={{ color: mission.colour }}
                  >
                    {rework.length ? "You marked these to rework" : "Nothing to rework — here's what you're keeping"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {shown.map((item) => (
                      <span
                        key={item}
                        className="px-2.5 py-1 rounded-full text-xs font-semibold border"
                        style={{ color: mission.colour, borderColor: `${tint(mission.colour, "55")}` }}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                  {!rework.length && (
                    <p className="text-xs text-[--ink-muted] mt-2 leading-relaxed">
                      Pick one of these and say why it&apos;s yours now, not just theirs.
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Starter mode: multiple-choice options */}
            {usingStarter && (
              <div data-animate="3" className="space-y-2">
                {stepOptions!.map((opt) => {
                  const sel = selectedOption === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => pickOption(opt)}
                      aria-pressed={sel}
                      className={cn(
                        "w-full text-left px-4 py-3 rounded-xl border text-sm leading-relaxed transition-all",
                        sel
                          ? "text-white"
                          : "bg-white text-[--ink] border-[--border] hover:border-[rgba(0,0,0,0.18)]"
                      )}
                      style={sel ? { background: mission.colour, borderColor: mission.colour } : undefined}
                    >
                      {/* Selection is marked by a tick as well as by colour. */}
                      {sel && <span aria-hidden className="mr-1.5">✓</span>}
                      {opt}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => pickOption(OTHER_OPTION)}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-xl border border-dashed text-sm transition-all",
                    selectedOption === OTHER_OPTION
                      ? "border-solid text-[--ink]"
                      : "text-[--ink-muted] hover:text-[--ink]"
                  )}
                  style={
                    selectedOption === OTHER_OPTION
                      ? { borderColor: mission.colour, background: `${tint(mission.colour, "0D")}` }
                      : { borderColor: "var(--border)" }
                  }
                >
                  ✎ Something else — let me write it
                </button>
              </div>
            )}

            {/* Extended tier — a half-written sentence to finish. The middle
                rung most students actually need: Quick can be answered without
                thinking, Open assumes you know how to begin. */}
            {mode === "extended" && !!stepScaffold.stems?.length && (
              <div data-animate="3" className="space-y-1.5">
                <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-widest">
                  Start with one of these
                </div>
                {stepScaffold.stems.map((stem) => (
                  <button
                    key={stem}
                    type="button"
                    onClick={() => {
                      setCurrent((c) => insertText(c, stem.trimEnd() + " "));
                      requestAnimationFrame(() => {
                        const el = textareaRef.current;
                        if (!el) return;
                        el.focus();
                        el.setSelectionRange(el.value.length, el.value.length);
                      });
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl border border-[--border] bg-white text-sm leading-relaxed hover:border-[rgba(0,0,0,0.18)] transition-all"
                  >
                    <span className="text-[--ink]">
                      {stem.trimEnd()}
                      <span className="text-[--ink-muted]"> …</span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!!stepScaffold.stuck?.length && (
              <StuckHints key={qIdx} hints={stepScaffold.stuck} />
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        {/* Fixed input bar */}
        <div className="conv-input-bar">
          <div className="max-w-lg lg:max-w-2xl mx-auto">
            {/* Said before the writing is sent, not only on the result: the
                questions are written by AI, and the student can say no. */}
            {isLastQuestion && sendsToAi && !saveError && (
              <p className="text-xs text-[--ink-muted] leading-relaxed mb-2">
                When you finish, AI reads the start of what you wrote and suggests
                three questions. Nobody else sees it.{" "}
                <Link href="/settings" className="underline underline-offset-2 hover:text-[--ink]">
                  Turn this off
                </Link>
              </p>
            )}
            {saveError ? (
              // Save failed — every answer is still in memory (and in the local
              // draft). Offer a retry instead of pretending it worked.
              <div role="alert" className="space-y-2">
                <p className="text-sm text-red-600 leading-relaxed">{saveError}</p>
                <button
                  onClick={() => finalise(turns)}
                  disabled={submitting}
                  className="btn btn-primary w-full py-3 rounded-xl"
                  style={{ background: mission.colour }}
                >
                  {submitting ? "Retrying…" : "Try saving again"}
                </button>
              </div>
            ) : (
              <>
                {writingOther && (
                  <textarea
                    ref={textareaRef}
                    className="conv-textarea mb-2"
                    value={current}
                    onChange={(e) => setCurrent(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Write your answer here…"
                    rows={2}
                  />
                )}
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[--ink-muted] leading-tight">
                      {isSortStep
                        ? sortedCount >= SORT_MIN
                          ? `${sortedCount} sorted. Leave the rest if they don't apply.`
                          : `Sort at least ${SORT_MIN} to go on (${sortedCount} so far)`
                        : writingOther
                          ? ""
                          : "Pick the one that fits you best"}
                    </p>
                    {canLeaveOut && (
                      <button
                        type="button"
                        onClick={leaveOut}
                        disabled={submitting}
                        className="text-xs font-medium text-[--ink-muted] underline underline-offset-2 hover:text-[--ink] mt-1"
                      >
                        Leave this one out
                      </button>
                    )}
                  </div>
                  <button
                    onClick={handleNextQuestion}
                    disabled={!canSubmitCurrent() || submitting}
                    className={cn(
                      "btn py-2.5 px-5 rounded-xl text-sm transition-all",
                      canSubmitCurrent()
                        ? "text-white"
                        : "bg-[--border] text-[--ink-muted] cursor-not-allowed"
                    )}
                    style={canSubmitCurrent() ? { background: mission.colour } : undefined}
                  >
                    {submitting
                      ? "Saving…"
                      : isLastQuestion
                      ? "Finish ✓"
                      : "Next →"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Done phase ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--surface-muted)" }}>
      <div className="activity-header">
        <div className="max-w-lg lg:max-w-2xl mx-auto flex items-center gap-3">
          <ActivityBackLink missionId={mission.id} />
          <span role="heading" aria-level={1} className="text-sm font-medium text-[--ink]">{activity.title}</span>
          <GetHelpButton variant="inline" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-nav">
        <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-8">
          {/* Celebration */}
          <div className="text-center mb-8" data-animate="1">
            <div className="text-4xl mb-4">✓</div>
            <h2
              className="text-2xl text-[--navy] mb-2"
              style={{ fontFamily: "var(--font-display)", fontWeight: 400 }}
            >
              Saved.
            </h2>
            <p className="text-sm text-[--ink-muted]">
              That&apos;s one more thing you know about yourself.
            </p>
          </div>

          {/* Links sent from this step. Answers can arrive after the write-up;
              they show here, and Edit (below) adds them to it. */}
          {canAskByLink(activity.id) && !!activity.interviewQuestions?.length && (
            <AskByLink
              missionId={mission.id}
              activityId={activity.id}
              questions={activity.interviewQuestions}
              accent={mission.colour}
            />
          )}

          {/* Compass check results — the Mask Check tested the strengths and
              values from earlier steps; show them so the Identity Letter has
              a clear purpose. */}
          {compass && activity.id === "mask-check" &&
            (compass.strengths.length > 0 || compass.values.length > 0) && (
            <div
              className="rounded-2xl p-4 mb-5 bg-white border-2"
              style={{ borderColor: `${tint(mission.colour, "35")}` }}
              data-animate="2"
            >
              <div
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest mb-3"
                style={{ color: mission.colour }}
              >
                <span aria-hidden>🧭</span> Compass check: complete
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {compass.strengths.map((st) => (
                  <span
                    key={st}
                    className="px-2.5 py-1 rounded-full text-xs font-semibold text-white"
                    style={{ background: mission.colour }}
                  >
                    {st}
                  </span>
                ))}
                {compass.values.map((v) => (
                  <span
                    key={v}
                    className="px-2.5 py-1 rounded-full text-xs font-semibold border"
                    style={{ color: mission.colour, borderColor: `${tint(mission.colour, "55")}` }}
                  >
                    {v}
                  </span>
                ))}
              </div>
              <p className="text-xs text-[--ink-muted] leading-relaxed">
                These strengths and values are what your masks have been
                protecting. Keep them in sight — the Identity Letter is where
                you finally say them out loud, to the one reader who&apos;s safe.
              </p>
            </div>
          )}

          {/* What you just discovered — closes the loop and hands over to
              the next step */}
          {activity.wrapUp && (
            <div
              className="rounded-2xl p-5 mb-5 text-white"
              style={{ background: mission.colour }}
              data-animate="2"
            >
              <div className="text-xs font-bold uppercase tracking-widest mb-2 opacity-80">
                ✨ What you just discovered
              </div>
              <p className="text-sm leading-relaxed">{activity.wrapUp}</p>
            </div>
          )}

          {/* Summary of turns (when coming from conversation) */}
          {turns.length > 0 && (
            <div className="card p-5 mb-5 space-y-4" data-animate="2">
              {turns.map((turn, i) => (
                <div key={i}>
                  {i > 0 && <div className="h-px bg-[--border] my-4" />}
                  <p className="text-xs text-[--ink-muted] mb-1.5 leading-relaxed">
                    {turn.question}
                  </p>
                  <p className="text-sm text-[--ink] leading-relaxed whitespace-pre-wrap">
                    {turn.answer}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Pre-existing entry (returned to done state) */}
          {turns.length === 0 && existingResponse && (
            <div className="card p-5 mb-5" data-animate="2">
              <p className="text-xs text-[--ink-muted] font-medium mb-2">Your reflection</p>
              {retiredEntry ? (
                // Written under earlier questions: shown with its own questions,
                // never matched up against the current ones.
                <>
                  <p className="text-xs text-[--ink-muted] italic mb-3 leading-relaxed">
                    You wrote this before this step&apos;s questions changed. Tap Edit to
                    answer the new ones; this stays in your Journal either way.
                  </p>
                  <p className="text-sm text-[--ink] leading-relaxed whitespace-pre-wrap">{existingResponse}</p>
                </>
              ) : questions.length > 1 ? (
                <div className="space-y-4">
                  {parsePrevAnswers(existingResponse).map((answer, i) => (
                    <div key={i}>
                      {i > 0 && <div className="h-px bg-[--border] mb-4" />}
                      <p className="text-xs text-[--ink-muted] mb-1.5 leading-relaxed">
                        {questions[i]}
                      </p>
                      <p className="text-sm text-[--ink] leading-relaxed whitespace-pre-wrap">
                        {answer.trim() || "—"}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[--ink] leading-relaxed whitespace-pre-wrap">
                  {existingResponse}
                </p>
              )}
            </div>
          )}

          {hardOnSelf && !supportNeeded && <GentleCheck />}

          {!supportNeeded && entryIdRef.current && (
            <SmallStep
              accent={mission.colour}
              saved={smallStepOf(latestResponse)}
              onSave={saveSmallStep}
              source={{ kind: "activity", key: activity.id, label: activity.title }}
              entryId={entryIdRef.current}
            />
          )}

          {/* Primary continue actions — available immediately, never gated on
              the reflection loading below. */}
          <div className="space-y-3 mb-5" data-animate="3">
            <ReturnToWeekButton />
            {nextActivity ? (
              <Link
                href={`/missions/${mission.id}/activities/${nextActivity.id}`}
                className="btn btn-primary w-full py-3.5 rounded-xl flex items-center justify-center gap-2"
                style={{ background: mission.colour }}
              >
                Next: {nextActivity.title}
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M3 7h8M7.5 3.5L11 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            ) : (() => {
              const nm = MISSIONS.find((m) => m.id === mission.id + 1) || null;
              return nm ? (
                <Link
                  href={`/missions/${nm.id}`}
                  className="btn btn-primary w-full py-3.5 rounded-xl"
                  style={{ background: nm.colour }}
                >
                  Next: Mission {nm.id} — {nm.title} →
                </Link>
              ) : (
                <Link
                  href="/me"
                  className="btn btn-primary w-full py-3.5 rounded-xl"
                  style={{ background: mission.colour }}
                >
                  See everything you&apos;ve discovered →
                </Link>
              );
            })()}
            <div className="flex gap-3">
              <Link
                href={`/missions/${mission.id}`}
                className="btn btn-secondary flex-1 py-2.5 rounded-xl text-sm"
              >
                Mission
              </Link>
              <Link
                href="/dashboard"
                className="btn btn-secondary flex-1 py-2.5 rounded-xl text-sm"
              >
                Dashboard
              </Link>
              <button
                onClick={startEdit}
                className="btn btn-secondary flex-1 py-2.5 rounded-xl text-sm flex items-center justify-center gap-1.5"
              >
                <svg aria-hidden="true" width="13" height="13" viewBox="0 0 14 14" fill="none">
                  <path d="M9.5 2.5l2 2L5 11l-2.5.5L3 9l6.5-6.5z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Edit
              </button>
            </div>
          </div>

          {/* AI reflection — a bonus that loads in the background. The user has
              already been given everything they need to move on above. */}
          {supportNeeded && <SupportCard />}

          {!supportNeeded && aiReflection && (() => {
            const parsed = parseReflection(aiReflection);
            if (!parsed) return null;
            return (
              <div
                className="rounded-2xl p-5 mb-8 border"
                style={{ background: "rgba(46,125,140,0.04)", borderColor: "rgba(46,125,140,0.2)" }}
                data-animate="4"
              >
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className="text-xs font-bold text-[--teal] uppercase tracking-widest">
                    Something to sit with
                  </span>
                  <span className="text-xs text-[--ink-muted]">Suggested by AI</span>
                </div>
                {parsed.type === "tricheck" ? (
                  <div className="space-y-3">
                    {([
                      { label: "What you believe", q: parsed.tricheck.conceptual },
                      { label: "Something to try", q: parsed.tricheck.practical },
                      { label: "Who gets it", q: parsed.tricheck.collective },
                    ] as const).map(({ label, q }) => (
                      <div key={label} className="flex gap-3">
                        <span className="text-xs font-bold text-[--teal]/50 uppercase tracking-wide w-20 flex-shrink-0 pt-0.5 leading-tight">
                          {label}
                        </span>
                        <p className="text-sm text-[--ink] leading-relaxed">{q}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[--ink] leading-relaxed">{parsed.text}</p>
                )}
              </div>
            );
          })()}

          {/* Non-blocking note while the reflection generates — with an honest
              fallback once it fails or times out, so no eternal spinner. */}
          {!supportNeeded && !aiReflection && turns.length > 0 && sendsToAi && (
            <div
              role="status"
              className="rounded-2xl p-4 mb-8 border border-dashed border-[--border] bg-white"
              data-animate="4"
            >
              {reflectionFailed ? (
                <p className="text-xs text-[--ink-muted] leading-relaxed">
                  No reflection this time — but your entry is saved in your
                  journal. ✓
                </p>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded-full border-2 border-[--teal] border-t-transparent animate-spin flex-shrink-0" />
                  <p className="text-xs text-[--ink-muted] leading-relaxed">
                    AI is writing three questions for you — they&apos;ll appear
                    here and in your journal. Feel free to carry on in the meantime.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Values picker ────────────────────────────────────────────────────────────

function ValuesPickerActivity({
  mission,
  activity,
  userId,
  existingEntry,
  phase,
  onComplete,
}: {
  mission: Mission;
  activity: Activity;
  userId: string;
  existingEntry: JournalEntry | null;
  phase: Phase;
  onComplete: (response: string) => void;
}) {
  const db = createClient() as any;
  const entryIdRef = useRef<string | null>(existingEntry?.id || null);

  const [selectedValues, setSelectedValues] = useState<string[]>([]);
  const [valueReasons, setValueReasons] = useState<Record<string, string>>({});
  const [openValue, setOpenValue] = useState<string | null>(null);
  const [blockedValue, setBlockedValue] = useState<string | null>(null);
  const blockedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(!!existingEntry);
  useScrollToTop(submitted);
  // Holds the saved response locally so the summary + edit work even right
  // after a fresh submit (when the existingEntry prop is still null).
  const [savedResponse, setSavedResponse] = useState(existingEntry?.response || "");
  const whyId = useId();
  const [whyExpanded, setWhyExpanded] = useState(false);
  // Phase sets the default depth; seeding from the server prop is hydration-safe.
  const floorTier = phaseToTier(phase);
  const [mode, setModeState] = useState<Tier>(floorTier);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Per-activity only, not persisted — each activity opens at the phase default.
  function changeMode(m: Tier) {
    setModeState(m);
  }

  /**
   * Functional updates rather than reading `selectedValues` from the render
   * closure: two taps inside one React batch would otherwise both see the same
   * array, so the second silently discarded the first. That is precisely what
   * fast tapping on a phone produces, and it looked like a dead button.
   */
  function toggleValue(val: string) {
    setSelectedValues((prev) => {
      if (prev.includes(val)) {
        setValueReasons((r) => {
          const updated = { ...r };
          delete updated[val];
          return updated;
        });
        return prev.filter((v) => v !== val);
      }
      if (prev.length >= (activity.valuesCount || 5)) {
        // Say why nothing happened, rather than leaving a dead-looking button.
        setBlockedValue(val);
        if (blockedTimer.current) clearTimeout(blockedTimer.current);
        blockedTimer.current = setTimeout(() => setBlockedValue(null), 1800);
        return prev;
      }
      return [...prev, val];
    });
  }

  const canSubmit = selectedValues.length === (activity.valuesCount || 5);

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setSaveError(null);

    const finalResponse = selectedValues
      .map((v) => (valueReasons[v] ? `${v}: ${valueReasons[v]}` : v))
      .join("\n");

    const entryId = entryIdRef.current;
    if (entryId) {
      const { error } = await db
        .from("journal_entries")
        .update({ response: finalResponse })
        .eq("id", entryId);
      if (error) {
        setSaveError("Couldn't save your values — check your connection and try again.");
        setSubmitting(false);
        return;
      }
    } else {
      const { data, error } = await db
        .from("journal_entries")
        .insert({
          user_id: userId,
          mission_id: mission.id,
          activity_id: activity.id,
          prompt: activity.prompt,
          response: finalResponse,
          is_milestone: activity.isMilestone || false,
        })
        .select("id")
        .single();
      if (error || !data?.id) {
        setSaveError("Couldn't save your values — check your connection and try again.");
        setSubmitting(false);
        return;
      }
      entryIdRef.current = data.id;
    }

    setSavedResponse(finalResponse);
    onComplete(finalResponse);
    setSubmitted(true);
    setSubmitting(false);
  }

  // Reopen to revise. Re-populate the grid + reasons from the saved entry so
  // the teen edits their existing choices rather than starting over. entryIdRef
  // still holds the id, so handleSubmit updates the same entry.
  function startEdit() {
    const source = savedResponse || existingEntry?.response;
    if (source) {
      const vals: string[] = [];
      const reasons: Record<string, string> = {};
      source.split("\n").forEach((line) => {
        const t = line.trim();
        if (!t) return;
        const idx = t.indexOf(":");
        if (idx === -1) {
          vals.push(t);
          return;
        }
        const v = t.slice(0, idx).trim();
        const r = t.slice(idx + 1).trim();
        if (!v) return;
        vals.push(v);
        if (r && r !== "(no reason given)") reasons[v] = r;
      });
      if (vals.length) {
        setSelectedValues(vals);
        setValueReasons(reasons);
      }
    }
    setSubmitted(false);
  }

  if (submitted) {
    const lines = (savedResponse || existingEntry?.response || "").split("\n").filter(Boolean);
    return (
      <div className="min-h-screen" style={{ background: "var(--surface-muted)" }}>
        <div className="activity-header">
          <div className="max-w-lg lg:max-w-2xl mx-auto flex items-center gap-3">
            <ActivityBackLink missionId={mission.id} />
            <span role="heading" aria-level={1} className="text-sm font-medium text-[--ink]">{activity.title}</span>
            <GetHelpButton variant="inline" />
          </div>
        </div>
        <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-8 pb-nav">
          <div className="text-center mb-8">
            <div className="text-4xl mb-4">✓</div>
            <h2 className="text-2xl text-[--navy] mb-2" style={{ fontFamily: "var(--font-display)", fontWeight: 400 }}>
              Your values are in.
            </h2>
          </div>
          {activity.wrapUp && (
            <div
              className="rounded-2xl p-5 mb-5 text-white"
              style={{ background: mission.colour }}
            >
              <div className="text-xs font-bold uppercase tracking-widest mb-2 opacity-80">
                ✨ What you just discovered
              </div>
              <p className="text-sm leading-relaxed">{activity.wrapUp}</p>
            </div>
          )}
          <div className="card p-5 mb-5 space-y-3">
            {lines.map((line, i) => (
              <div key={i} className="text-sm">
                <span className="font-semibold text-[--navy]">{line.split(":")[0]}</span>
                {line.includes(":") && (
                  <span className="text-[--ink-muted]">{": " + line.split(": ").slice(1).join(": ")}</span>
                )}
              </div>
            ))}
          </div>
          <button
            onClick={startEdit}
            className="w-full flex items-center justify-center gap-2 text-sm font-medium text-[--teal] mb-4 py-2.5 rounded-xl border border-[--border] bg-white hover:bg-[--surface-muted] transition-colors"
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M9.5 2.5l2 2L5 11l-2.5.5L3 9l6.5-6.5z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Edit my values
          </button>
          <ReturnToWeekButton />
          {(() => {
            const idx = mission.activities.findIndex((a) => a.id === activity.id);
            const next = mission.activities.slice(idx + 1).find((a) => !a.locked && !a.optional) || null;
            return next ? (
              <Link
                href={`/missions/${mission.id}/activities/${next.id}`}
                className="btn btn-primary w-full py-3.5 rounded-xl mb-3 flex items-center justify-center gap-2"
                style={{ background: mission.colour }}
              >
                Next: {next.title} →
              </Link>
            ) : null;
          })()}
          <div className="flex gap-3">
            <Link href={`/missions/${mission.id}`} className="btn btn-secondary flex-1 py-3 rounded-xl">Back to mission</Link>
            <Link href="/dashboard" className="btn btn-secondary flex-1 py-3 rounded-xl">Dashboard</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--surface-muted)" }}>
      <div className="activity-header">
        <div className="max-w-lg lg:max-w-2xl mx-auto flex items-center gap-3">
          <ActivityBackLink missionId={mission.id} />
          <span role="heading" aria-level={1} className="flex-1 text-sm font-medium text-[--ink]">{activity.title}</span>
          <span className="text-xs text-[--ink-muted]">
            {selectedValues.length} of {activity.valuesCount || 5}
          </span>
          <GetHelpButton variant="inline" />
        </div>
      </div>

      <div className="max-w-lg lg:max-w-2xl mx-auto px-4 pt-6 pb-nav">
        <div className="card p-5 mb-5">
          <p className="text-[--ink] leading-relaxed">{activity.prompt}</p>
        </div>

        {/* Depth: the phase sets the default; "go deeper" is optional. */}
        <div className="mb-5 rounded-2xl border border-[--border] bg-white p-4">
          <p className="text-xs text-[--ink-muted] leading-relaxed">
            {mode === "quick"
              ? "Just choose your values — that's all you need to do."
              : "Choose your values, then add why each one matters."}
          </p>
          <div className="mt-2">
            <GoDeeper tier={mode} floor={floorTier} onChange={changeMode} />
          </div>
        </div>

        {activity.whyItMatters && (
          <div className="mb-5">
            <button
              type="button"
              aria-expanded={whyExpanded}
              aria-controls={whyId}
              onClick={() => setWhyExpanded((v) => !v)}
              className="flex items-center gap-2 text-xs font-semibold text-[--teal] w-full text-left"
            >
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" className={cn("transition-transform flex-shrink-0", whyExpanded && "rotate-90")}>
                <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              The idea behind this
            </button>
            {whyExpanded && (
              <div id={whyId} className="mt-2 px-4 py-3 rounded-xl text-xs text-[--ink-muted] leading-relaxed" style={{ background: "rgba(46,125,140,0.04)", borderLeft: "2px solid rgba(46,125,140,0.25)" }}>
                {activity.whyItMatters}
              </div>
            )}
          </div>
        )}

        {/* Step 1 — read the scenarios. Presented as reading material (a
            numbered list inside a single card), NOT as selectable options, so
            it's unambiguous that the choosing happens in the grid below. */}
        {activity.scenarios && activity.scenarios.length > 0 && (
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-2 px-0.5">
              <span
                className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white"
                style={{ background: mission.colour }}
              >
                1
              </span>
              <span className="text-sm font-semibold text-[--ink]">
                Read these first
              </span>
            </div>
            <p className="text-xs text-[--ink-muted] mb-3 px-0.5 leading-relaxed">
              You don&apos;t answer these — just read them and notice which ones
              pull at something in you. That pull points to a value.
            </p>
            <div className="card p-4 space-y-3">
              {activity.scenarios.map((s, i) => (
                <div key={i} className="flex gap-3">
                  <span className="text-[--ink-muted] text-sm font-semibold flex-shrink-0">
                    {i + 1}.
                  </span>
                  <p className="text-sm text-[--ink] leading-relaxed">{s}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 2 — choose values */}
        <div className="flex items-center gap-2 mb-3 px-0.5">
          <span
            className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white"
            style={{ background: mission.colour }}
          >
            {activity.scenarios && activity.scenarios.length > 0 ? 2 : 1}
          </span>
          <span className="text-sm font-semibold text-[--ink]">
            Now choose the {activity.valuesCount || 5} that fit you best
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3">
          {(activity.valuesOptions || []).map((val) => {
            const sel = selectedValues.includes(val);
            const atLimit = !sel && selectedValues.length >= (activity.valuesCount || 5);
            const nudging = blockedValue === val;
            const expanded = openValue === val;
            return (
              <div key={val} className="relative">
                <button
                  type="button"
                  onClick={() => toggleValue(val)}
                  aria-pressed={sel}
                  className={cn(
                    "w-full h-full p-3 pr-7 rounded-xl text-sm font-medium border transition-all text-left",
                    nudging && "animate-nudge",
                    sel ? "bg-[--navy] text-white border-[--navy]"
                    : atLimit ? "bg-white text-[--ink-muted] border-[--border] hover:border-[rgba(27,58,92,0.2)]"
                    : "bg-white text-[--ink] border-[--border] hover:border-[rgba(27,58,92,0.3)]"
                  )}
                >
                  {/* Selection is marked by a tick as well as by colour. */}
                  {sel && <span aria-hidden className="mr-1">✓</span>}
                  {val}
                </button>
                {/* Reading a definition must not cost you a selection, and
                    hovering is not available on the phones this runs on. */}
                <button
                  type="button"
                  onClick={() => setOpenValue(expanded ? null : val)}
                  aria-expanded={expanded}
                  aria-label={`What ${val} means`}
                  className={cn(
                    "absolute top-1 right-1 w-6 h-6 rounded-full border",
                    "text-xs font-semibold leading-none",
                    "flex items-center justify-center transition-colors",
                    sel
                      ? "border-white/50 text-white/90 hover:bg-white/20"
                      : "border-[rgba(0,0,0,0.22)] text-[--ink-muted] hover:border-[--navy] hover:text-[--navy]"
                  )}
                >
                  i
                </button>
              </div>
            );
          })}
        </div>

        <div className="min-h-20 mb-4 flex items-start">
          {blockedValue ? (
            <div role="status" className="w-full rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-[--ink]">
              You&apos;ve chosen {activity.valuesCount || 5}. Tap one of them to
              swap it out first.
            </div>
          ) : openValue ? (
            <div className="w-full rounded-xl bg-[rgba(46,125,140,0.05)] border border-[rgba(46,125,140,0.2)] px-4 py-3 text-sm text-[--ink-muted]">
              <span className="font-semibold text-[--ink]">{openValue}: </span>
              {VALUES_WITH_DEFINITIONS[openValue] || ""}
            </div>
          ) : (
            <p className="text-xs text-[--ink-muted] px-1 pt-1">
              Tap a value to select it · tap its <span className="font-medium">i</span> for the definition
            </p>
          )}
        </div>

        {mode !== "quick" && selectedValues.length > 0 && (
          <div className="space-y-4 mb-6">
            <p className="text-sm font-medium text-[--ink]">
              Why does each one matter to you? (optional)
            </p>
            {selectedValues.map((val) => (
              <div key={val}>
                <label className="block text-sm font-medium text-[--navy] mb-1">{val}</label>
                <input
                  type="text"
                  className="input text-sm"
                  placeholder={`What does ${val} mean to you?`}
                  value={valueReasons[val] || ""}
                  onChange={(e) => setValueReasons({ ...valueReasons, [val]: e.target.value })}
                />
              </div>
            ))}
          </div>
        )}

        {saveError && (
          <p role="alert" className="text-sm text-red-600 mb-3 leading-relaxed">
            {saveError}
          </p>
        )}
        <button
          onClick={handleSubmit}
          disabled={!canSubmit || submitting}
          className="btn btn-primary w-full py-4 rounded-xl text-base"
        >
          {submitting ? "Saving…" : saveError ? "Try again" : "Save my values"}
        </button>
      </div>
    </div>
  );
}

// ─── Challenge activity ───────────────────────────────────────────────────────

function ChallengeActivity({
  mission,
  activity,
  userId,
  existingChallenge,
  isCompleted,
  compass,
  recalled,
  onComplete,
}: {
  mission: Mission;
  activity: Activity;
  userId: string;
  existingChallenge: Challenge | null;
  isCompleted: boolean;
  compass?: { strengths: string[]; values: string[]; growthEdges: string[]; moralStyle?: string | null } | null;
  /** An earlier answer the challenge starts from (Mission 2: the tiny step from Step 2) */
  recalled?: { label: string; text: string } | null;
  onComplete: () => void;
}) {
  const db = createClient() as any;

  // Healing: after "Restart this mission" the challenge row survives but the
  // progress row is deleted — and the accept button (the only progress-marking
  // path) is unreachable. If a challenge exists but the step isn't marked
  // complete, mark it on sight so missions can reach 100%.
  useEffect(() => {
    if (existingChallenge && !isCompleted) onComplete();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nextMission = MISSIONS.find((m) => m.id === mission.id + 1) || null;

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(!!existingChallenge);
  const [debrief, setDebrief] = useState(existingChallenge?.debrief_response || "");
  const [debriefDone, setDebriefDone] = useState(!!existingChallenge?.completed_at);
  useScrollToTop(`${submitted}-${debriefDone}`);
  const [debriefSupportNeeded, setDebriefSupportNeeded] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const showDebrief = existingChallenge && !existingChallenge.completed_at;

  async function acceptChallenge() {
    setSubmitting(true);
    setSaveError(null);
    const { error } = await db.from("challenges").insert({
      user_id: userId,
      mission_id: mission.id,
      challenge_text: activity.prompt,
    });
    if (error) {
      setSaveError("Couldn't start your challenge — check your connection and try again.");
      setSubmitting(false);
      return;
    }
    onComplete();
    setSubmitted(true);
    setSubmitting(false);
  }

  async function submitDebrief() {
    if (!existingChallenge?.id || !debrief.trim()) return;
    setSubmitting(true);
    setSaveError(null);
    const { error: challengeErr } = await db.from("challenges").update({
      completed_at: new Date().toISOString(),
      debrief_response: debrief,
    }).eq("id", existingChallenge.id);
    if (challengeErr) {
      setSaveError("Couldn't save your reflection — your writing is still here. Try again.");
      setSubmitting(false);
      return;
    }
    // Journal copy is secondary — the debrief is already stored on the
    // challenge row above, so a failure here shouldn't block the user.
    await db.from("journal_entries").insert({
      user_id: userId,
      mission_id: mission.id,
      activity_id: `${activity.id}-debrief`,
      prompt: "Reflect on your challenge: what happened?",
      response: debrief,
    });
    setDebriefSupportNeeded(mentionsCrisis(debrief));
    setDebriefDone(true);
    setSubmitting(false);
  }

  const header = (
    <div className="activity-header">
      <div className="max-w-lg lg:max-w-2xl mx-auto flex items-center gap-3">
        <ActivityBackLink missionId={mission.id} />
        <span role="heading" aria-level={1} className="text-sm font-medium text-[--ink]">{activity.title}</span>
        <GetHelpButton variant="inline" />
      </div>
    </div>
  );

  if (showDebrief) {
    return (
      <div className="min-h-screen" style={{ background: "var(--surface-muted)" }}>
        {header}
        <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-6 pb-nav">
          {recalled && <RecallCard recalled={recalled} accent={mission.colour} />}
          <div className="card p-5 mb-5 border-l-4" style={{ borderLeftColor: "var(--gold)" }}>
            <p className="text-xs font-semibold text-[--gold-text] mb-2 uppercase tracking-wide">Check in</p>
            <p className="text-[--ink] text-sm leading-relaxed">{existingChallenge?.challenge_text}</p>
          </div>
          {debriefDone ? (
            <div className="text-center py-10">
              <div className="text-4xl mb-4">✓</div>
              <p className="font-medium text-[--navy] mb-6">Reflection saved.</p>
              {debriefSupportNeeded && (
                <div className="text-left">
                  <SupportCard />
                </div>
              )}
              <div className="space-y-3 max-w-xs mx-auto">
                {nextMission ? (
                  <Link
                    href={`/missions/${nextMission.id}`}
                    className="btn btn-primary w-full py-3 rounded-xl"
                    style={{ background: nextMission.colour }}
                  >
                    Next: Mission {nextMission.id} — {nextMission.title} →
                  </Link>
                ) : (
                  <Link href="/me" className="btn btn-primary w-full py-3 rounded-xl">
                    See everything you&apos;ve discovered →
                  </Link>
                )}
                <Link href="/dashboard" className="btn btn-secondary w-full py-3 rounded-xl">
                  Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <>
              <p className="font-medium text-[--ink] mb-1">What happened?</p>
              <p className="text-sm text-[--ink-muted] mb-4">It&apos;s okay if it didn&apos;t go perfectly.</p>
              <textarea
                className="journal-textarea mb-4"
                rows={6}
                value={debrief}
                onChange={(e) => setDebrief(e.target.value)}
                placeholder="Be honest. It's okay if you didn't do it."
              />
              {saveError && (
                <p role="alert" className="text-sm text-red-600 mb-3">{saveError}</p>
              )}
              <button
                onClick={submitDebrief}
                disabled={!debrief.trim() || submitting}
                className="btn btn-primary w-full"
              >
                {submitting ? "Saving…" : saveError ? "Try again" : "Save reflection"}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen" style={{ background: "var(--surface-muted)" }}>
        {header}
        <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-8 pb-nav text-center">
          <div className="text-4xl mb-4">🎯</div>
          <h2 className="text-xl text-[--navy] mb-4" style={{ fontFamily: "var(--font-display)", fontWeight: 400 }}>
            Challenge accepted.
          </h2>
          {recalled && (
            <div className="text-left">
              <RecallCard recalled={recalled} accent={mission.colour} />
            </div>
          )}
          <div className="card p-5 mb-5 text-left">
            <p className="text-sm text-[--ink] leading-relaxed whitespace-pre-line">{activity.prompt}</p>
          </div>
          {activity.wrapUp && (
            <div
              className="rounded-2xl p-5 mb-5 text-left text-white"
              style={{ background: mission.colour }}
            >
              <div className="text-xs font-bold uppercase tracking-widest mb-2 opacity-80">
                ✨ What this step does
              </div>
              <p className="text-sm leading-relaxed">{activity.wrapUp}</p>
            </div>
          )}
          <p className="text-sm text-[--ink-muted] mb-6">Come back in a week to reflect.</p>
          <div className="space-y-3">
            {nextMission ? (
              <Link
                href={`/missions/${nextMission.id}`}
                className="btn btn-primary w-full py-3.5 rounded-xl"
                style={{ background: nextMission.colour }}
              >
                Next: Mission {nextMission.id} — {nextMission.title} →
              </Link>
            ) : (
              <Link href="/me" className="btn btn-primary w-full py-3.5 rounded-xl">
                See everything you&apos;ve discovered →
              </Link>
            )}
            <Link href="/dashboard" className="btn btn-secondary w-full py-3 rounded-xl">
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--surface-muted)" }}>
      {header}
      <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-6 pb-nav">
        {recalled && <RecallCard recalled={recalled} accent={mission.colour} />}
        <div
          className="rounded-2xl p-6 mb-6 text-center"
          style={{ background: "linear-gradient(135deg, #FBBF24, #F59E0B)", color: "#451A03" }}
        >
          <div className="text-3xl mb-3" aria-hidden>🎯</div>
          <p className="text-xl mb-3" style={{ fontFamily: "var(--font-story)", fontWeight: 400, fontStyle: "italic" }}>
            Your challenge this week
          </p>
          <p className="leading-relaxed text-left whitespace-pre-line text-sm font-medium">{activity.prompt}</p>
        </div>
        {/* Growth-edge nudge — one of the user's lower-ranked strengths */}
        {compass && compass.growthEdges.length > 0 && (
          <div
            className="rounded-2xl p-4 mb-5 bg-white border-2"
            style={{ borderColor: `${tint(mission.colour, "35")}` }}
          >
            <div
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest mb-2"
              style={{ color: mission.colour }}
            >
              <span aria-hidden>🌱</span> A growth edge to try
            </div>
            <p className="text-sm text-[--ink] leading-relaxed mb-2">
              Bonus: this week, try leaning on{" "}
              <span className="font-semibold">{compass.growthEdges[0]}</span> — one of
              your lower-ranked strengths. Growth often lives in the ones that don&apos;t
              come naturally yet.
            </p>
            <Link href="/me#boosts" className="text-xs text-[--teal] hover:underline">
              How to build it → your Me page
            </Link>
          </div>
        )}
        <p className="text-sm text-[--ink-muted] text-center mb-6 leading-relaxed">
          Come back in 7 days to reflect on what happened. That&apos;s where the real learning is.
        </p>
        {saveError && (
          <p role="alert" className="text-sm text-red-600 mb-3 text-center">{saveError}</p>
        )}
        <button
          onClick={acceptChallenge}
          disabled={submitting}
          className="btn btn-primary w-full py-4 rounded-xl text-base"
        >
          {submitting ? "Starting…" : saveError ? "Try again" : "Accept this challenge"}
        </button>
      </div>
    </div>
  );
}

// ─── Main exported component ──────────────────────────────────────────────────

// ─── VIA-24 strengths assessment ──────────────────────────────────────────────

function StrengthsAssessmentActivity({
  mission,
  activity,
  userId,
  alreadyDone,
  profile,
  lifeStage,
  onComplete,
}: {
  mission: Mission;
  activity: Activity;
  userId: string;
  alreadyDone: boolean;
  profile?: {
    ranking: string[];
    answers: { most: (string | null)[]; least: (string | null)[] } | null;
  } | null;
  lifeStage: LifeStage;
  onComplete: (response: string) => void;
}) {
  const db = createClient() as any;
  // Scenarios are reworded for the student's life stage (class/friends for
  // juniors, work/uni for leavers). The strength behind each option is the same
  // across ages, so a saved profile and its scoring are unaffected.
  const scenarios = useMemo(() => scenariosFor(lifeStage), [lifeStage]);

  const [phase, setPhase] = useState<"intro" | "q" | "done">(
    alreadyDone ? "done" : "intro"
  );
  const [idx, setIdx] = useState(0);
  // Pre-fill from the saved profile so a retake means editing previous
  // answers, not starting over. A fresh start only happens when there is no
  // saved profile (first run, or after the user resets the mission and the
  // profile is retaken from the intro).
  const [most, setMost] = useState<(string | null)[]>(() =>
    scenarios.map((_, i) => profile?.answers?.most?.[i] ?? null)
  );
  const [least, setLeast] = useState<(string | null)[]>(() =>
    scenarios.map((_, i) => profile?.answers?.least?.[i] ?? null)
  );
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [result, setResult] = useState<string[] | null>(
    profile?.ranking?.length ? profile.ranking : null
  ); // ranking

  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollToTop(`${phase}-${idx}`, scrollRef);

  const cur = scenarios[idx];
  const isLast = idx === scenarios.length - 1;
  const progressPct = Math.round((idx / scenarios.length) * 100);

  // Auto-advance: once both MOST and LEAST are picked, move on by itself after a
  // short beat (long enough to see the taps register). No Next button. The timer
  // is cleared on unmount and before each new schedule so taps can't stack up.
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True between a completing tap and the jump it schedules, so the "keep these"
  // button (for a scenario arrived at already answered) doesn't flash up.
  const [advancing, setAdvancing] = useState(false);
  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);
  useEffect(() => setAdvancing(false), [idx]);

  function scheduleAdvance(
    atIdx: number,
    mostArr: (string | null)[],
    leastArr: (string | null)[]
  ) {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    const last = atIdx === scenarios.length - 1;
    setAdvancing(true);
    advanceTimer.current = setTimeout(() => {
      // The final answer only lives in mostArr/leastArr yet (the setState from
      // this same tap may not have flushed), so hand them straight to finish.
      if (last) finish(mostArr, leastArr);
      else setIdx((i) => (i === atIdx ? i + 1 : i));
    }, 360);
  }

  function choose(kind: "most" | "least", strength: string) {
    // The last answer is being saved; a stray tap mustn't save it twice.
    if (submitting) return;
    // Work out the resulting pick for this scenario synchronously so we can
    // decide whether both slots are now filled.
    let nextMost = most[idx];
    let nextLeast = least[idx];
    if (kind === "most") {
      nextMost = nextMost === strength ? null : strength;
      if (nextLeast === strength) nextLeast = null; // can't be both
    } else {
      nextLeast = nextLeast === strength ? null : strength;
      if (nextMost === strength) nextMost = null;
    }
    const nextMostArr = most.map((v, i) => (i === idx ? nextMost : v));
    const nextLeastArr = least.map((v, i) => (i === idx ? nextLeast : v));
    setMost(nextMostArr);
    setLeast(nextLeastArr);
    if (advanceTimer.current) clearTimeout(advanceTimer.current); // changing a pick cancels a pending jump
    setAdvancing(false);
    if (nextMost && nextLeast) scheduleAdvance(idx, nextMostArr, nextLeastArr);
  }

  async function finish(
    mostArg: (string | null)[] = most,
    leastArg: (string | null)[] = least
  ) {
    setSubmitting(true);
    setSaveError(null);
    const mostKeys = mostArg.filter(Boolean) as string[];
    const leastKeys = leastArg.filter(Boolean) as string[];
    const { scores, ranking } = scoreAssessment(mostKeys, leastKeys);
    const top5 = topStrengths(ranking, 5);

    const basePayload = {
      user_id: userId,
      scores,
      ranking,
      taken_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    let { error } = await db.from("strength_profiles").upsert(
      { ...basePayload, answers: { most: mostArg, least: leastArg } },
      { onConflict: "user_id" }
    );
    // The answers column is a retake-prefill nice-to-have. If the database
    // hasn't been migrated to include it yet, don't block the user's results —
    // save the essential profile without it.
    if (error && /answers/i.test(error.message || "")) {
      ({ error } = await db
        .from("strength_profiles")
        .upsert(basePayload, { onConflict: "user_id" }));
    }
    if (error) {
      setSaveError(
        /find the table|does not exist|schema cache/i.test(error.message || "")
          ? "The strengths database isn't set up yet — this needs a quick fix on our side, not yours."
          : "Couldn't save your results — check your connection and try again."
      );
      setSubmitting(false);
      return;
    }

    // Journal record so the Journal + compass have a human-readable trace.
    const summary = `My top 5 signature strengths: ${top5
      .map((k) => strengthName(k))
      .join(", ")}.`;
    await db.from("journal_entries").insert({
      user_id: userId,
      mission_id: mission.id,
      activity_id: activity.id,
      prompt: "Strengths Mapping — your VIA character strengths",
      response: summary,
      is_milestone: false,
    });

    setResult(ranking);
    setSubmitting(false);
    setPhase("done");
    onComplete(summary);
  }

  // The intro has its own <h1>; elsewhere the header's name is the page heading.
  const header = (label: string, isHeading = false) => (
    <div className="activity-header">
      <div className="max-w-lg lg:max-w-2xl mx-auto flex items-center gap-3">
        <ActivityBackLink missionId={mission.id} />
        <span
          {...(isHeading ? { role: "heading", "aria-level": 1 } : {})}
          className="text-sm font-medium text-[--ink] truncate"
        >
          {label}
        </span>
        <GetHelpButton variant="inline" />
      </div>
    </div>
  );

  // ── Intro ──
  if (phase === "intro") {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--surface-muted)" }}>
        {header(mission.title)}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-8 pb-24" data-animate="1">
            <div className="mb-6">
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: `${tint(mission.colour, "18")}`, color: mission.colour }}
              >
                {mission.subtitle} — {mission.title}
              </span>
              <h1
                className="text-[1.75rem] leading-tight text-[--navy] mt-3 mb-2"
                style={{ fontFamily: "var(--font-display)", fontWeight: 400 }}
              >
                {activity.title}
              </h1>
              <p className="text-sm text-[--ink-muted]">{activity.subtitle}</p>
            </div>
            {activity.intro && (
              <p className="text-[--ink-muted] text-sm leading-relaxed mb-5">{activity.intro}</p>
            )}
            {activity.warmUp && (
              <div className="question-card mb-5">
                <div className="text-xs font-bold text-[--ink-muted] uppercase tracking-widest mb-2">
                  How it works
                </div>
                <p className="text-[--ink] leading-relaxed">{activity.warmUp}</p>
              </div>
            )}
            <button
              onClick={() => setPhase("q")}
              className="btn btn-primary w-full py-4 text-base rounded-xl"
              style={{ background: mission.colour }}
            >
              Start — 18 quick situations →
            </button>
            <p className="text-xs text-[--ink-muted]/70 text-center mt-3 leading-relaxed">
              A quick snapshot, not a test. Private to you.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Done ──
  if (phase === "done") {
    const ranking = result;
    const top5 = ranking ? topStrengths(ranking, 5) : [];
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--surface-muted)" }}>
        {header(activity.title, true)}
        <div className="flex-1 overflow-y-auto pb-nav">
          <div className="max-w-lg lg:max-w-2xl mx-auto px-5 pt-8">
            <div className="text-center mb-6" data-animate="1">
              <div className="text-4xl mb-3" aria-hidden>🧭</div>
              <h2
                className="text-2xl text-[--navy] mb-2"
                style={{ fontFamily: "var(--font-display)", fontWeight: 400 }}
              >
                Your strengths snapshot
              </h2>
              <p className="text-sm text-[--ink-muted]">
                The five that came out on top this time, out of all 24. It&apos;s a
                snapshot from 18 situations rather than a test score: strengths grow
                with use, and yours may look different in a year. Retaking starts
                from your previous answers, so nothing is lost.
              </p>
            </div>

            {top5.length > 0 ? (
              <div className="space-y-2 mb-5" data-animate="2">
                {top5.map((k, i) => {
                  const s = STRENGTH_BY_KEY[k];
                  return (
                    <div
                      key={k}
                      className="card p-4 flex items-center gap-3"
                      style={{ borderLeft: `4px solid ${mission.colour}` }}
                    >
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold text-white"
                        style={{ background: mission.colour }}
                      >
                        {i + 1}
                      </div>
                      <div className="text-xl" aria-hidden>{s?.emoji}</div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-[--ink]">{s?.name}</div>
                        <div className="text-xs text-[--ink-muted] leading-snug">{s?.short}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[--ink-muted] text-center mb-5">
                Your profile is saved.
              </p>
            )}

            <Link
              href="/me"
              className="btn btn-secondary w-full py-3 rounded-xl mb-3 flex items-center justify-center gap-2"
            >
              See all 24, ranked →
            </Link>

            {/* Retake = edit previous answers, never a blank slate */}
            <button
              onClick={() => {
                setSaveError(null);
                setIdx(0);
                setPhase("q");
              }}
              className="w-full flex items-center justify-center gap-2 text-sm font-medium text-[--teal] mb-5 py-2.5 rounded-xl border border-[--border] bg-white hover:bg-[--surface-muted] transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                <path d="M9.5 2.5l2 2L5 11l-2.5.5L3 9l6.5-6.5z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Review &amp; edit my answers
            </button>

            {activity.wrapUp && (
              <div
                className="rounded-2xl p-5 mb-5 text-white"
                style={{ background: mission.colour }}
                data-animate="3"
              >
                <div className="text-xs font-bold uppercase tracking-widest mb-2 opacity-80">
                  ✨ What you just discovered
                </div>
                <p className="text-sm leading-relaxed">{activity.wrapUp}</p>
              </div>
            )}

            <ReturnToWeekButton />
            <div className="flex gap-3 pb-8">
              <Link href={`/missions/${mission.id}`} className="btn btn-secondary flex-1 py-3 rounded-xl">
                Back to mission
              </Link>
              <Link
                href={`/missions/${mission.id}/activities/values-clarifier`}
                className="btn btn-primary flex-1 py-3 rounded-xl"
                style={{ background: "var(--navy)" }}
              >
                Next step →
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Question flow ──
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--surface-muted)" }}>
      <div className="activity-header">
        <div className="max-w-lg lg:max-w-2xl mx-auto">
          <div className="flex items-center gap-3 mb-2">
            <button
              onClick={() => (idx > 0 ? setIdx(idx - 1) : setPhase("intro"))}
              aria-label="Back"
              className="p-1.5 -ml-1.5 rounded-lg text-[--ink-muted] hover:text-[--ink] transition-colors"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M13 16L7 10l6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span role="heading" aria-level={1} className="flex-1 text-sm font-medium text-[--ink] truncate">{activity.title}</span>
            <span className="text-xs text-[--ink-muted] flex-shrink-0">
              {idx + 1} of {scenarios.length}
            </span>
            <GetHelpButton variant="inline" />
          </div>
          <div
            role="progressbar"
            aria-label="Assessment progress"
            aria-valuemin={0}
            aria-valuemax={scenarios.length}
            aria-valuenow={idx}
            className="h-1 bg-[--border] rounded-full overflow-hidden"
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%`, background: mission.colour }}
            />
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto" style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom, 0px))" }}>
        <div className="max-w-lg lg:max-w-2xl mx-auto px-4 pt-6 space-y-4">
          <div
            className="rounded-2xl p-4 border"
            style={{ background: `${tint(mission.colour, "0D")}`, borderColor: `${tint(mission.colour, "25")}` }}
            data-animate="1"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest"
                style={{ color: mission.colour }}
              >
                <span aria-hidden>✦</span> Picture this
              </div>
              <ListenButton targetId={`strength-scene-${idx}`} label="Listen to the scene" />
            </div>
            <p id={`strength-scene-${idx}`} className="text-[--ink] leading-relaxed text-[0.95rem]">{cur.scenario}</p>
          </div>

          <div data-animate="2">
            <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
              <p className="text-xs font-semibold text-[--ink]">Tap the one MOST like you:</p>
              <ListenButton
                text={cur.options.map((o) => o.text).join(". ")}
                label="Listen to the answers"
              />
            </div>
            <div className="space-y-2">
              {cur.options.map((o) => {
                const isMost = most[idx] === o.strength;
                const isLeast = least[idx] === o.strength;
                return (
                  <div key={o.strength} className="flex items-stretch gap-2">
                    <button
                      type="button"
                      onClick={() => choose("most", o.strength)}
                      className={cn(
                        "flex-1 text-left px-4 py-3 rounded-xl border text-sm leading-relaxed transition-all",
                        isMost ? "text-white" : "bg-white text-[--ink] border-[--border] hover:border-[rgba(0,0,0,0.18)]"
                      )}
                      style={isMost ? { background: mission.colour, borderColor: mission.colour } : undefined}
                    >
                      {o.text}
                    </button>
                    <button
                      type="button"
                      onClick={() => choose("least", o.strength)}
                      aria-label={`Least like me: ${o.text}`}
                      title="Least like me"
                      className={cn(
                        "w-11 flex-shrink-0 rounded-xl border text-xs font-semibold transition-all",
                        isLeast
                          ? "bg-[--ink-muted] text-white border-[--ink-muted]"
                          : "bg-white text-[--ink-muted] border-[--border] hover:border-[--ink-muted]"
                      )}
                    >
                      Least
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-[--ink-muted] mt-2 px-0.5 leading-relaxed">
              Then tap <span className="font-semibold">Least</span> on the one that&apos;s least
              like you. Pick both and it moves on by itself.
            </p>
          </div>
        </div>
      </div>

      {/* No Next button — picking both MOST and LEAST advances on its own. This
          bar appears while saving, for save errors, and on a scenario that was
          already answered when the student arrived (a retake pre-fills every
          answer, and Back returns to answered ones), where nothing would
          otherwise move them on without changing an answer. */}
      {(submitting || saveError || (!!most[idx] && !!least[idx] && !advancing)) && (
        <div className="conv-input-bar">
          <div className="max-w-lg lg:max-w-2xl mx-auto">
            {saveError && (
              <p role="alert" className="text-sm text-red-600 mb-2 leading-relaxed">{saveError}</p>
            )}
            {saveError ? (
              <button
                onClick={() => finish()}
                disabled={submitting}
                className="btn w-full py-3 rounded-xl text-sm text-white transition-all"
                style={{ background: mission.colour }}
              >
                {submitting ? "Working out your strengths…" : "Try again"}
              </button>
            ) : submitting ? (
              <p className="text-sm text-center text-[--ink-muted] py-1">
                Working out your strengths…
              </p>
            ) : (
              <button
                onClick={() => (isLast ? finish() : setIdx(idx + 1))}
                className="btn w-full py-3 rounded-xl text-sm text-white transition-all"
                style={{ background: mission.colour }}
              >
                {isLast ? "Keep these and see my strengths →" : "Keep these and continue →"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ActivityClient({
  mission,
  activity,
  userId,
  isCompleted,
  existingEntry,
  existingChallenge,
  pairedStory,
  compass,
  strengthProfile,
  recalled,
  priorCards,
  lifeStage,
  phase,
  aiReflectionsEnabled,
}: Props) {
  const db = createClient() as any;

  const [completed, setCompleted] = useState(isCompleted);

  // Phase 2 asks the student to revisit the identity anchors; saving one while
  // in Phase 2 (or later) records it, which is what unlocks Phase 3 (see
  // lib/phase.ts / lib/phaseServer.ts). Best-effort: a hiccup here never blocks
  // the save, and it's a no-op before the migration adds phase_meta.
  const recordAnchorReview = useCallback(async () => {
    if (phase < 2 || !ANCHOR_ACTIVITY_IDS.includes(activity.id)) return;
    try {
      const { data, error } = await db
        .from("users")
        .select("phase_meta")
        .eq("id", userId)
        .maybeSingle();
      if (error) return; // column not present yet
      const meta: PhaseMeta = (data?.phase_meta as PhaseMeta) ?? {};
      const reviewed = new Set(meta.reviewed ?? []);
      if (reviewed.has(activity.id)) return;
      reviewed.add(activity.id);
      await db
        .from("users")
        .update({ phase_meta: { ...meta, reviewed: Array.from(reviewed) } })
        .eq("id", userId);
    } catch (e) {
      console.error("recordAnchorReview failed:", e);
    }
  }, [db, userId, phase, activity.id]);

  // After any activity type completes, mark mission_progress and advance active_mission if needed
  const markProgress = useCallback(async () => {
    try {
      // onConflict must target the unique(user_id, mission_id, activity_id)
      // constraint — without it the upsert conflicts on the PK and re-completing
      // an activity silently failed, leaving missions stuck at 4/5.
      await db.from("mission_progress").upsert(
        {
          user_id: userId,
          mission_id: mission.id,
          activity_id: activity.id,
        },
        { onConflict: "user_id,mission_id,activity_id", ignoreDuplicates: true }
      );

      // Optional extras (Parts of Who You Are, Culture and Heritage) are
      // recorded like any step but never count towards finishing the
      // mission, so count the required ones by id.
      const totalActivities = requiredSteps(mission).length;
      const { data: doneRows } = await db
        .from("mission_progress")
        .select("activity_id")
        .eq("user_id", userId)
        .eq("mission_id", mission.id);
      const count = doneRows
        ? requiredDone(mission, (doneRows as { activity_id: string }[]).map((r) => r.activity_id))
        : null;
      const nextMissionId = mission.id + 1;
      const nextMissionExists = MISSIONS.some((m) => m.id === nextMissionId);
      if (count !== null && count >= totalActivities && nextMissionExists) {
        await db
          .from("users")
          .update({ active_mission: nextMissionId })
          .eq("id", userId)
          .lt("active_mission", nextMissionId);
      }
    } catch (e) {
      // The journal entry itself saved; a progress-marking hiccup shouldn't
      // break the done screen. The upsert retries next time this activity
      // completes. Logged for diagnosis.
      console.error("markProgress failed:", e);
    }
  }, [db, userId, mission, activity]);

  function handleComplete() {
    markProgress();
    recordAnchorReview();
    setCompleted(true);
  }

  // Locked activities
  if (activity.locked) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--surface-muted)" }}>
        <div className="text-center px-6">
          <div className="text-4xl mb-4">🔒</div>
          <p className="text-[--ink-muted]">This activity is coming soon.</p>
          <Link href={`/missions/${mission.id}`} className="btn btn-secondary mt-4">
            Back to mission
          </Link>
        </div>
      </div>
    );
  }

  // VIA strengths assessment
  if (activity.type === "strengths_assessment") {
    return (
      <StrengthsAssessmentActivity
        mission={mission}
        activity={activity}
        userId={userId}
        alreadyDone={!!strengthProfile?.ranking?.length && completed}
        // After "Restart this mission" (completed=false) the assessment starts
        // from scratch; a plain revisit/retake pre-fills previous answers.
        profile={completed ? strengthProfile : null}
        lifeStage={lifeStage}
        onComplete={() => handleComplete()}
      />
    );
  }

  // Values picker
  if (activity.type === "values_picker") {
    return (
      <ValuesPickerActivity
        mission={mission}
        activity={activity}
        userId={userId}
        existingEntry={completed ? existingEntry : null}
        phase={phase}
        onComplete={() => handleComplete()}
      />
    );
  }

  // Challenge
  if (activity.type === "challenge") {
    return (
      <ChallengeActivity
        mission={mission}
        activity={activity}
        userId={userId}
        existingChallenge={existingChallenge}
        isCompleted={completed}
        compass={compass}
        recalled={recalled}
        onComplete={handleComplete}
      />
    );
  }

  // Journal / milestone_letter → conversational flow
  return (
    <ConversationalActivity
      mission={mission}
      activity={activity}
      userId={userId}
      existingEntry={completed ? existingEntry : null}
      previousResponse={existingEntry?.response ?? null}
      pairedStory={pairedStory}
      compass={compass}
      recalled={recalled}
      priorCards={priorCards}
      lifeStage={lifeStage}
      phase={phase}
      aiReflectionsEnabled={aiReflectionsEnabled}
      onComplete={() => handleComplete()}
    />
  );
}

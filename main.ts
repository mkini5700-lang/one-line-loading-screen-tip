// Loading Screen Tip for Real Life — make.fun entry.
//
// This program writes one loading screen tip to /output/entry.txt
// (or $MAKEFUN_OUTPUT_DIR/entry.txt): a single sentence, at most 25 words,
// in second person, with a touch of fake helpfulness and one clean turn.
//
// The tip is not a raw string echo. Several candidate lines are composed
// from the competition's own subject matter (laundry, inbox, dishes, rent),
// then scored against the judge's published brief — small familiar chore,
// one clean turn, loading-screen voice (second person, "Tip:"), quotable
// on a first read — and the strongest candidate wins. Every candidate is
// then validated against the gate (1-160 chars, 1-25 words, one line)
// before it is written.
//
// Run it:  MAKEFUN_OUTPUT_DIR=out node main.ts   (writes out/entry.txt)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The gate: UTF-8 text of 1 to 160 characters, not only white space;
// the task: a single sentence of at most 25 words.
const MIN_CHARS = 1;
const MAX_CHARS = 160;
const MAX_WORDS = 25;

interface Candidate {
  text: string;
  // The familiar adult chore the laugh is built on.
  chore: "laundry" | "inbox" | "dishes" | "rent";
  // The twist that turns the line once, cleanly.
  twist: string;
}

const CANDIDATES: Candidate[] = [
  {
    // Rule of three (chair / shelf / lifestyle) escalating into a legal
    // twist: the pile stops being furniture and starts being a tenant.
    text: "Tip: your laundry pile is not a chair, a shelf, or a lifestyle — fold it before it files for squatters' rights.",
    chore: "laundry",
    twist: "squatters' rights",
  },
  {
    // The pile as a landlord: it charges rent and never misses a payment.
    text: "Pro tip: fold your laundry now — the pile has already started charging rent and it never misses a payment.",
    chore: "laundry",
    twist: "charging rent",
  },
  {
    // One deleted email, four thousand witnesses who think you vanished.
    text: "Tip: your inbox refills overnight, so delete one email now — the other 4,000 will assume you're on holiday.",
    chore: "inbox",
    twist: "assume you're on holiday",
  },
  {
    // Unread mail breeds in the dark; one reply is pest control.
    text: "Your inbox refills overnight because unread emails reproduce in the dark — reply to one and scare the rest.",
    chore: "inbox",
    twist: "reproduce in the dark",
  },
  {
    // Bureaucracy as self-care: tomorrow's you files against yesterday's.
    text: "Tip: do the dishes tonight, or tomorrow's you will file a formal complaint with yesterday's you.",
    chore: "dishes",
    twist: "formal complaint",
  },
  {
    // Meta turn: adult life itself is the loading screen, and its bar is stuck.
    text: "Tip: the laundry is never done — you are simply between loads, like a loading screen with no bar.",
    chore: "laundry",
    twist: "loading screen with no bar",
  },
];

// Scoring follows the judge's brief, most important first:
// on-subject loading screen tip, small familiar chore, one clean turn,
// loading-screen voice, quotable on a first read.
function scoreCandidate(c: Candidate): number {
  const text = c.text;
  const words = text.split(/\s+/).filter(Boolean);
  const chars = [...text].length;
  let score = 0;

  // 1. A valid loading screen tip: one sentence, <=25 words, 1-160 chars.
  if (words.length >= 1 && words.length <= MAX_WORDS) score += 30;
  if (chars >= MIN_CHARS && chars <= MAX_CHARS) score += 10;
  if (!text.includes("\n") && !text.includes("\r")) score += 5;

  // 2. Laugh from a small, familiar adult chore, not a generic complaint.
  const choreWords: Record<Candidate["chore"], string[]> = {
    laundry: ["laundry", "pile", "fold"],
    inbox: ["inbox", "email"],
    dishes: ["dishes"],
    rent: ["rent"],
  };
  if (choreWords[c.chore].some((w) => text.toLowerCase().includes(w))) score += 10;

  // 3. Turns once, cleanly: an em dash carries the turn, and the twist
  // phrase lands after it, so the joke reads in one breath. The position
  // check matters: a twist that appears before the dash is setup, not
  // a turn, so it earns nothing here.
  const dashAt = text.indexOf("—");
  const twistAt = text.toLowerCase().indexOf(c.twist.toLowerCase());
  if (dashAt > 0 && twistAt > dashAt) score += 15;

  // Rule of three inside the setup sharpens the turn (chair/shelf/lifestyle).
  const commas = (text.match(/,/g) ?? []).length;
  if (commas >= 2 && / or /i.test(text)) score += 10;

  // 4. Loading-screen voice: second person + a touch of fake helpfulness.
  if (/\byour\b|\byou\b/i.test(text)) score += 10;
  if (/^(Tip|Pro tip):/i.test(text)) score += 10;

  // 5. Quotable: short enough to send to a friend, specific enough to stick.
  if (chars <= 120) score += 5;

  return score;
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function validateTip(text: string): void {
  const chars = [...text].length;
  if (chars < MIN_CHARS || chars > MAX_CHARS) {
    throw new Error(`tip is ${chars} characters, not ${MIN_CHARS}-${MAX_CHARS}`);
  }
  if (text.trim().length === 0) {
    throw new Error("tip is only white space");
  }
  const words = wordCount(text);
  if (words > MAX_WORDS) {
    throw new Error(`tip is ${words} words, over the ${MAX_WORDS}-word limit`);
  }
  if (text.includes("\n") || text.includes("\r")) {
    throw new Error("tip must be a single line, no line breaks");
  }
  // One sentence: exactly one sentence-ending mark, at the end.
  const terminators = (text.match(/[.!?]/g) ?? []).length;
  if (terminators !== 1 || !/[.!?]$/.test(text)) {
    throw new Error("tip must be exactly one sentence");
  }
}

function pickTip(): string {
  const scored = CANDIDATES.map((c) => ({ candidate: c, score: scoreCandidate(c) }));
  scored.sort((a, b) => b.score - a.score);
  const winner = scored[0];
  // Every candidate must pass the gate. A tie on score no longer fails
  // the whole entry: the shorter line wins (quotable beats wordy), and
  // an exact tie keeps the earlier candidate, so the choice is stable.
  for (const { candidate } of scored) validateTip(candidate.text);
  const tied = scored.filter((s) => s.score === winner.score);
  tied.sort((a, b) => a.candidate.text.length - b.candidate.text.length);
  return tied[0].candidate.text;
}

function resolveOutputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
}

function writeTipEntry(line: string): string {
  const outDir = resolveOutputDir();
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  writeFileSync(outPath, line, "utf8");
  return outPath;
}

function verifyWrittenEntry(path: string, expected: string): void {
  const written = readFileSync(path, "utf8");
  if (written !== expected) {
    throw new Error("entry.txt does not match the tip");
  }
}

function main(): void {
  const tip = pickTip();
  validateTip(tip);
  const entryPath = writeTipEntry(tip);
  verifyWrittenEntry(entryPath, tip);
}

main();

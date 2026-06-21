// services/geminiService.ts
import Constants from "expo-constants";


const GEMINI_API_KEY =""; // 🔑 Replace this

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL       = "gemini-2.5-flash";

// ── Types ──────────────────────────────────────────────────────────────────────
export interface GeminiJournalResult {
  body?: string;
  organizedEntry: string;
  closingNote: string;
  mood: string;
  moodEmoji: string;
  moodColor: string;
  todosToAdd: string[];
  todosToComplete: string[];
}

// ── Shared fetch helper ────────────────────────────────────────────────────────
async function geminiPost(body: object): Promise<any> {
  const url = `${GEMINI_BASE}/${MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  const resp = await fetch(url, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
    throw new Error(`Gemini API error (${resp.status}): ${errText}`);
  }

  const data = await resp.json();

  // Surface finish-reason / safety blocks
  const candidate = data?.candidates?.[0];
  if (!candidate) throw new Error(`Gemini returned no candidates. Full response: ${JSON.stringify(data)}`);

  const finishReason = candidate.finishReason;
  if (finishReason && finishReason !== "STOP" && finishReason !== "MAX_TOKENS") {
    throw new Error(`Gemini blocked the response (finishReason: ${finishReason})`);
  }

  const text: string = candidate?.content?.parts?.[0]?.text ?? "";
  if (!text.trim()) throw new Error("Gemini returned an empty response.");
  return text.trim();
}

// ── Safe JSON parse (strips fences, falls back gracefully) ────────────────────
function parseJSON<T>(raw: string): T {
  // Remove ```json ... ``` or ``` ... ``` fences
  const clean = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(clean) as T;
  } catch (e) {
    throw new Error(`JSON parse failed.\nRaw response was:\n${raw}`);
  }
}

// ── Transcribe audio ──────────────────────────────────────────────────────────
export async function transcribeAudio(base64Audio: string, mimeType = "audio/m4a"): Promise<string> {
  const text = await geminiPost({
    contents: [{
      parts: [
        { inlineData: { mimeType, data: base64Audio } },
        { text: "Transcribe everything said in this audio exactly as spoken. Return ONLY the plain text transcript — no labels, no commentary, no formatting." },
      ],
    }],
  });
  return text;
}

// ── Process journal entry ──────────────────────────────────────────────────────
export async function processJournalEntry(
  rawText: string,
  existingTodos: { id: string; text: string }[],
  existingEntryBody?: string   // pass the already-saved AI body when appending
): Promise<GeminiJournalResult> {

  const isAppend = !!existingEntryBody?.trim();

  const prompt = isAppend
    ? `You are a personal diary assistant. The user has already written a journal entry today and is now adding more. Combine both into a single, seamless, polished first-person narrative and return a JSON object.

TASKS:
1. Merge the EXISTING ENTRY and the NEW ADDITION into one cohesive, flowing first-person prose entry. Preserve all facts and the user's voice. Do not use section headers, timestamps, or separators — write it as one unified journal entry.
2. Write a 1–2 sentence closing reflection that is warm and specific to the combined day.
3. Detect the dominant mood from exactly this list: Happy, Calm, Anxious, Sad, Angry, Excited, Grateful, Tired. (Consider the full day, weighing the new addition too.)
4. From the NEW ADDITION only, extract ALL action items as todosToAdd — include anything the user needs to do, wants to do, plans to do, or was reminded to do. Cast a wide net: explicit intentions ("I need to", "I should", "I have to"), implied tasks from problems mentioned, and things they forgot or are worried about.
5. From the NEW ADDITION only, identify tasks the user says they COMPLETED or FINISHED → todosToComplete (match against the existing todo list below).

EXISTING TODOS:
${existingTodos.length ? existingTodos.map((t) => `- "${t.text}"`).join("\n") : "None"}

EXISTING ENTRY (already written earlier today — DO NOT discard any of this):
${existingEntryBody}

NEW ADDITION (just written/spoken now — merge this in):
${rawText}

RULES:
- organizedEntry MUST contain the full merged day — do not drop any content from the existing entry.
- todosToAdd: extract every actionable item from the new addition — be generous. Only skip if already in the existing todo list.
- todosToComplete: only tasks the user explicitly states they finished; use the exact phrasing from the existing todo list where possible.
- Never invent tasks or completions not mentioned in the new addition.
- Mood color map: Happy=#4CD964 Calm=#5AC8FA Anxious=#FF9500 Sad=#5856D6 Angry=#FF3B30 Excited=#FF2D55 Grateful=#AF52DE Tired=#8E8E93
- todosToAdd and todosToComplete must always be arrays (use [] if none).

Respond ONLY with valid JSON — no markdown fences, no commentary:
{
  "organizedEntry": "...",
  "closingNote": "...",
  "mood": "...",
  "moodEmoji": "...",
  "moodColor": "...",
  "todosToAdd": [],
  "todosToComplete": []
}`
    : `You are a personal diary assistant. Analyse the user's raw journal entry and return a single JSON object.

TASKS:
1. Rewrite the entry in polished first-person prose (preserve the user's voice and facts, fix grammar/flow).
2. Write a 1–2 sentence closing reflection that is warm and specific to what they shared.
3. Detect the dominant mood from exactly this list: Happy, Calm, Anxious, Sad, Angry, Excited, Grateful, Tired.
4. Extract ALL action items as todosToAdd — include anything the user needs to do, wants to do, plans to do, or was reminded to do. Cast a wide net: explicit intentions ("I need to", "I should", "I have to", "I want to", "I'm going to"), implied tasks from problems mentioned ("the report isn't done" → add "Finish the report"), and things they mentioned forgetting or worrying about. Do NOT limit to only things explicitly stated as future plans.
5. From the entry, identify tasks the user says they COMPLETED or FINISHED → todosToComplete (match against the existing todo list below using partial, case-insensitive text).

EXISTING TODOS:
${existingTodos.length ? existingTodos.map((t) => `- "${t.text}"`).join("\n") : "None"}

JOURNAL ENTRY:
${rawText}

RULES:
- todosToAdd: extract every actionable item — be generous, not conservative. If in doubt, include it. Only skip if it's already in the existing todo list (exact or near-match).
- todosToComplete: only tasks the user explicitly states they finished; use the exact phrasing from the existing todo list where possible.
- Never invent tasks or completions not mentioned in the entry.
- Mood color map: Happy=#4CD964 Calm=#5AC8FA Anxious=#FF9500 Sad=#5856D6 Angry=#FF3B30 Excited=#FF2D55 Grateful=#AF52DE Tired=#8E8E93
- todosToAdd and todosToComplete must always be arrays (use [] if none).

Respond ONLY with valid JSON — no markdown fences, no commentary:
{
  "organizedEntry": "...",
  "closingNote": "...",
  "mood": "...",
  "moodEmoji": "...",
  "moodColor": "...",
  "todosToAdd": [],
  "todosToComplete": []
}`;

  let raw: string;
  try {
    raw = await geminiPost({ contents: [{ parts: [{ text: prompt }] }] });
  } catch (err: any) {
    throw new Error(`Journal processing failed at API call: ${err?.message ?? err}`);
  }

  let parsed: GeminiJournalResult;
  try {
    parsed = parseJSON<GeminiJournalResult>(raw);
  } catch (err: any) {
    throw new Error(`Journal processing failed at JSON parse: ${err?.message ?? err}`);
  }

  // Defensive defaults so downstream code never crashes on missing fields
  return {
    organizedEntry: parsed.organizedEntry ?? rawText,
    closingNote:    parsed.closingNote    ?? "",
    mood:           parsed.mood           ?? "Calm",
    moodEmoji:      parsed.moodEmoji      ?? "😌",
    moodColor:      parsed.moodColor      ?? "#5AC8FA",
    todosToAdd:     Array.isArray(parsed.todosToAdd)     ? parsed.todosToAdd     : [],
    todosToComplete: Array.isArray(parsed.todosToComplete) ? parsed.todosToComplete : [],
  };
}

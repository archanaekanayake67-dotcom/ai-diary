// services/geminiService.ts
import Constants from "expo-constants";


const GEMINI_API_KEY = Constants.expoConfig?.extra?.geminiApiKey ?? ""; // 🔑 Replace this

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
  existingTodos: { id: string; text: string }[]
): Promise<GeminiJournalResult> {

  const prompt = `You are a personal diary assistant. Analyse the user's raw journal entry and return a single JSON object.

TASKS:
1. Rewrite the entry in polished first-person prose (preserve the user's voice and facts, fix grammar/flow).
2. Write a 1–2 sentence closing reflection that is warm and specific to what they shared.
3. Detect the dominant mood from exactly this list: Happy, Calm, Anxious, Sad, Angry, Excited, Grateful, Tired.
4. From the entry, extract NEW tasks the user mentions intending to do → todosToAdd.
5. From the entry, identify tasks the user says they COMPLETED or FINISHED → todosToComplete (match against the existing todo list below using partial, case-insensitive text).

EXISTING TODOS:
${existingTodos.length ? existingTodos.map((t) => `- "${t.text}"`).join("\n") : "None"}

JOURNAL ENTRY:
${rawText}

RULES:
- todosToAdd: only genuinely new tasks not already in the todo list.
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

/**
 * POST /api/reminders/generate
 *
 * Drafts a payment reminder email with Gemini. All facts (amount, due date,
 * days overdue, status) are computed here, server-side, from the stored invoice
 * via `receivables.ts` / `format.ts`, and handed to the model as verified facts.
 * The model only writes prose around them. Its output is checked for the facts
 * appearing verbatim, but mismatches (e.g. a differently formatted date) are
 * returned as non-fatal `warnings` rather than rejecting a valid draft.
 * Error responses carry a `detail` string with the exact failure reason.
 *
 * Model selection: instead of hardcoding a model name, the models available to
 * this API key are discovered with `ai.models.list()` (cached in module memory)
 * and filtered to Gemini text models supporting `generateContent`, preferring
 * Flash models. The client uses the v1beta API: @google/genai defaults to v1,
 * which does not serve `-latest` aliases, JSON-schema output or system
 * instructions for every model.
 */
import { ApiError, GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  buildUserPrompt,
  checkDraft,
  GEMINI_API_VERSION,
  GEMINI_MIN_DEADLINE_MS,
  GEMINI_REQUEST_TIMEOUT_MS,
  GEMINI_TOTAL_BUDGET_MS,
  MAX_CUSTOM_CONTEXT,
  PREFERRED_REMINDER_MODELS,
  REMINDER_RESPONSE_SCHEMA,
  SYSTEM_INSTRUCTION,
} from "@/lib/ai/reminder-prompt";
import { todayInTimeZone } from "@/lib/format";
import { LOCALES, type Locale } from "@/lib/i18n";
import { buildReminderFacts, type ReminderFacts } from "@/lib/reminder-facts";
import { TONES, type Tone } from "@/lib/reminder-templates";
import { effectiveStatus } from "@/lib/receivables";
import { createClient } from "@/lib/supabase/server";

type ErrorCode =
  | "invalid_request"
  | "unauthorized"
  | "not_found"
  | "not_payable"
  | "not_configured"
  | "rate_limited"
  | "generation_failed";

function errorResponse(status: number, error: ErrorCode, facts?: ReminderFacts, detail?: string) {
  return NextResponse.json({ error, ...(detail ? { detail } : {}), ...(facts ? { facts } : {}) }, { status });
}

/** Human-readable failure reason for the client. Never includes the request or API key. */
function describeError(err: unknown): string {
  if (err instanceof ApiError) return `Gemini API error ${err.status}: ${err.message}`;
  if (err instanceof Error) return err.message;
  return String(err);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ValidBody = { invoiceId: string; tone: Tone; language: Locale; customContext?: string; timeZone?: string };

function parseBody(raw: unknown): ValidBody | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.invoiceId !== "string" || !UUID_RE.test(b.invoiceId)) return null;
  if (typeof b.tone !== "string" || !TONES.includes(b.tone as Tone)) return null;
  if (typeof b.language !== "string" || !LOCALES.includes(b.language as Locale)) return null;

  let customContext: string | undefined;
  if (b.customContext !== undefined && b.customContext !== null) {
    if (typeof b.customContext !== "string") return null;
    const trimmed = b.customContext.trim();
    if (trimmed.length > MAX_CUSTOM_CONTEXT) return null;
    customContext = trimmed || undefined;
  }

  let timeZone: string | undefined;
  if (typeof b.timeZone === "string" && b.timeZone.length <= 64) timeZone = b.timeZone;

  return { invoiceId: b.invoiceId, tone: b.tone as Tone, language: b.language as Locale, customContext, timeZone };
}

function parseDraft(text: string | undefined): { subject: string; body: string } | null {
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return null;
    const { subject, body } = parsed as Record<string, unknown>;
    if (typeof subject !== "string" || typeof body !== "string") return null;
    return { subject: subject.replace(/\s+/g, " ").trim(), body: tidyBody(body) };
  } catch {
    return null;
  }
}

/** Unifies line endings, trims trailing spaces and keeps at most one blank line between paragraphs. */
function tidyBody(body: string): string {
  return body
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Logs the full Gemini error (status, message, details) — never the request or API key. */
function logGeminiError(model: string, err: unknown) {
  if (err instanceof ApiError) {
    console.error(`[reminders/generate] Gemini request failed (model=${model}, status=${err.status}): ${err.message}`);
  } else if (err instanceof Error) {
    console.error(`[reminders/generate] Gemini request failed (model=${model}): ${err.name}: ${err.message}`, err.cause ?? "");
  } else {
    console.error(`[reminders/generate] Gemini request failed (model=${model}):`, err);
  }
}

// ---------------------------------------------------------------------------
// Model discovery (cached per API key in module memory)
// ---------------------------------------------------------------------------

const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_MODEL_CANDIDATES = 8;
/** Non-text or special-purpose variants that are unsuitable for drafting an email. */
const EXCLUDED_MODEL_RE = /(embedding|embed|tts|image|imagen|audio|live|native|aqa|vision|veo|robotics|computer-use|-exp\b|-exp-|learnlm|gemma|omni)/i;

let modelCache: { key: string; models: string[]; at: number } | null = null;
let modelListInFlight: { key: string; promise: Promise<string[]> } | null = null;

/** Parses "gemini-2.5-flash" → 2.5 for ordering; unknown versions sort last. */
function modelVersion(name: string): number {
  const m = /^gemini-(\d+(?:\.\d+)?)/.exec(name);
  return m ? Number(m[1]) : 0;
}

/** Preview builds are often overloaded or short-lived; they rank after stable models. */
function isPreviewModel(name: string): boolean {
  return /preview/i.test(name);
}

/**
 * Orders models: PREFERRED_REMINDER_MODELS first (3.x included), then other stable Flash
 * models (newest version first), then other stable models, and only then preview models.
 */
function rankModels(names: string[]): string[] {
  const preferred: readonly string[] = PREFERRED_REMINDER_MODELS;
  const score = (n: string) => {
    const p = preferred.indexOf(n);
    if (p !== -1) return p;
    // Pinned stable revisions of a preferred model ("gemini-2.5-flash-001") rank
    // right behind it; the longest matching prefix wins (flash-lite over flash).
    if (!isPreviewModel(n)) {
      let best = -1;
      preferred.forEach((name, i) => {
        if (n.startsWith(`${name}-`) && (best === -1 || name.length > preferred[best].length)) best = i;
      });
      if (best !== -1) return best + 0.5;
    }
    const base = n.includes("flash") ? 100 : 200;
    // Unversioned / unusual families (no "gemini-<n>" prefix) are a last resort.
    const unknown = modelVersion(n) === 0 ? 500 : 0;
    return (isPreviewModel(n) ? base + 1000 : base) + unknown;
  };
  return [...names].sort((a, b) => {
    const s = score(a) - score(b);
    if (s !== 0) return s;
    const preview = Number(/preview/i.test(a)) - Number(/preview/i.test(b));
    if (preview !== 0) return preview;
    const v = modelVersion(b) - modelVersion(a);
    if (v !== 0) return v;
    return a.localeCompare(b);
  });
}

async function fetchGenerateContentModels(ai: GoogleGenAI): Promise<string[]> {
  const found: string[] = [];
  const pager = await ai.models.list({ config: { pageSize: 100 } });
  for await (const model of pager) {
    const name = model.name?.replace(/^models\//, "");
    if (!name || !name.startsWith("gemini-")) continue;
    if (!model.supportedActions?.includes("generateContent")) continue;
    if (EXCLUDED_MODEL_RE.test(name)) continue;
    // Skip moving aliases; pinned names behave predictably across API versions.
    if (name.endsWith("-latest")) continue;
    found.push(name);
  }
  return rankModels(found);
}

/**
 * Returns the ranked `generateContent` Gemini models for this API key.
 * Results are cached for MODEL_CACHE_TTL_MS; concurrent callers share one request.
 */
async function getAvailableModels(ai: GoogleGenAI, apiKey: string): Promise<string[]> {
  if (modelCache && modelCache.key === apiKey && Date.now() - modelCache.at < MODEL_CACHE_TTL_MS) {
    return modelCache.models;
  }
  if (modelListInFlight && modelListInFlight.key === apiKey) return modelListInFlight.promise;

  const promise = fetchGenerateContentModels(ai)
    .then((models) => {
      if (models.length) modelCache = { key: apiKey, models, at: Date.now() };
      console.info(`[reminders/generate] ${models.length} generateContent models available (${GEMINI_API_VERSION}): ${models.slice(0, 5).join(", ")}${models.length > 5 ? ", …" : ""}`);
      return models;
    })
    .finally(() => {
      if (modelListInFlight?.promise === promise) modelListInFlight = null;
    });
  modelListInFlight = { key: apiKey, promise };
  return promise;
}

/** True for client-side aborts/timeouts raised by the SDK or fetch (AbortSignal.timeout, undici). */
function isTimeoutError(err: unknown): boolean {
  if (err instanceof ApiError) return err.status === 408 || err.status === 504;
  if (!(err instanceof Error)) return false;
  return (
    /^(AbortError|TimeoutError|RequestTimeoutError)$/.test(err.name) ||
    /timed? ?out|aborted|timeout/i.test(err.message)
  );
}

/** Errors after which the next candidate model should be tried. */
function isRetryableOnNextModel(err: unknown): boolean {
  if (isTimeoutError(err)) return true;
  return err instanceof ApiError && [404, 429, 500, 503, 504].includes(err.status);
}

function invalidateModelCache() {
  modelCache = null;
}

/** Generation limits per model family. Only 2.5 Flash models accept a zero thinking budget. */
function generationLimits(model: string) {
  if (/^gemini-2\.5-flash/.test(model)) return { maxOutputTokens: 1024, thinkingConfig: { thinkingBudget: 0 } };
  if (/^gemini-(1\.5|2\.0)/.test(model)) return { maxOutputTokens: 1024 };
  // Newer or thinking-by-default models (e.g. 2.5 Pro, 3.x): leave room for thinking tokens.
  return { maxOutputTokens: 4096 };
}

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return errorResponse(400, "invalid_request");
  }
  const input = parseBody(raw);
  if (!input) return errorResponse(400, "invalid_request");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResponse(401, "unauthorized");

  const { data: invoice, error: dbError } = await supabase
    .from("invoices")
    .select("invoice_number, amount, currency, due_date, status, customer:customers(company_name, contact_name)")
    .eq("id", input.invoiceId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (dbError) return errorResponse(500, "generation_failed", undefined, `Database error: ${dbError.message}`);
  if (!invoice) return errorResponse(404, "not_found");

  // Deterministic facts — the single source of truth for numbers and dates.
  const today = todayInTimeZone(input.timeZone);
  const typed = invoice as unknown as Parameters<typeof buildReminderFacts>[0];
  const status = effectiveStatus(typed, today);
  if (status !== "pending" && status !== "overdue") return errorResponse(409, "not_payable");
  const facts = buildReminderFacts(typed, input.language, today);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return errorResponse(503, "not_configured", facts, "GEMINI_API_KEY is not set on the server.");

  const startedAt = Date.now();
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: GEMINI_API_VERSION, timeout: GEMINI_REQUEST_TIMEOUT_MS },
  });
  const contents = buildUserPrompt(facts, input.tone, input.language, input.customContext);

  // Discover models available to this key. If listing fails for a reason other
  // than auth/quota, fall back to the static preference list.
  let candidates: string[];
  try {
    candidates = await getAvailableModels(ai, apiKey);
  } catch (err) {
    logGeminiError("models.list", err);
    // Auth/permission problems are reported; timeouts and 5xx fall back to the static list.
    if (err instanceof ApiError && !isRetryableOnNextModel(err)) {
      const detail = `Could not list Gemini models: ${describeError(err)}`;
      if (err.status === 429) return errorResponse(429, "rate_limited", facts, detail);
      return errorResponse(502, "generation_failed", facts, detail);
    }
    candidates = [];
  }
  if (!candidates.length) {
    console.warn("[reminders/generate] Model discovery returned nothing; using static preference list.");
    candidates = [...PREFERRED_REMINDER_MODELS];
  }
  candidates = candidates.slice(0, MAX_MODEL_CANDIDATES);

  // Try candidates in order. 404 / 429 / 5xx / timeouts move on to the next model;
  // the whole loop stays within GEMINI_TOTAL_BUDGET_MS.
  let lastDetail = "No response from Gemini.";
  let lastStatus = 502;
  let budgetExceeded = false;
  for (const model of candidates) {
    let tryNext = false;
    // One retry per model only if the response is empty or not valid JSON.
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = GEMINI_TOTAL_BUDGET_MS - (Date.now() - startedAt);
      // Gemini rejects deadlines under 10 s, so stop instead of sending one.
      if (remaining < GEMINI_MIN_DEADLINE_MS) {
        budgetExceeded = true;
        break;
      }
      const deadline = Math.max(GEMINI_MIN_DEADLINE_MS, Math.min(GEMINI_REQUEST_TIMEOUT_MS, remaining));
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseJsonSchema: REMINDER_RESPONSE_SCHEMA,
            temperature: attempt === 0 ? 0.7 : 0.3,
            ...generationLimits(model),
            // Capped by the remaining budget, but never below Gemini's 10 s minimum deadline.
            httpOptions: { timeout: deadline },
          },
        });
        const draft = parseDraft(response.text);
        if (draft && draft.subject && draft.body) {
          console.info(`[reminders/generate] Draft generated with ${model} (${GEMINI_API_VERSION}).`);
          // Non-fatal: formatting differences (dates, currency) should not discard a valid draft.
          const warnings = checkDraft(draft, facts);
          if (warnings.length) {
            console.warn(`[reminders/generate] ${model} draft fact-check warnings: ${warnings.join(", ")}`);
          }
          return NextResponse.json({ subject: draft.subject, body: draft.body, facts, model, warnings });
        }
        const finish = response.candidates?.[0]?.finishReason;
        lastDetail = `${model} returned an empty or unparseable response${finish ? ` (finishReason: ${finish})` : ""}.`;
        console.warn(`[reminders/generate] ${lastDetail} (attempt ${attempt + 1})`);
      } catch (err) {
        logGeminiError(model, err);
        const timedOut = isTimeoutError(err);
        lastDetail = timedOut
          ? `Gemini did not respond within ${Math.round(deadline / 1000)} s (model: ${model}).`
          : `${describeError(err)} (model: ${model})`;
        if (isRetryableOnNextModel(err)) {
          // The cached list is stale or the model is unsupported here; re-discover next request.
          if (err instanceof ApiError && err.status === 404) invalidateModelCache();
          lastStatus = err instanceof ApiError && err.status === 429 ? 429 : timedOut ? 504 : 502;
          console.warn(`[reminders/generate] ${model} failed (${timedOut ? "timeout" : (err as ApiError).status}); trying next candidate.`);
          tryNext = true;
          break; // next model
        }
        return errorResponse(502, "generation_failed", facts, lastDetail);
      }
    }
    if (budgetExceeded) {
      lastDetail = `Gemini time budget of ${GEMINI_TOTAL_BUDGET_MS / 1000} s exhausted. Last error: ${lastDetail}`;
      break;
    }
    // Empty/unparseable output on both attempts ends the loop; errors above move on.
    if (!tryNext) break;
  }

  if (lastStatus === 429) return errorResponse(429, "rate_limited", facts, lastDetail);
  return errorResponse(lastStatus === 504 ? 504 : 502, "generation_failed", facts, lastDetail);
}

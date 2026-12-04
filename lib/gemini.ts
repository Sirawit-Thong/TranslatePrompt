import {
  buildSystemInstruction,
  buildTranslateSystemInstruction,
  cleanGeminiOutput,
  cleanPlainText,
  type PromptMode,
} from "./prompt";

export type GeminiContent = {
  role: "user" | "model";
  parts: Array<{ text: string }>;
};

/** One previous turn kept in browser storage and replayed to Gemini. */
export type ChatTurn = {
  role: "user" | "model";
  text: string;
};

/**
 * Builds the Gemini `contents` array from recent chat history plus the new
 * user message. Gemini requires alternating roles starting with `user`, so
 * same-role turns are merged and any leading `model` turns are dropped.
 */
export function buildContents(
  history: ChatTurn[],
  input: string,
  limit = 20,
): GeminiContent[] {
  const currentTurn: ChatTurn = { role: "user", text: input };
  const turns: ChatTurn[] = [
    ...history.filter((item) => item.text.trim()),
    currentTurn,
  ].slice(-Math.max(1, limit));

  const merged: ChatTurn[] = [];
  for (const turn of turns) {
    const previous = merged[merged.length - 1];
    if (previous && previous.role === turn.role) {
      previous.text = `${previous.text.trim()}\n\n${turn.text.trim()}`;
    } else {
      merged.push({ role: turn.role, text: turn.text.trim() });
    }
  }

  while (merged.length > 0 && merged[0].role !== "user") merged.shift();
  if (merged.length === 0) {
    return [{ role: "user", parts: [{ text: input }] }];
  }
  return merged.map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));
}

export type AvailableModel = {
  id: string;
  displayName: string;
  description: string;
};

/** โมเดลหลักที่ใช้กับทุกคำสั่ง ตามการตั้งค่าของระบบ */
export const DEFAULT_MODEL = "gemini-2.5-flash";

/** โมเดลสำรองที่ใช้อัตโนมัติเมื่อโมเดลหลักขัดข้อง */
export const FALLBACK_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-3.6-flash",
  "gemini-3.1-flash-lite",
] as const;

/** รายการสำรองเมื่อโหลดรายการโมเดลจากบัญชีไม่สำเร็จ */
export const FREE_MODELS: AvailableModel[] = [
  {
    id: DEFAULT_MODEL,
    displayName: "Gemini 2.5 Flash",
    description: "โมเดลหลัก · ปิด thinking เพื่อความเร็ว",
  },
  {
    id: FALLBACK_MODELS[0],
    displayName: "Gemini 2.5 Flash-Lite",
    description: "สำรองอัตโนมัติ · เร็ว",
  },
  {
    id: FALLBACK_MODELS[1],
    displayName: "Gemini 2.0 Flash",
    description: "สำรองอัตโนมัติ · free tier ทั่วไป",
  },
  {
    id: FALLBACK_MODELS[2],
    displayName: "Gemini 3.6 Flash",
    description: "สำรองอัตโนมัติ · มี free tier",
  },
  {
    id: FALLBACK_MODELS[3],
    displayName: "Gemini 3.1 Flash-Lite",
    description: "สำรองอัตโนมัติ · เร็ว",
  },
];

export type GeminiModel = string;
export type GeminiErrorCode =
  | "invalid-key"
  | "model-unavailable"
  | "permission"
  | "quota"
  | "high-demand"
  | "network"
  | "abort"
  | "unknown";

export type AvailableModelPayload = {
  models?: Array<{
    name?: string;
    displayName?: string;
    description?: string;
    supportedGenerationMethods?: string[];
  }>;
  nextPageToken?: string;
};

type GeminiPayload = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  error?: { message?: string; status?: string };
};

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code: GeminiErrorCode = "unknown",
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

function isTextGenerationModel(model: NonNullable<AvailableModelPayload["models"]>[number]) {
  const id = model.name?.replace(/^models\//, "") ?? "";
  if (!id.startsWith("gemini-")) return false;
  if (!model.supportedGenerationMethods?.includes("generateContent")) return false;
  return !/image|tts|live|embed|veo|imagen|robotics|aqa/i.test(id);
}

/** ดึงรายการโมเดลที่บัญชีนี้เรียกใช้ได้จริง */
export async function fetchAvailableModels(
  apiKey: string,
  signal?: AbortSignal,
): Promise<AvailableModel[]> {
  const found: AvailableModel[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 3; page += 1) {
    const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
    url.searchParams.set("pageSize", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    let response: Response;
    try {
      response = await fetch(url.toString(), {
        headers: { "x-goog-api-key": apiKey.trim() },
        signal,
        cache: "no-store",
      });
    } catch (error) {
      if (isAbort(error)) throw new GeminiError("ยกเลิกการโหลดรายการโมเดลแล้ว", undefined, "abort");
      throw new GeminiError("ไม่สามารถโหลดรายการโมเดลจาก Gemini ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต", undefined, "network");
    }

    if (!response.ok) {
      throw new GeminiError(
        `โหลดรายการโมเดลไม่สำเร็จ (status ${response.status})`,
        response.status,
      );
    }

    const data = (await response.json().catch(() => ({}))) as AvailableModelPayload;
    for (const model of data.models ?? []) {
      if (!isTextGenerationModel(model)) continue;
      const id = model.name!.replace(/^models\//, "");
      found.push({
        id,
        displayName: model.displayName || id,
        description: (model.description ?? "").replace(/\s+/g, " ").trim(),
      });
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  const seen = new Set<string>();
  const unique: AvailableModel[] = [];
  for (const model of found) {
    if (seen.has(model.id)) continue;
    seen.add(model.id);
    unique.push(model);
  }

  unique.sort((a, b) => {
    if (a.id === DEFAULT_MODEL) return -1;
    if (b.id === DEFAULT_MODEL) return 1;
    const aFlash = a.id.includes("flash") ? 0 : 1;
    const bFlash = b.id.includes("flash") ? 0 : 1;
    return aFlash - bFlash || a.displayName.localeCompare(b.displayName);
  });

  return unique;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function classify(status: number, detail: string): GeminiErrorCode {
  const text = detail.toLowerCase();
  // 400 ของ key ผิดจริง ๆ ต้องหยุดทันที ไม่ควรเสียโควต้าไปกับโมเดลอื่น
  if (/api[_\s-]?key[_\s-]?(not valid|invalid)|invalid api key|api_key_invalid|key is invalid/.test(text)) {
    return "invalid-key";
  }
  if (/high demand|overloaded|temporarily unavailable|try again later|resource exhausted/i.test(text)) {
    return "high-demand";
  }
  // 404/400 ที่บอกว่าไม่มีโมเดล = key ใช้ได้แต่โมเดลนี้ใช้ไม่ได้ → ต้องลองตัวถัดไป
  if (
    status === 404 ||
    (status === 400 && /not found|not supported|does not exist|unknown model|model/i.test(text))
  ) {
    return "model-unavailable";
  }
  if (status === 400) return "invalid-key";
  if (status === 403) return "permission";
  if (status === 429) return "quota";
  if (status >= 500) return "high-demand";
  return "unknown";
}

function friendlyMessage(
  code: GeminiErrorCode,
  status: number,
  detail: string,
  model: string,
): string {
  switch (code) {
    case "invalid-key":
      return "API key ไม่ถูกต้อง กรุณาตรวจสอบ key ใน Google AI Studio";
    case "model-unavailable":
      return `โมเดล ${model} ไม่พร้อมสำหรับ API key นี้ ระบบจะลองโมเดลอื่นให้`;
    case "permission":
      return "API key นี้ยังไม่มีสิทธิ์เรียกใช้ Gemini API กรุณาเปิดใช้งานใน Google AI Studio";
    case "quota":
      return `โควต้าของ ${model} เต็มชั่วคราว ระบบจะลองโมเดลสำรองให้`;
    case "high-demand":
      return `${model} กำลังมีคนใช้งานจำนวนมาก (high demand) ระบบจะลองโมเดลสำรองให้`;
    case "network":
      return "ไม่สามารถเชื่อมต่อ Google Gemini ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
    case "abort":
      return "ยกเลิกการแปลแล้ว";
    default:
      return detail
        ? `Gemini ตอบกลับด้วยข้อผิดพลาด: ${detail}`
        : `เกิดข้อผิดพลาดจาก Gemini (status ${status})`;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type Attempt = { ok: true; text: string } | { ok: false; error: GeminiError };

async function tryModel({
  apiKey,
  systemInstruction,
  contents,
  model,
  signal,
}: {
  apiKey: string;
  systemInstruction: string;
  contents: GeminiContent[];
  model: GeminiModel;
  signal?: AbortSignal;
}): Promise<Attempt> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const maxAttempts = 3;
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: model === DEFAULT_MODEL ? 4096 : 8192,
  };

  // 2.5 Flash: ปิด thinking เพื่อลด latency และเพิ่ม throughput
  if (model === DEFAULT_MODEL) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey.trim(),
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          generationConfig,
        }),
        signal,
        cache: "no-store",
      });
    } catch (error) {
      if (isAbort(error)) {
        return { ok: false, error: new GeminiError("ยกเลิกการแปลแล้ว", undefined, "abort") };
      }
      return {
        ok: false,
        error: new GeminiError(
          "ไม่สามารถเชื่อมต่อ Google Gemini ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่",
          undefined,
          "network",
        ),
      };
    }

    const data = (await response.json().catch(() => ({}))) as GeminiPayload;

    if (response.ok) {
      const text = data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim();
      if (!text) {
        return { ok: false, error: new GeminiError("Gemini ไม่ได้ส่งข้อความกลับมา กรุณาลองใหม่") };
      }
      return { ok: true, text };
    }

    const detail = data.error?.message ?? "";
    const code = classify(response.status, detail);
    const retryable = code === "high-demand" || code === "quota";

    if (retryable && attempt < maxAttempts - 1) {
      await delay(700 * 2 ** attempt);
      continue;
    }

    return {
      ok: false,
      error: new GeminiError(
        friendlyMessage(code, response.status, detail, model),
        response.status,
        code,
      ),
    };
  }

  return {
    ok: false,
    error: new GeminiError(`ไม่สามารถใช้โมเดล ${model} ได้ในขณะนี้`, undefined, "high-demand"),
  };
}

type SendChatOptions = {
  apiKey: string;
  systemInstruction: string;
  input: string;
  history?: ChatTurn[];
  model?: GeminiModel;
  fallbackModels?: GeminiModel[];
  clean: (text: string) => string;
  signal?: AbortSignal;
  failureMessage: string;
};

/**
 * ส่งทุกคำสั่งไปที่ Gemini 2.5 Flash ก่อน แล้วสลับไปโมเดลสำรองอัตโนมัติ
 * เมื่อติดขัด โดยไม่ต้องให้ผู้ใช้เลือกเอง
 */
async function sendChat({
  apiKey,
  systemInstruction,
  input,
  history = [],
  model = DEFAULT_MODEL,
  fallbackModels = [],
  clean,
  signal,
  failureMessage,
}: SendChatOptions): Promise<{ text: string; model: string }> {
  const candidates = [model, ...fallbackModels.filter((item) => item !== model)];
  const contents = buildContents(history, input);
  let lastError = new GeminiError(failureMessage);

  for (const candidate of candidates) {
    const result = await tryModel({
      apiKey,
      systemInstruction,
      contents,
      model: candidate,
      signal,
    });
    if (result.ok) {
      return { text: clean(result.text), model: candidate };
    }

    lastError = result.error;
    // หยุดเฉพาะ key ผิด/ยกเลิก/เน็ตหลุด — โมเดลที่ใช้ไม่ได้ต้องลองตัวถัดไป
    if (
      result.error.code === "abort" ||
      result.error.code === "network" ||
      result.error.code === "invalid-key"
    ) {
      break;
    }
  }

  throw lastError;
}

/** แปลข้อความตรงตัวเป็นภาษาไทย พร้อมส่งประวัติห้องแชทเป็นบริบท */
export async function translateToThai({
  apiKey,
  input,
  history = [],
  model = DEFAULT_MODEL,
  fallbackModels = [],
  signal,
}: {
  apiKey: string;
  input: string;
  history?: ChatTurn[];
  model?: GeminiModel;
  fallbackModels?: GeminiModel[];
  signal?: AbortSignal;
}): Promise<{ text: string; model: string }> {
  return sendChat({
    apiKey,
    systemInstruction: buildTranslateSystemInstruction(),
    input,
    history,
    model,
    fallbackModels,
    clean: cleanPlainText,
    signal,
    failureMessage: "ไม่สามารถแปลข้อความเป็นภาษาไทยได้ในขณะนี้ กรุณาลองใหม่",
  });
}

/** สร้าง AI Prompt ภาษาอังกฤษแบบเดิม (รองรับประวัติห้องแชทด้วย) */
export async function translatePrompt({
  apiKey,
  input,
  mode,
  history = [],
  model = DEFAULT_MODEL,
  fallbackModels = [],
  signal,
}: {
  apiKey: string;
  input: string;
  mode: PromptMode;
  history?: ChatTurn[];
  model?: GeminiModel;
  fallbackModels?: GeminiModel[];
  signal?: AbortSignal;
}): Promise<{ text: string; model: string }> {
  return sendChat({
    apiKey,
    systemInstruction: buildSystemInstruction(mode),
    input,
    history,
    model,
    fallbackModels,
    clean: cleanGeminiOutput,
    signal,
    failureMessage: "ไม่สามารถแปลคำสั่งได้ในขณะนี้ กรุณาลองใหม่",
  });
}
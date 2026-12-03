import {
  buildSystemInstruction,
  cleanGeminiOutput,
  type PromptMode,
} from "./prompt";

export type AvailableModel = {
  id: string;
  displayName: string;
  description: string;
};

/** Used only when the live model list cannot be loaded. */
export const FREE_MODELS: AvailableModel[] = [
  {
    id: "gemini-3.6-flash",
    displayName: "Gemini 3.6 Flash",
    description: "แนะนำ · มี free tier",
  },
  {
    id: "gemini-3.1-flash-lite",
    displayName: "Gemini 3.1 Flash-Lite",
    description: "เร็ว · มี free tier",
  },
];

export type GeminiModel = string;

type ModelsPayload = {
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
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

function isTextGenerationModel(model: NonNullable<ModelsPayload["models"]>[number]) {
  const id = model.name?.replace(/^models\//, "") ?? "";
  if (!id.startsWith("gemini-")) return false;
  if (!model.supportedGenerationMethods?.includes("generateContent")) return false;
  return !/image|tts|live|embed|veo|imagen|robotics|aqa/i.test(id);
}

/** Fetches every text-generation model available to this API key. */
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
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new GeminiError("ไม่สามารถโหลดรายการโมเดลจาก Gemini ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต");
    }

    if (!response.ok) {
      throw new GeminiError(
        `โหลดรายการโมเดลไม่สำเร็จ (status ${response.status})`,
        response.status,
      );
    }

    const data = (await response.json().catch(() => ({}))) as ModelsPayload;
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
    const aFlash = a.id.includes("flash") ? 0 : 1;
    const bFlash = b.id.includes("flash") ? 0 : 1;
    return aFlash - bFlash || a.displayName.localeCompare(b.displayName);
  });

  return unique;
}

/**
 * Calls Gemini's REST endpoint directly from the browser with the user's own
 * key. The key is never sent to this app's server.
 */
export async function translatePrompt({
  apiKey,
  input,
  mode,
  model,
  signal,
}: {
  apiKey: string;
  input: string;
  mode: PromptMode;
  model: GeminiModel;
  signal?: AbortSignal;
}): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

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
          parts: [{ text: buildSystemInstruction(mode) }],
        },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: { maxOutputTokens: 8192 },
      }),
      signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new GeminiError(
      "ไม่สามารถเชื่อมต่อ Google Gemini ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่",
    );
  }

  const data = (await response.json().catch(() => ({}))) as GeminiPayload;

  if (!response.ok) {
    const detail = data.error?.message ?? "";
    if (response.status === 400) {
      throw new GeminiError(
        "API key ไม่ถูกต้อง หรือโมเดลนี้ไม่รองรับ ตรวจสอบ key จาก Google AI Studio",
        400,
      );
    }
    if (response.status === 403) {
      throw new GeminiError(
        "API key นี้ยังไม่มีสิทธิ์เรียกใช้ Gemini API กรุณาเปิดใช้งานใน Google AI Studio",
        403,
      );
    }
    if (response.status === 429) {
      throw new GeminiError(
        "โควต้าฟรีของ Gemini เต็มชั่วคราว รอสักครู่แล้วลองใหม่ หรือเปลี่ยนโมเดล",
        429,
      );
    }
    throw new GeminiError(
      detail
        ? `Gemini ตอบกลับด้วยข้อผิดพลาด: ${detail}`
        : `เกิดข้อผิดพลาดจาก Gemini (status ${response.status})`,
      response.status,
    );
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new GeminiError("Gemini ไม่ได้ส่งข้อความกลับมา กรุณาลองใหม่");
  }

  return cleanGeminiOutput(text);
}

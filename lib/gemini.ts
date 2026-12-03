import {
  buildSystemInstruction,
  cleanGeminiOutput,
  type PromptMode,
} from "./prompt";

/** Free-tier Gemini models usable with a personal Google AI Studio key. */
export const FREE_MODELS = [
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash · แนะนำ" },
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite · เร็ว" },
] as const;

export type GeminiModel = (typeof FREE_MODELS)[number]["id"];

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

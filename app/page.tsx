"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  DEFAULT_MODEL,
  FALLBACK_MODELS,
  fetchAvailableModels,
  FREE_MODELS,
  GeminiError,
  translatePrompt,
  type AvailableModel,
  type GeminiErrorCode,
  type GeminiModel,
} from "@/lib/gemini";
import {
  buildFallbackPrompt,
  EXAMPLE_INPUT,
  LANGUAGE_REQUIREMENTS,
  type PromptMode,
} from "@/lib/prompt";

const MODES: {
  id: PromptMode;
  title: string;
  description: string;
  badge: string;
}[] = [
  {
    id: "simple",
    title: "Simple",
    description: "กระชับ เข้าใจง่าย",
    badge: "สั้น",
  },
  {
    id: "detailed",
    title: "Detailed",
    description: "รายละเอียดครบถ้วน",
    badge: "แนะนำ",
  },
  {
    id: "expert",
    title: "Expert",
    description: "ระดับผู้เชี่ยวชาญ",
    badge: "ขั้นสูง",
  },
];

const KEY_STORAGE = "translate-prompt:gemini-key";
const MODEL_STORAGE = "translate-prompt:gemini-model";

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
}

function SparklesIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7L19 16z" />
      <path d="M5 3l.5 1.4L7 5l-1.5.5L5 7l-.5-1.5L3 5l1.5-.6L5 3z" />
    </svg>
  );
}

function KeyIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="M10.8 12.2L21 2m-4 4l3 3m-6 0l3 3" />
    </svg>
  );
}

function EyeIcon({ className = "", off = false }: { className?: string; off?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  );
}

function RefreshIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 11a8 8 0 1 0-2.3 6.7" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

function CopyIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17L17 7M8 7h9v9" />
    </svg>
  );
}

function SpinnerIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function AlertIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5m0 3h.01" />
    </svg>
  );
}

function GuideIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}

function BottomNav() {
  const items = [
    { href: "#generator", label: "สร้าง Prompt", icon: <SparklesIcon className="h-5 w-5" /> },
    { href: "#rules", label: "กฎภาษา", icon: <AlertIcon className="h-5 w-5" /> },
    { href: "#howto", label: "วิธีใช้", icon: <GuideIcon className="h-5 w-5" /> },
  ];

  return (
    <nav aria-label="นำทางหลัก" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-slate-950/90 backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {items.map((item) => (
          <li key={item.href}>
            <a
              href={item.href}
              className="flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-400 transition active:scale-95 active:text-indigo-200"
            >
              {item.icon}
              <span>{item.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Section({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/20 backdrop-blur sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-500/15 text-xs font-bold text-indigo-300 ring-1 ring-inset ring-indigo-400/20">
          {number}
        </span>
        <h2 className="text-base font-semibold text-slate-100">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState<GeminiModel>(DEFAULT_MODEL);
  const [usedModel, setUsedModel] = useState<string>(DEFAULT_MODEL);
  const [modelNotice, setModelNotice] = useState("");
  const [availableModels, setAvailableModels] = useState<AvailableModel[]>(FREE_MODELS);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState("");
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<PromptMode>("detailed");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState<GeminiErrorCode | undefined>();
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const savedKey = window.localStorage.getItem(KEY_STORAGE);
    if (savedKey) setApiKey(savedKey);
    // โมเดลหลักถูกกำหนดจากระบบเสมอ ไม่อ่านค่าที่ผู้ใช้เลือกไว้ก่อนหน้า
    setModel(DEFAULT_MODEL);
    window.localStorage.setItem(MODEL_STORAGE, DEFAULT_MODEL);
  }, []);

  useEffect(() => {
    if (apiKey) window.localStorage.setItem(KEY_STORAGE, apiKey);
    else window.localStorage.removeItem(KEY_STORAGE);
  }, [apiKey]);

  useEffect(() => {
    window.localStorage.setItem(MODEL_STORAGE, model);
  }, [model]);

  const loadModels = useCallback(async (key: string, signal?: AbortSignal) => {
    setModelsLoading(true);
    setModelsError("");
    try {
      const list = await fetchAvailableModels(key, signal);
      if (list.length === 0) {
        throw new GeminiError("บัญชีนี้ไม่มีโมเดลที่รองรับ generateContent");
      }
      setAvailableModels(list);
      const hasDefault = list.some((item) => item.id === DEFAULT_MODEL);
      setModel(hasDefault ? DEFAULT_MODEL : list[0].id);
      setModelNotice(
        hasDefault
          ? ""
          : "โมเดลหลัก Gemini 2.5 Flash ไม่พร้อมในบัญชีนี้ ระบบใช้โมเดลสำรองอัตโนมัติ",
      );
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setAvailableModels(FREE_MODELS);
      setModel(DEFAULT_MODEL);
      setModelsError("โหลดรายการโมเดลอัปเดตไม่สำเร็จ กำลังใช้รายการพื้นฐาน");
    } finally {
      if (!signal?.aborted) setModelsLoading(false);
    }
  }, []);

  useEffect(() => {
    const key = apiKey.trim();
    if (!key) {
      setAvailableModels(FREE_MODELS);
      setModel(DEFAULT_MODEL);
      setModelNotice("");
      setModelsError("");
      setModelsLoading(false);
      return;
    }
    const controller = new AbortController();
    void loadModels(key, controller.signal);
    return () => controller.abort();
  }, [apiKey, loadModels]);

  const selectedModel = availableModels.find((item) => item.id === model);

  const runGenerate = async (modelOverride?: string) => {
    setError("");
    setErrorCode(undefined);
    setCopied(false);
    const value = input.trim();
    if (!value) {
      setError("กรุณาพิมพ์คำสั่งที่ต้องการก่อน");
      return;
    }
    if (!apiKey.trim()) {
      setError("กรุณากรอก Gemini API key ก่อน ไม่เช่นนั้นให้ใช้ปุ่มสร้างคำสั่งสำหรับ ChatGPT แทน");
      return;
    }

    setLoading(true);
    try {
      const requestedModel = modelOverride ?? model;
      const fallbacks = Array.from(
        new Set([...FALLBACK_MODELS, ...availableModels.map((item) => item.id)]),
      ).filter((id) => id !== requestedModel);
      const result = await translatePrompt({
        apiKey,
        input: value,
        mode,
        model: requestedModel,
        fallbackModels: fallbacks,
      });
      setOutput(result.text);
      setUsedModel(result.model);
      if (result.model !== requestedModel) {
        setModelNotice(`โมเดลหลักติดขัด ใช้ ${result.model} แทนโดยอัตโนมัติ`);
      }
    } catch (caught) {
      setError(
        caught instanceof GeminiError || caught instanceof Error
          ? caught.message
          : "เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่",
      );
      if (caught instanceof GeminiError) setErrorCode(caught.code);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = () => {
    void runGenerate();
  };

  const handleTryNextModel = () => {
    if (availableModels.length < 2) return;
    const index = availableModels.findIndex((item) => item.id === model);
    const next = availableModels[(index + 1) % availableModels.length];
    setModel(next.id);
    void runGenerate(next.id);
  };

  const handleFallback = () => {
    setError("");
    setErrorCode(undefined);
    setModelNotice("");
    setCopied(false);
    const value = input.trim();
    if (!value) {
      setError("กรุณาพิมพ์คำสั่งที่ต้องการก่อน");
      return;
    }
    setOutput(buildFallbackPrompt(value, mode));
  };

  const handleCopy = async () => {
    if (!output) return;
    await copyToClipboard(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <div className="pointer-events-none absolute -top-48 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[380px] w-[380px] rounded-full bg-cyan-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-6xl px-4 pb-32 pt-10 sm:px-8 sm:pb-16 sm:pt-16">
        <header className="mb-10 flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
                <SparklesIcon className="h-6 w-6" />
              </span>
              <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-300">
                Gemini API
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Translate Prompt{" "}
              <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
                to AI Prompt
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-400">
              พิมพ์คำสั่งภาษาไทยหรือภาษาใดก็ได้ แล้วแปลเป็น AI Prompt ภาษาอังกฤษระดับมืออาชีพ
              ที่กำหนดให้ AI ตอบกลับเป็นภาษาไทยเสมอ — แค่กรอก Gemini API key ของคุณ
            </p>
          </div>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 text-sm font-semibold text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white active:scale-95"
          >
            รับ API key ฟรี
            <ArrowIcon className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div id="generator" className="min-w-0 scroll-mt-24 space-y-6">
            <section className="rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/10 to-violet-500/5 p-5 shadow-2xl shadow-black/20 backdrop-blur sm:p-7">
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-inset ring-indigo-400/30">
                  <KeyIcon className="h-4 w-4" />
                </span>
                <h2 className="text-base font-semibold text-white">
                  Gemini API Key
                </h2>
                <span className="ml-auto hidden rounded-full bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 sm:inline-block">
                  เก็บในเบราว์เซอร์นี้เท่านั้น
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                <div className="relative">
                  <input
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(event) => setApiKey(event.target.value)}
                    placeholder="AIza..."
                    aria-label="Gemini API key"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 py-3.5 pl-4 pr-14 font-mono text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((value) => !value)}
                    aria-label={showKey ? "ซ่อน key" : "แสดง key"}
                    className="absolute right-1 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-slate-200 active:scale-95"
                  >
                    <EyeIcon className="h-4 w-4" off={showKey} />
                  </button>
                </div>
                <div className="flex gap-2">
                  <select
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    aria-label="โมเดล Gemini"
                    className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3.5 text-sm text-slate-200 outline-none transition focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {availableModels.map((item) => (
                      <option key={item.id} value={item.id} title={item.description}>
                        {item.displayName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const key = apiKey.trim();
                      if (key) void loadModels(key);
                    }}
                    disabled={!apiKey.trim() || modelsLoading}
                    aria-label="รีเฟรชรายการโมเดล"
                    title="รีเฟรชรายการโมเดล"
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-slate-950/60 text-slate-400 transition hover:border-indigo-400/40 hover:text-indigo-200 active:scale-95 disabled:opacity-40"
                  >
                    <RefreshIcon className={`h-4 w-4 ${modelsLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                {modelsLoading
                  ? "กำลังโหลดรายการโมเดลจากบัญชี Gemini..."
                  : modelsError
                    ? modelsError
                    : selectedModel?.description
                      ? `${selectedModel.description} · รายการโมเดลอัปเดตจากบัญชีคุณ`
                      : "รายการโมเดลอัปเดตจากบัญชี Gemini ของคุณ"}
              </p>
              {modelNotice && (
                <p className="mt-2 rounded-lg border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  {modelNotice}
                </p>
              )}
              <p className="mt-2 text-[11px] text-slate-600">
                โมเดลหลัก: Gemini 2.5 Flash (ปิด thinking เพื่อความเร็ว) · สำรองอัตโนมัติเมื่อติดขัด
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                key ถูกส่งจากเบราว์เซอร์ไป Google โดยตรง ไม่ผ่านเซิร์ฟเวอร์ของแอป · ตรวจสอบโควต้า/ค่าใช้จ่ายใน Google AI Studio
              </p>
            </section>

            <Section number={1} title="พิมพ์คำสั่งที่ต้องการ">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                rows={5}
                placeholder={EXAMPLE_INPUT}
                aria-label="พิมพ์คำสั่งที่ต้องการ"
                className="w-full resize-y rounded-2xl border border-white/10 bg-slate-950/50 p-4 text-[15px] leading-relaxed text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setInput(EXAMPLE_INPUT)}
                  className="inline-flex min-h-12 items-center rounded-lg px-2 text-xs font-medium text-indigo-300 transition hover:text-indigo-200 active:scale-95"
                >
                  ใช้ตัวอย่าง
                </button>
                <span className="text-xs tabular-nums text-slate-500">
                  {input.length} ตัวอักษร
                </span>
              </div>
            </Section>

            <Section number={2} title="รูปแบบ Prompt">
              <div className="grid gap-3 sm:grid-cols-3">
                {MODES.map((item) => {
                  const active = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMode(item.id)}
                      aria-pressed={active}
                      className={`relative min-h-20 rounded-2xl border p-4 text-left transition active:scale-[0.98] ${
                        active
                          ? "border-indigo-400/60 bg-indigo-500/10 shadow-lg shadow-indigo-950/40"
                          : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className={`text-sm font-bold ${active ? "text-white" : "text-slate-200"}`}>
                          {item.title}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${active ? "bg-indigo-400/20 text-indigo-200" : "bg-white/5 text-slate-500"}`}>
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-400">{item.description}</p>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-900/40 transition hover:from-indigo-400 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none active:scale-[0.99]"
              >
                {loading ? (
                  <>
                    <SpinnerIcon className="h-4 w-4 animate-spin" />
                    กำลังแปลด้วย Gemini...
                  </>
                ) : (
                  "แปลเป็น AI Prompt ภาษาอังกฤษ"
                )}
              </button>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleFallback}
                  disabled={loading}
                  className="inline-flex min-h-12 items-center text-xs font-medium text-indigo-300 transition hover:text-indigo-200 active:scale-95 disabled:opacity-50"
                >
                  ไม่มี key? สร้างคำสั่งให้ ChatGPT แทน
                </button>
                <span className="text-[11px] text-slate-600">
                  {selectedModel?.displayName ?? model}
                </span>
              </div>

              {error && (
                <div role="alert" className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-200">
                  <div className="flex items-start gap-2.5">
                    <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  {(errorCode === "high-demand" || errorCode === "quota") && (
                    <div className="mt-3 flex flex-wrap gap-2 pl-6">
                      <button
                        type="button"
                        onClick={handleGenerate}
                        disabled={loading}
                        className="min-h-12 rounded-lg border border-rose-300/20 bg-rose-400/10 px-4 font-semibold text-rose-100 transition hover:bg-rose-400/20 active:scale-95 disabled:opacity-50"
                      >
                        ลองใหม่
                      </button>
                      {availableModels.length > 1 && (
                        <button
                          type="button"
                          onClick={handleTryNextModel}
                          disabled={loading}
                          className="min-h-12 rounded-lg border border-indigo-300/30 bg-indigo-400/10 px-4 font-semibold text-indigo-100 transition hover:bg-indigo-400/20 active:scale-95 disabled:opacity-50"
                        >
                          ลองโมเดลอื่น
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Section>

            <Section number={3} title="ผลลัพธ์ Prompt ภาษาอังกฤษ">
              {output ? (
                <div className="animate-fade-up">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_2px_rgba(52,211,153,0.5)]" />
                      พร้อมคัดลอกไปใช้งาน · {usedModel}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 text-xs font-semibold text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 active:scale-95"
                    >
                      {copied ? <CheckIcon className="h-3.5 w-3.5 text-emerald-400" /> : <CopyIcon className="h-3.5 w-3.5" />}
                      {copied ? "คัดลอกแล้ว" : "คัดลอก Prompt"}
                    </button>
                  </div>
                  <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-white/10 bg-slate-950/70 p-4 font-mono text-[12.5px] leading-relaxed text-slate-300">
                    {output}
                  </pre>
                </div>
              ) : (
                <div className="grid min-h-44 place-items-center rounded-2xl border border-dashed border-white/10 bg-slate-950/30 px-6 text-center">
                  <div>
                    <SparklesIcon className="mx-auto mb-3 h-7 w-7 text-slate-600" />
                    <p className="text-sm leading-relaxed text-slate-500">
                      ผลลัพธ์จะปรากฏหลังจากกด แปลเป็น AI Prompt ภาษาอังกฤษ
                      โดยระบบจะสร้าง Prompt ภาษาอังกฤษและกำหนดให้ AI ตอบภาษาไทย
                    </p>
                  </div>
                </div>
              )}
            </Section>
          </div>

          <aside className="min-w-0 space-y-6">
            <div id="rules" className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-500/15 text-sm text-rose-300 ring-1 ring-inset ring-rose-400/20">
                  !
                </span>
                <h2 className="text-sm font-semibold text-slate-100">
                  กฎสำคัญที่ฝังในทุก Prompt
                </h2>
              </div>
              <pre className="whitespace-pre-wrap break-words rounded-2xl border border-white/5 bg-slate-950/70 p-3.5 font-mono text-[11px] leading-relaxed text-slate-400">
                {LANGUAGE_REQUIREMENTS}
              </pre>
              <button
                type="button"
                onClick={() => copyToClipboard(LANGUAGE_REQUIREMENTS)}
                className="mt-3 inline-flex min-h-12 items-center gap-2 text-xs font-medium text-indigo-300 transition hover:text-indigo-200 active:scale-95"
              >
                <CopyIcon className="h-3.5 w-3.5" />
                คัดลอกกฎภาษา
              </button>
            </div>

            <div id="howto" className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur sm:p-6">
              <h2 className="mb-4 text-sm font-semibold text-slate-100">วิธีใช้งาน</h2>
              <ol className="space-y-4">
                {[
                  "รับ API key ฟรีจาก Google AI Studio แล้วกรอกช่องด้านบน",
                  "พิมพ์คำสั่งได้ทุกภาษา เลือกรูปแบบ Prompt ที่ต้องการ",
                  "กดแปล แล้วคัดลอก Prompt ภาษาอังกฤษไปใช้งานได้เลย",
                ].map((text, index) => (
                  <li key={text} className="flex gap-3">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/5 text-[10px] font-bold text-slate-400">
                      {index + 1}
                    </span>
                    <p className="text-xs leading-relaxed text-slate-400">{text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>

        <BottomNav />

        <footer className="mt-12 border-t border-white/5 pt-6 text-center text-xs text-slate-600">
          API key ของคุณอยู่ในเบราว์เซอร์เท่านั้น · ไม่มีการเก็บ key บนเซิร์ฟเวอร์
        </footer>
      </div>
    </main>
  );
}

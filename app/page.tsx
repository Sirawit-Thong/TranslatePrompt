"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_MODEL,
  FALLBACK_MODELS,
  fetchAvailableModels,
  FREE_MODELS,
  GeminiError,
  translatePrompt,
  translateToThai,
  type AvailableModel,
  type GeminiErrorCode,
  type GeminiModel,
} from "@/lib/gemini";
import {
  appendExchange,
  clearRoom,
  createRoom,
  deleteRoom,
  loadRooms,
  MAX_MESSAGES,
  MAX_ROOMS,
  renameRoom,
  saveRooms,
  toChatTurns,
  type ChatAction,
  type ChatRoom,
} from "@/lib/chat";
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

function ChatIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" />
    </svg>
  );
}

function PlusIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function TrashIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" />
      <path d="M10 11v5m4-5v5" />
    </svg>
  );
}

function PencilIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}

function BottomNav() {
  const items = [
    { href: "#chat", label: "แชท", icon: <ChatIcon className="h-5 w-5" /> },
    { href: "#generator", label: "สร้าง Prompt", icon: <SparklesIcon className="h-5 w-5" /> },
    { href: "#rules", label: "กฎภาษา", icon: <AlertIcon className="h-5 w-5" /> },
    { href: "#howto", label: "วิธีใช้", icon: <GuideIcon className="h-5 w-5" /> },
  ];

  return (
    <nav aria-label="นำทางหลัก" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-slate-950/90 backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-4">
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

function ApiKeyPanel({
  apiKey,
  onKeyChange,
  showKey,
  onToggleShowKey,
  model,
  onModelChange,
  availableModels,
  modelsLoading,
  modelsError,
  modelNotice,
  selectedModel,
  onRefreshModels,
}: {
  apiKey: string;
  onKeyChange: (value: string) => void;
  showKey: boolean;
  onToggleShowKey: () => void;
  model: GeminiModel;
  onModelChange: (value: string) => void;
  availableModels: AvailableModel[];
  modelsLoading: boolean;
  modelsError: string;
  modelNotice: string;
  selectedModel?: AvailableModel;
  onRefreshModels: () => void;
}) {
  return (
    <section className="rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/10 to-violet-500/5 p-5 shadow-2xl shadow-black/20 backdrop-blur sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-inset ring-indigo-400/30">
          <KeyIcon className="h-4 w-4" />
        </span>
        <h2 className="text-base font-semibold text-white">Gemini API Key</h2>
        <span className="ml-auto hidden rounded-full bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 sm:inline-block">
          เก็บในเบราว์เซอร์นี้เท่านั้น
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <div className="relative">
          <input
            type={showKey ? "text" : "password"}
            value={apiKey}
            onChange={(event) => onKeyChange(event.target.value)}
            placeholder="AIza..."
            aria-label="Gemini API key"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-2xl border border-white/10 bg-slate-950/60 py-3.5 pl-4 pr-14 font-mono text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            type="button"
            onClick={onToggleShowKey}
            aria-label={showKey ? "ซ่อน key" : "แสดง key"}
            className="absolute right-1 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-slate-200 active:scale-95"
          >
            <EyeIcon className="h-4 w-4" off={showKey} />
          </button>
        </div>
        <div className="flex gap-2">
          <select
            value={model}
            onChange={(event) => onModelChange(event.target.value)}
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
            onClick={onRefreshModels}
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

  const [tab, setTab] = useState<"chat" | "generator">("chat");
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatAction, setChatAction] = useState<ChatAction>("translate");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatErrorCode, setChatErrorCode] = useState<GeminiErrorCode | undefined>();
  const [chatUsedModel, setChatUsedModel] = useState("");
  const [copiedMessageId, setCopiedMessageId] = useState("");
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? rooms[0];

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

  useEffect(() => {
    const loaded = loadRooms();
    if (loaded.length === 0) loaded.push(createRoom());
    setRooms(loaded);
    setActiveRoomId(loaded[0].id);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveRooms(rooms);
  }, [rooms, hydrated]);

  useEffect(() => {
    if (!hydrated || rooms.length === 0) return;
    if (!rooms.some((room) => room.id === activeRoomId)) setActiveRoomId(rooms[0].id);
  }, [rooms, activeRoomId, hydrated]);

  useEffect(() => {
    if (!hydrated || tab !== "chat") return;
    const container = chatScrollRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [activeRoom?.messages.length, activeRoomId, hydrated, tab]);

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

  const fallbackModelsFor = (requested: string) =>
    Array.from(
      new Set([...FALLBACK_MODELS, ...availableModels.map((item) => item.id)]),
    ).filter((id) => id !== requested);

  const recordExchange = (
    userText: string,
    assistantText: string,
    action: ChatAction,
    usedModel?: string,
  ) => {
    setRooms((previous) => {
      const targetId = activeRoomId || previous[0]?.id;
      if (!targetId) return previous;
      return appendExchange(previous, targetId, userText, assistantText, action, usedModel);
    });
  };

  const describeError = (caught: unknown) =>
    caught instanceof GeminiError || caught instanceof Error
      ? caught.message
      : "เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่";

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
      const result = await translatePrompt({
        apiKey,
        input: value,
        mode,
        history: activeRoom ? toChatTurns(activeRoom.messages) : [],
        model: requestedModel,
        fallbackModels: fallbackModelsFor(requestedModel),
      });
      setOutput(result.text);
      setUsedModel(result.model);
      recordExchange(value, result.text, "prompt", result.model);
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

  const runChat = async (action: ChatAction, modelOverride?: string) => {
    setChatError("");
    setChatErrorCode(undefined);
    setChatUsedModel("");
    setChatAction(action);
    const value = chatInput.trim();
    if (!value) {
      setChatError("กรุณาพิมพ์ข้อความที่ต้องการก่อน");
      return;
    }
    if (!apiKey.trim()) {
      setChatError("กรุณากรอก Gemini API key ในช่องด้านบนก่อน");
      return;
    }

    setChatLoading(true);
    try {
      const requestedModel = modelOverride ?? model;
      const options = {
        apiKey,
        input: value,
        history: activeRoom ? toChatTurns(activeRoom.messages) : [],
        model: requestedModel,
        fallbackModels: fallbackModelsFor(requestedModel),
      };
      const result =
        action === "translate"
          ? await translateToThai(options)
          : await translatePrompt({ ...options, mode });
      setChatUsedModel(result.model);
      recordExchange(value, result.text, action, result.model);
      setChatInput("");
    } catch (caught) {
      setChatError(describeError(caught));
      if (caught instanceof GeminiError) setChatErrorCode(caught.code);
    } finally {
      setChatLoading(false);
    }
  };

  const handleTryNextModelInChat = () => {
    if (availableModels.length < 2) return;
    const index = availableModels.findIndex((item) => item.id === model);
    const next = availableModels[(index + 1) % availableModels.length];
    setModel(next.id);
    void runChat(chatAction, next.id);
  };

  const handleNewRoom = () => {
    const room = createRoom();
    setRooms((previous) => [room, ...previous].slice(0, MAX_ROOMS));
    setActiveRoomId(room.id);
    setChatInput("");
    setChatError("");
  };

  const handleRenameRoom = (room: ChatRoom) => {
    const next = window.prompt("ชื่อห้องแชท", room.title);
    if (next === null) return;
    setRooms((previous) => renameRoom(previous, room.id, next));
  };

  const handleDeleteRoom = (room: ChatRoom) => {
    if (!window.confirm(`ลบห้อง "${room.title}" และประวัติทั้งหมด?`)) return;
    setRooms((previous) => deleteRoom(previous, room.id));
  };

  const handleClearRoom = (room: ChatRoom) => {
    if (!window.confirm(`ล้างประวัติในห้อง "${room.title}"?`)) return;
    setRooms((previous) => clearRoom(previous, room.id));
  };

  const handleCopyMessage = async (id: string, text: string) => {
    await copyToClipboard(text);
    setCopiedMessageId(id);
    window.setTimeout(() => setCopiedMessageId(""), 2000);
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
              แปลข้อความเป็นภาษาไทยแบบตรงตัว หรือสร้าง AI Prompt ภาษาอังกฤษระดับมืออาชีพ
              ในแชทหลายห้องที่ AI จำบริบทที่คุยกันได้ — แค่กรอก Gemini API key ของคุณ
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

        <ApiKeyPanel
          apiKey={apiKey}
          onKeyChange={setApiKey}
          showKey={showKey}
          onToggleShowKey={() => setShowKey((value) => !value)}
          model={model}
          onModelChange={setModel}
          availableModels={availableModels}
          modelsLoading={modelsLoading}
          modelsError={modelsError}
          modelNotice={modelNotice}
          selectedModel={selectedModel}
          onRefreshModels={() => {
            const key = apiKey.trim();
            if (key) void loadModels(key);
          }}
        />

        <div role="tablist" aria-label="โหมดการใช้งาน" className="mt-6 flex gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "chat"}
            onClick={() => setTab("chat")}
            className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.99] ${
              tab === "chat"
                ? "bg-indigo-500/20 text-white shadow-lg shadow-indigo-950/30 ring-1 ring-inset ring-indigo-400/40"
                : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
            }`}
          >
            <ChatIcon className="h-4 w-4" />
            แชทแปลภาษา
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "generator"}
            onClick={() => setTab("generator")}
            className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.99] ${
              tab === "generator"
                ? "bg-indigo-500/20 text-white shadow-lg shadow-indigo-950/30 ring-1 ring-inset ring-indigo-400/40"
                : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
            }`}
          >
            <SparklesIcon className="h-4 w-4" />
            สร้าง Prompt
          </button>
        </div>

        {tab === "chat" ? (
          <section id="chat" className="mt-6 scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] shadow-2xl shadow-black/20 backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-white">แชทแปลภาษา</h2>
                <p className="mt-1 text-xs text-slate-400">
                  แปลตรงตัวเป็นไทยหรือสร้าง Prompt · AI ใช้ประวัติในห้องนี้เป็นบริบท
                </p>
              </div>
              <button
                type="button"
                onClick={handleNewRoom}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-4 text-xs font-semibold text-indigo-100 transition hover:bg-indigo-500/20 active:scale-95"
              >
                <PlusIcon className="h-4 w-4" />
                แชทใหม่
              </button>
            </div>

            <div className="grid lg:grid-cols-[220px_minmax(0,1fr)]">
              <div className="flex gap-2 overflow-x-auto border-b border-white/10 p-3 lg:min-h-[540px] lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r">
                {rooms.map((room) => {
                  const active = room.id === activeRoom?.id;
                  return (
                    <div
                      key={room.id}
                      className={`group flex min-w-[170px] items-center gap-1 rounded-xl border px-2 py-2 transition ${
                        active
                          ? "border-indigo-400/50 bg-indigo-500/10"
                          : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveRoomId(room.id)}
                        aria-current={active ? "true" : undefined}
                        className="min-w-0 flex-1 px-1 text-left"
                      >
                        <span className={`block truncate text-xs font-semibold ${active ? "text-white" : "text-slate-300"}`}>
                          {room.title}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-slate-500">
                          {room.messages.length}/{MAX_MESSAGES} ข้อความ
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRenameRoom(room)}
                        aria-label={`เปลี่ยนชื่อห้อง ${room.title}`}
                        title="เปลี่ยนชื่อห้อง"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-white/10 hover:text-slate-200 active:scale-95"
                      >
                        <PencilIcon className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRoom(room)}
                        aria-label={`ลบห้อง ${room.title}`}
                        title="ลบห้อง"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300 active:scale-95"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
                <span className="hidden px-1 text-[10px] text-slate-600 lg:block lg:pt-2">
                  สูงสุด {MAX_ROOMS} ห้อง · {MAX_MESSAGES} ข้อความล่าสุดต่อห้อง
                </span>
              </div>

              <div className="flex min-w-0 flex-col">
                <div ref={chatScrollRef} className="h-[360px] space-y-4 overflow-y-auto p-5 sm:h-[420px]">
                  {activeRoom && activeRoom.messages.length > 0 ? (
                    activeRoom.messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-2xl border px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                            message.role === "user"
                              ? "border-indigo-400/30 bg-indigo-500/15 text-slate-100"
                              : "border-white/10 bg-slate-950/60 text-slate-200"
                          }`}
                        >
                          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                            <span className="font-semibold text-slate-300">
                              {message.role === "user" ? "คุณ" : "Gemini"}
                            </span>
                            <span className="rounded-full bg-white/5 px-2 py-0.5">
                              {message.action === "translate" ? "แปลเป็นไทย" : "สร้าง Prompt"}
                            </span>
                            {message.model && (
                              <span className="truncate text-slate-500">{message.model}</span>
                            )}
                          </div>
                          <p className="whitespace-pre-wrap break-words">{message.text}</p>
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(message.id, message.text)}
                            aria-label="คัดลอกข้อความ"
                            className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-300 transition hover:text-indigo-200 active:scale-95"
                          >
                            {copiedMessageId === message.id ? (
                              <CheckIcon className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <CopyIcon className="h-3 w-3" />
                            )}
                            {copiedMessageId === message.id ? "คัดลอกแล้ว" : "คัดลอก"}
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="grid h-full place-items-center px-6 text-center">
                      <div>
                        <ChatIcon className="mx-auto mb-3 h-8 w-8 text-slate-600" />
                        <p className="text-sm leading-relaxed text-slate-500">
                          เริ่มสนทนาในห้องนี้ได้เลย — กด แปลเป็นภาษาไทย เพื่อแปลข้อความของคุณ
                          หรือ สร้าง Prompt ถ้าต้องการคำสั่งภาษาอังกฤษ
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-white/10 p-4">
                  <textarea
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                        event.preventDefault();
                        void runChat("translate");
                      }
                    }}
                    rows={3}
                    placeholder="พิมพ์ข้อความที่ต้องการแปลหรือสนทนา... (Ctrl/⌘ + Enter เพื่อแปลเป็นไทย)"
                    aria-label="ข้อความในแชท"
                    className="w-full resize-y rounded-2xl border border-white/10 bg-slate-950/50 p-4 text-[15px] leading-relaxed text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-indigo-400/50 focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void runChat("translate")}
                      disabled={chatLoading}
                      className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 text-sm font-bold text-white shadow-lg shadow-indigo-900/40 transition hover:from-indigo-400 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.99]"
                    >
                      {chatLoading ? (
                        <>
                          <SpinnerIcon className="h-4 w-4 animate-spin" />
                          กำลังแปล...
                        </>
                      ) : (
                        "แปลเป็นภาษาไทย"
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void runChat("prompt")}
                      disabled={chatLoading}
                      className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-60 active:scale-95"
                    >
                      <SparklesIcon className="h-4 w-4" />
                      สร้าง Prompt
                    </button>
                    <select
                      value={mode}
                      onChange={(event) => setMode(event.target.value as PromptMode)}
                      aria-label="รูปแบบ Prompt"
                      title="รูปแบบ Prompt"
                      className="min-w-0 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-3 text-xs text-slate-300 outline-none transition focus:border-indigo-400/50"
                    >
                      {MODES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                    <span className="text-[11px] text-slate-600">{chatUsedModel || model}</span>
                    {activeRoom && (
                      <button
                        type="button"
                        onClick={() => handleClearRoom(activeRoom)}
                        className="ml-auto inline-flex min-h-12 items-center text-xs font-medium text-slate-400 transition hover:text-rose-300 active:scale-95"
                      >
                        ล้างประวัติห้องนี้
                      </button>
                    )}
                  </div>

                  {chatError && (
                    <div role="alert" className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-200">
                      <div className="flex items-start gap-2.5">
                        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{chatError}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 pl-6">
                        <button
                          type="button"
                          onClick={() => void runChat(chatAction)}
                          disabled={chatLoading}
                          className="min-h-12 rounded-lg border border-rose-300/20 bg-rose-400/10 px-4 font-semibold text-rose-100 transition hover:bg-rose-400/20 active:scale-95 disabled:opacity-50"
                        >
                          ลองใหม่
                        </button>
                        {availableModels.length > 1 && (
                          <button
                            type="button"
                            onClick={handleTryNextModelInChat}
                            disabled={chatLoading}
                            className="min-h-12 rounded-lg border border-indigo-300/30 bg-indigo-400/10 px-4 font-semibold text-indigo-100 transition hover:bg-indigo-400/20 active:scale-95 disabled:opacity-50"
                          >
                            ลองโมเดลอื่น
                          </button>
                        )}
                        {(chatErrorCode === "high-demand" || chatErrorCode === "quota") && (
                          <span className="self-center text-[11px] text-rose-300/70">
                            ระบบจะสลับโมเดลสำรองให้อัตโนมัติ
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div id="generator" className="min-w-0 scroll-mt-24 space-y-6">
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
                  "หรือไปแท็บแชทแปลภาษาเพื่อแปลตรงตัวเป็นไทยและคุยต่อได้หลายรอบ",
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
        )}

        <BottomNav />

        <footer className="mt-12 border-t border-white/5 pt-6 text-center text-xs text-slate-600">
          API key ของคุณอยู่ในเบราว์เซอร์เท่านั้น · ไม่มีการเก็บ key บนเซิร์ฟเวอร์
        </footer>
      </div>
    </main>
  );
}

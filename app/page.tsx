"use client";

import { useState, type ReactNode } from "react";
import {
  buildPrompt,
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
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7L19 16z" />
      <path d="M5 3l.5 1.4L7 5l-1.5.5L5 7l-.5-1.5L3 5l1.5-.6L5 3z" />
    </svg>
  );
}

function CopyIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17L17 7M8 7h9v9" />
    </svg>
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
    <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/20 backdrop-blur sm:p-7">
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
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<PromptMode>("detailed");
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = () => {
    const value = input.trim();
    if (!value) return;
    setOutput(buildPrompt(value, mode));
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!output) return;
    await copyToClipboard(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleRulesCopy = async () => {
    await copyToClipboard(LANGUAGE_REQUIREMENTS);
  };

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <div className="pointer-events-none absolute -top-48 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[380px] w-[380px] rounded-full bg-cyan-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <header className="mb-10 flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
                <SparklesIcon className="h-6 w-6" />
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-200">
                Prototype
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Translate Prompt{" "}
              <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
                to AI Prompt
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-400">
              เปลี่ยนคำสั่งธรรมดาให้เป็น AI Prompt ภาษาอังกฤษระดับมืออาชีพ
              พร้อมกำหนดให้ AI ตอบกลับเป็นภาษาไทยเสมอ
            </p>
          </div>
          <a
            href="https://chatgpt.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white"
          >
            เปิด ChatGPT
            <ArrowIcon className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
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
                  className="text-xs font-medium text-indigo-300 transition hover:text-indigo-200"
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
                      className={`relative rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-indigo-400/60 bg-indigo-500/10 shadow-lg shadow-indigo-950/40"
                          : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold ${active ? "text-white" : "text-slate-200"}`}
                        >
                          {item.title}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            active
                              ? "bg-indigo-400/20 text-indigo-200"
                              : "bg-white/5 text-slate-500"
                          }`}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-400">
                        {item.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={!input.trim()}
                className="mt-5 w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-900/40 transition hover:from-indigo-400 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                Generate AI Prompt
              </button>
              <p className="mt-3 text-center text-xs text-slate-500">
                จะสร้างคำสั่งสำหรับ ChatGPT ไม่ได้เรียกใช้ API จากภายนอก
              </p>
            </Section>

            <Section number={3} title="ผลลัพธ์ Prompt ภาษาอังกฤษ">
              {output ? (
                <div className="animate-fade-up">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_2px_rgba(52,211,153,0.5)]" />
                      พร้อมคัดลอกไปวางใน ChatGPT
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10"
                    >
                      {copied ? (
                        <CheckIcon className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <CopyIcon className="h-3.5 w-3.5" />
                      )}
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
                      ผลลัพธ์จะปรากฏหลังจากกด Generate AI Prompt
                      โดยระบบจะสร้าง Prompt ภาษาอังกฤษและกำหนดให้ AI ตอบภาษาไทย
                    </p>
                  </div>
                </div>
              )}
            </Section>
          </div>

          <aside className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-500/15 text-sm text-rose-300 ring-1 ring-inset ring-rose-400/20">
                  !
                </span>
                <h2 className="text-sm font-semibold text-slate-100">
                  กฎสำคัญที่ควรฝังในทุก Prompt
                </h2>
              </div>
              <pre className="overflow-x-auto rounded-2xl border border-white/5 bg-slate-950/70 p-3.5 font-mono text-[11px] leading-relaxed text-slate-400">
                {LANGUAGE_REQUIREMENTS}
              </pre>
              <button
                type="button"
                onClick={handleRulesCopy}
                className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-indigo-300 transition hover:text-indigo-200"
              >
                <CopyIcon className="h-3.5 w-3.5" />
                คัดลอกกฎภาษา
              </button>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur sm:p-6">
              <h2 className="mb-4 text-sm font-semibold text-slate-100">
                วิธีใช้งาน
              </h2>
              <ol className="space-y-4">
                {[
                  "พิมพ์คำสั่งของคุณได้ทุกภาษา (ภาษาไทยก็ได้)",
                  "เลือก รูปแบบ Prompt ที่ต้องการ แล้วกด Generate",
                  "คัดลอกผลลัพธ์ไปวางใน ChatGPT — Prompt ภาษาอังกฤษจะปรากฏในข้อความถัดไป",
                ].map((text, index) => (
                  <li key={text} className="flex gap-3">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/5 text-[10px] font-bold text-slate-400">
                      {index + 1}
                    </span>
                    <p className="text-xs leading-relaxed text-slate-400">
                      {text}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>

        <footer className="mt-12 border-t border-white/5 pt-6 text-center text-xs text-slate-600">
          ทำงานบนเบราว์เซอร์เท่านั้น · ไม่มีการเชื่อมต่อ AI API ภายนอก
        </footer>
      </div>
    </main>
  );
}

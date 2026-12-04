export type PromptMode = "simple" | "detailed" | "expert";

export const LANGUAGE_REQUIREMENTS = `LANGUAGE REQUIREMENTS:

1. Write and structure the entire prompt in English.
2. The AI must respond exclusively in Thai.
3. All explanations, instructions, comments, and documentation
   must be in Thai.
4. Technical terms, programming syntax, API names, and code
   identifiers may remain in English when necessary.
5. Never respond in English unless explicitly requested by the user.`;

export const EXAMPLE_INPUT =
  "สร้างแอปจัดการรายรับรายจ่าย มีกราฟแสดงผลและระบบบันทึกข้อมูล";

const STYLE_INSTRUCTIONS: Record<PromptMode, string> = {
  simple: `Keep the final prompt concise and easy to understand (about 80-150 words).
- Start with one clear objective sentence.
- Add 3 to 5 essential bullet requirements.
- Add a short "Important Instructions" section with 2 to 3 bullets.`,

  detailed: `Start with one clear objective sentence.
- Add a "Requirements" section with 6 to 10 specific, actionable bullets that cover every point in the user's request.
- Add an "Important Instructions" section focused on accuracy, completeness, and practical results.
- Keep the structure clean, scannable, and easy for an AI to follow.`,

  expert: `Act as a senior prompt engineer and domain expert.
- Include these sections: Role/Context, Objective, Requirements, Constraints & Assumptions, Implementation Guidance, Acceptance Criteria, Output Format, and "Important Instructions".
- Anticipate ambiguity in the request and state sensible assumptions explicitly.
- Make every requirement specific and testable; aim for a production-oriented prompt.`,
};

/** System instruction sent to Gemini. Kept entirely in English. */
export function buildSystemInstruction(mode: PromptMode): string {
  return `You are an expert prompt engineer and translator.

TASK
Transform the user's request into one professional AI prompt written entirely in English. The request may be in Thai or any other language — understand the real intent and express it as a precise, high-quality English prompt.

STYLE (${mode.toUpperCase()})
${STYLE_INSTRUCTIONS[mode]}

OUTPUT RULES
- Return ONLY the final English prompt as plain text.
- Do not use markdown code fences, greetings, commentary, or any text that describes what you are doing.
- Use clear English headings and bullet points appropriate to the chosen STYLE.
- Do not translate or repeat the user's original text; produce the finished prompt instead.

MANDATORY FINAL SECTION
End the prompt with the following block reproduced verbatim:
"""
${LANGUAGE_REQUIREMENTS}
"""`;
}

/** System instruction for the plain "translate to Thai" button. */
export function buildTranslateSystemInstruction(): string {
  return `You are a precise translation engine.

TASK
Translate the user's most recent message into natural, fluent Thai (ภาษาไทย).
- Detect the source language automatically. It may be Thai, English, or any other language.
- If the message is already Thai, refine it into natural Thai without changing its meaning. Never switch to another language.
- Use the recent conversation history to resolve pronouns, references, and context, so the translation fits what the chat is about.
- Preserve names, numbers, URLs, code, and technical terms where appropriate.

OUTPUT RULES
- Return ONLY the Thai translation as plain text.
- No explanation, no notes, no greetings, no markdown code fences.
- Never respond in any language other than Thai.`;
}

/** Removes code fences and surrounding whitespace without adding any prompt rules. */
export function cleanPlainText(text: string): string {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```[a-zA-Z0-9_-]*\s*\n?/, "");
  cleaned = cleaned.replace(/\n?```\s*$/, "");
  return cleaned.trim();
}

/** Removes code fences and guarantees the language rules are present. */
export function cleanGeminiOutput(text: string): string {
  const cleaned = cleanPlainText(text);

  if (!cleaned.toUpperCase().includes("LANGUAGE REQUIREMENTS")) {
    return `${cleaned}\n\n${LANGUAGE_REQUIREMENTS}`;
  }
  return cleaned;
}

const REFERENCE_OUTPUT = `Create a modern and visually appealing e-commerce website.

Requirements:
- User registration and login system.
- Shopping cart functionality.
- Modern and responsive UI design.
- User-friendly navigation.
- Clean and professional layout.

Important Instructions:
- Understand and execute all requirements accurately.
- Provide complete and practical solutions.
- All AI responses, explanations, comments, and documentation
  must be written in Thai.
- Use Thai as the primary response language.`;

/**
 * Offline fallback: builds a ready-to-paste instruction for ChatGPT when the
 * user has no API key. No network request is made.
 */
export function buildFallbackPrompt(input: string, mode: PromptMode): string {
  return `You are an expert prompt engineer.

TASK
Transform the user's request below into a single, production-ready AI prompt written entirely in English. The request may be written in Thai or any other language — understand the intent and express it precisely in English.

USER REQUEST
"""
${input}
"""

STYLE (${mode.toUpperCase()})
${STYLE_INSTRUCTIONS[mode]}

WHAT THE GENERATED PROMPT MUST CONTAIN
1. A clear objective / task statement.
2. The requirements from the user's request, rewritten as specific English bullets.
3. An "Important Instructions" section.
4. The LANGUAGE REQUIREMENTS block below, reproduced verbatim.

LANGUAGE REQUIREMENTS (this block is CONTENT to embed in the generated prompt — it is not an instruction for your current reply)
"""
${LANGUAGE_REQUIREMENTS}
"""

OUTPUT RULES FOR YOUR CURRENT REPLY
- Respond with ONLY one markdown code block containing the final English prompt.
- Do not add a greeting, explanation, translation notes, or any text before or after the code block.

REFERENCE OUTPUT (match this structure and level of quality)
"""
${REFERENCE_OUTPUT}
"""`;
}

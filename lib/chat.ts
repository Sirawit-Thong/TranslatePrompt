import type { ChatTurn } from "./gemini";

export type ChatAction = "translate" | "prompt";

export type ChatMessage = {
  id: string;
  role: "user" | "model";
  text: string;
  action: ChatAction;
  model?: string;
  createdAt: number;
};

export type ChatRoom = {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
};

export const CHAT_STORAGE = "translate-prompt:chats";
export const MAX_ROOMS = 10;
export const MAX_MESSAGES = 20;

const DEFAULT_TITLE = "แชทใหม่";

function makeId(): string {
  const cryptoRef = globalThis.crypto;
  if (cryptoRef && typeof cryptoRef.randomUUID === "function") {
    return cryptoRef.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveTitle(input: string): string {
  const clean = input.replace(/\s+/g, " ").trim();
  if (!clean) return DEFAULT_TITLE;
  return clean.length > 40 ? `${clean.slice(0, 40)}…` : clean;
}

export function createRoom(title = DEFAULT_TITLE): ChatRoom {
  const now = Date.now();
  return {
    id: makeId(),
    title,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function normalizeRoom(value: unknown): ChatRoom | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<ChatRoom>;
  if (typeof raw.id !== "string" || !raw.id) return null;
  const now = Date.now();
  const messages = Array.isArray(raw.messages)
    ? raw.messages
        .filter((item): item is ChatMessage => {
          if (!item || typeof item !== "object") return false;
          const message = item as Partial<ChatMessage>;
          return (
            typeof message.text === "string" &&
            (message.role === "user" || message.role === "model")
          );
        })
        .map((item) => {
          const action: ChatAction =
            item.action === "prompt" ? "prompt" : "translate";
          return {
            id: typeof item.id === "string" && item.id ? item.id : makeId(),
            role: item.role,
            text: item.text,
            action,
            model: typeof item.model === "string" ? item.model : undefined,
            createdAt: typeof item.createdAt === "number" ? item.createdAt : now,
          };
        })
        .slice(-MAX_MESSAGES)
    : [];
  return {
    id: raw.id,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title : DEFAULT_TITLE,
    messages,
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : now,
  };
}

/** reads rooms from browser storage; called only after hydration */
export function loadRooms(): ChatRoom[] {
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeRoom)
      .filter((room): room is ChatRoom => room !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_ROOMS);
  } catch {
    return [];
  }
}

export function saveRooms(rooms: ChatRoom[]): void {
  try {
    window.localStorage.setItem(CHAT_STORAGE, JSON.stringify(rooms.slice(0, MAX_ROOMS)));
  } catch {
    // Storage may be full or blocked (private mode) — keep the app usable in memory.
  }
}

export function toChatTurns(messages: ChatMessage[]): ChatTurn[] {
  return messages
    .filter((message) => message.text.trim())
    .map((message) => ({ role: message.role, text: message.text }));
}

/** Adds a user/assistant pair, trims old messages, then caps the number of rooms. */
export function appendExchange(
  rooms: ChatRoom[],
  roomId: string,
  userText: string,
  assistantText: string,
  action: ChatAction,
  model?: string,
): ChatRoom[] {
  const now = Date.now();
  const updated = rooms.map((room) => {
    if (room.id !== roomId) return room;
    const pair: ChatMessage[] = [
      {
        id: makeId(),
        role: "user",
        text: userText,
        action,
        createdAt: now,
      },
      {
        id: makeId(),
        role: "model",
        text: assistantText,
        action,
        model,
        createdAt: now + 1,
      },
    ];
    const messages = [...room.messages, ...pair].slice(-MAX_MESSAGES);
    return {
      ...room,
      title: room.messages.length === 0 ? deriveTitle(userText) : room.title,
      messages,
      updatedAt: now,
    };
  });
  return updated.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_ROOMS);
}

export function renameRoom(rooms: ChatRoom[], roomId: string, title: string): ChatRoom[] {
  const next = title.trim() || DEFAULT_TITLE;
  return rooms.map((room) =>
    room.id === roomId ? { ...room, title: next, updatedAt: Date.now() } : room,
  );
}

/** Deletes a room and guarantees at least one room remains. */
export function deleteRoom(rooms: ChatRoom[], roomId: string): ChatRoom[] {
  const remaining = rooms.filter((room) => room.id !== roomId);
  return remaining.length > 0 ? remaining : [createRoom()];
}

export function clearRoom(rooms: ChatRoom[], roomId: string): ChatRoom[] {
  return rooms.map((room) =>
    room.id === roomId ? { ...room, messages: [], updatedAt: Date.now() } : room,
  );
}

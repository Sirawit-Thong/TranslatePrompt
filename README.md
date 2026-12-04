# TranslatePrompt

เว็บแปลข้อความเป็น **ภาษาไทยแบบตรงตัว** หรือแปลคำสั่งเป็น **AI Prompt ภาษาอังกฤษระดับมืออาชีพ** ที่ฝังกฎให้ AI ตอบกลับเป็นภาษาไทยเสมอ — ในแชทหลายห้องที่ AI จำบริบทการสนทนาได้

รันด้วย Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4

## วิธีใช้งาน

1. รับ **Gemini API key ฟรี** จาก [Google AI Studio](https://aistudio.google.com/app/apikey)
2. กรอก key ในหน้าเว็บ (key เก็บใน `localStorage` ของเบราว์เซอร์นี้เท่านั้น)
3. เปิดแท็บ **แชทแปลภาษา** (เป็นหน้าเริ่มต้น) พิมพ์ข้อความ แล้วกด **แปลเป็นภาษาไทย** หรือ **สร้าง Prompt**
4. AI จะใช้ประวัติในห้องนั้นเป็นบริบท จึงคุยต่อได้โดยไม่ต้องอธิบายซ้ำ
5. กด **แชทใหม่** เพื่อแยกบริบทเรื่องอื่น หรือสลับห้องจากแถบด้านซ้าย/ด้านบน
6. แท็บ **สร้าง Prompt** ยังใช้งานแบบเดิมได้ และผลลัพธ์จะถูกบันทึกในห้องแชทที่กำลังเปิดอยู่ด้วย

## แชทแปลภาษาและการจำระยะสั้น

| รายการ | ค่าที่ตั้งไว้ |
| --- | --- |
| ปุ่มแปลอย่างเดียว | `แปลเป็นภาษาไทย` — ตรวจจับภาษาต้นทางอัตโนมัติ แปลตรงตัวเป็นไทย ไม่แต่งเป็น Prompt และไม่เติมกฎภาษาลงในผลลัพธ์ |
| ปุ่มสร้าง Prompt | ใช้ system instruction เดิม (simple/detailed/expert) มี `LANGUAGE REQUIREMENTS` กำกับเหมือนเดิม |
| การส่งบริบท | ทุกครั้งที่กดปุ่ม จะแนบประวัติล่าสุดของห้องใน `contents` ของ Gemini (`user`/`model` สลับกัน เริ่มด้วย `user`) |
| จำนวนห้อง | สูงสุด 10 ห้อง เก็บใน `localStorage` key `translate-prompt:chats` |
| จำนวนข้อความ | สูงสุด 20 ข้อความล่าสุดต่อห้อง ข้อความเก่าถูกตัดออกอัตโนมัติ |
| จัดการห้อง | สร้าง / เปลี่ยนชื่อ / ลบ / ล้างประวัติ / คัดลอกข้อความ |
| โมเดล | ใช้โมเดลที่เลือกและ fallback อัตโนมัติเหมือนหน้าสร้าง Prompt |

> ประวัติถูกเก็บเฉพาะในเบราว์เซอร์นี้ โดยร่วมกับ API key ที่อยู่ใน `localStorage` (ไม่ส่งผ่านเซิร์ฟเวอร์ของแอป)

### รายการโมเดลอัตโนมัติ

เมื่อกรอก key แล้ว แอปจะเรียก `GET /v1beta/models` เพื่อดึงรายการโมเดลที่บัญชีคุณใช้งานได้จริง
แล้วกรองเฉพาะโมเดลที่รองรับ `generateContent` (ตัดโมเดลภาพ / เสียง / embedding ออก)
จะมีโมเดลใหม่เพิ่มเมื่อไหร่ก็แสดงโดยอัตโนมัติ โดยไม่ต้องแก้โค้ด — กดปุ่มรีเฟรชข้างช่องเลือกโมเดลเพื่อโหลดใหม่ได้

### การตั้งค่าโมเดลหลัก (Gemini 2.5 Flash)

| รายการ | ค่าที่ตั้งไว้ |
| --- | --- |
| โมเดลหลัก | `gemini-2.5-flash` (ทุกคำสั่งถูกส่งไปที่โมเดลนี้โดยอัตโนมัติ ไม่ต้องเลือกเอง) |
| `thinkingBudget` | `0` — ปิด reasoning เพื่อลด latency และเพิ่ม throughput |
| `maxOutputTokens` | `4096` สำหรับโมเดลหลัก (โมเดลอื่น `8192`) |
| Retry ต่อโมเดล | 3 ครั้ง สำหรับ high demand / quota (หน่วง 0.7s → 1.4s) |
| Fallback อัตโนมัติ | `gemini-2.5-flash-lite` → `gemini-2.0-flash` → `gemini-3.6-flash` → `gemini-3.1-flash-lite` → โมเดลอื่นที่บัญชีเรียกใช้ได้ (404/400 ที่แจ้งว่าไม่มีโมเดลจะไม่หยุด แต่ลองตัวถัดไปทันที) |
| ตรวจสอบความพร้อม | เปรียบเทียบกับรายการจาก `GET /v1beta/models` ตอนกรอก key |
| บันทึกการใช้งาน | แสดงชื่อโมเดลที่ใช้จริงใต้ผลลัพธ์ พร้อมแจ้งเตือนเมื่อสลับ fallback |

กำหนดค่าได้ที่ `lib/gemini.ts` (`DEFAULT_MODEL`, `FALLBACK_MODELS`, `tryModel`) และสถานะที่ `app/page.tsx`

> หมายเหตุ: `gemini-2.5-flash` ถูกกำหนดเป็นโมเดลหลักตามการตั้งค่าของระบบ แม้บางบัญชีอาจไม่มี free tier สำหรับโมเดลนี้ ระบบจะแจ้งเตือนและสลับไปโมเดลสำรองอัตโนมัติหากเรียกใช้ไม่ได้
> API ไม่ได้ระบุว่าโมเดลใดอยู่ใน free tier ตรวจสอบโควต้า/ค่าใช้จ่ายใน Google AI Studio ก่อนใช้งาน

หาก Gemini ตอบว่า **high demand** หรือโควต้าเต็ม ระบบจะ retry แล้วสลับโมเดลให้เอง โดยยังแสดงปุ่ม **ลองใหม่** / **ลองโมเดลอื่น** ให้ใช้ด้วย

หากไม่มี API key สามารถกด **"สร้างคำสั่งให้ ChatGPT แทน"** เพื่อได้ meta-prompt ไปวางใน ChatGPT แบบไม่ต้องเชื่อม API (ทำงานฝั่งเบราว์เซอร์ล้วน ๆ)

## รูปแบบ Prompt

- **Simple** — กระชับ เข้าใจง่าย
- **Detailed** — รายละเอียดครบถ้วน
- **Expert** — ระดับผู้เชี่ยวชาญ (Role/Context, Constraints, Acceptance Criteria ฯลฯ)

ทุก Prompt ที่สร้างจะมีบล็อกนี้กำกับเสมอ:

```
LANGUAGE REQUIREMENTS:

1. Write and structure the entire prompt in English.
2. The AI must respond exclusively in Thai.
3. All explanations, instructions, comments, and documentation
   must be in Thai.
4. Technical terms, programming syntax, API names, and code
   identifiers may remain in English when necessary.
5. Never respond in English unless explicitly requested by the user.
```

## ความปลอดภัยของ key

- เรียก `generativelanguage.googleapis.com` **จากเบราว์เซอร์โดยตรง** ด้วย header `x-goog-api-key`
- key ไม่ถูกส่งผ่านเซิร์ฟเวอร์ของแอป และไม่ถูก commit ลง repository
- key ถูกเก็บเฉพาะใน `localStorage` ของเบราว์เซอร์ที่กรอก (ล้างได้จาก DevTools)

## PWA และ Responsive UI

- มี `app/manifest.ts` (ชื่อแอป, `standalone`, `theme_color`, ไอคอน 192/512 แบบ `any` และ `maskable`)
- มี `public/sw.js`: หน้าเว็บใช้ network-first พร้อม fallback ออฟไลน์, ไฟล์ static ใช้ stale-while-revalidate, ไม่-cache คำขอ Gemini API
- มี `public/offline.html` เป็นหน้าสำรองเมื่อออฟไลน์และยังไม่มีแคช
- มีปุ่ม **ติดตั้งแอป** (Chromium) และคำแนะนำ **เพิ่มในหน้าจอโฮม** สำหรับ iOS
- รองรับจอ 320px+ พร้อมแถบนำทางด้านล่างบนมือถือ, ปุ่มแตะอย่างน้อย 48×48px, safe-area และลด animation ตาม `prefers-reduced-motion`

> Service worker ทำงานได้เฉพาะบน HTTPS (หรือ localhost)

## เริ่มต้นใช้งานสำหรับนักพัฒนา

```bash
npm install
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000)

คำสั่งอื่น:

```bash
npm run build      # production build
npm run start      # production server
npm run typecheck  # ตรวจ TypeScript
```

## โครงสร้าง

```
app/
  layout.tsx     # metadata, font, global CSS
  page.tsx       # UI ทั้งหมด: แท็บแชท + สร้าง Prompt (Client Component)
  globals.css    # Tailwind + theme
  icon.svg
lib/
  gemini.ts      # เรียก Gemini REST + จัดการ error + สร้าง contents จากประวัติแชท
  prompt.ts      # system instruction, กฎภาษา, offline fallback
  chat.ts        # ห้องแชท/ข้อความ + localStorage + การตัดประวัติระยะสั้น
```

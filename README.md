# TranslatePrompt

เว็บแปลคำสั่ง (Prompt) จากภาษาไทยหรือภาษาใดก็ได้ เป็น **AI Prompt ภาษาอังกฤษระดับมืออาชีพ** ที่ฝังกฎให้ AI ตอบกลับเป็นภาษาไทยเสมอ

รันด้วย Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4

## วิธีใช้งาน

1. รับ **Gemini API key ฟรี** จาก [Google AI Studio](https://aistudio.google.com/app/apikey)
2. กรอก key ในหน้าเว็บ (key เก็บใน `localStorage` ของเบราว์เซอร์นี้เท่านั้น)
3. พิมพ์คำสั่ง เลือกรูปแบบ Prompt แล้วกด **แปลเป็น AI Prompt ภาษาอังกฤษ**
4. คัดลอกผลลัพธ์ไปใช้งาน

### รายการโมเดลอัตโนมัติ

เมื่อกรอก key แล้ว แอปจะเรียก `GET /v1beta/models` เพื่อดึงรายการโมเดลที่บัญชีคุณใช้งานได้จริง
แล้วกรองเฉพาะโมเดลที่รองรับ `generateContent` (ตัดโมเดลภาพ / เสียง / embedding ออก)
จะมีโมเดลใหม่เพิ่มเมื่อไหร่ก็แสดงโดยอัตโนมัติ โดยไม่ต้องแก้โค้ด — กดปุ่มรีเฟรชข้างช่องเลือกโมเดลเพื่อโหลดใหม่ได้

> หมายเหตุ: API ไม่ได้บอกว่าโมเดลใดอยู่ใน free tier จึงแสดงทุกโมเดลที่เรียกใช้ได้ ตรวจสอบโควต้า/ค่าใช้จ่ายใน Google AI Studio ก่อนใช้งาน
> หากโหลดรายการไม่สำเร็จ ระบบจะใช้รายการสำรอง (`gemini-3.6-flash`, `gemini-3.1-flash-lite`)

หาก Gemini ตอบว่า **high demand** หรือโควต้าเต็ม ระบบจะ retry อัตโนมัติ 3 ครั้ง แล้วแสดงข้อความภาษาไทยพร้อมปุ่ม **ลองใหม่** / **ลองโมเดลอื่น**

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
  page.tsx       # UI ทั้งหมด (Client Component)
  globals.css    # Tailwind + theme
  icon.svg
lib/
  gemini.ts      # เรียก Gemini REST + จัดการ error
  prompt.ts      # system instruction, กฎภาษา, offline fallback
```

# TranslatePrompt

เครื่องมือ **Translate Prompt to AI Prompt** — เปลี่ยนคำสั่งภาษาไทยหรือภาษาใดก็ได้ให้เป็นคำสั่ง (Prompt) ที่ส่งให้ ChatGPT เพื่อสร้าง Prompt ภาษาอังกฤษระดับมืออาชีพ โดยฝังกฎให้ AI ตอบกลับเป็นภาษาไทยเสมอ

## หลักการทำงาน

แอปทำงานฝั่ง Client ล้วน ๆ **ไม่ได้เรียกใช้ AI API จากภายนอก** ของที่สร้างขึ้นคือ "คำสั่งสำหรับ ChatGPT" (meta-prompt) ที่ผู้ใช้คัดลอกไปวางใน ChatGPT แล้ว ChatGPT จะตอบกลับด้วย Prompt ภาษาอังกฤษในข้อความถัดไป

### คุณสมบัติ

- ช่องพิมพ์คำสั่งได้ทุกภาษา พร้อมตัวอย่างและนับตัวอักษร
- รูปแบบ Prompt 3 แบบ
  - **Simple** — กระชับ เข้าใจง่าย
  - **Detailed** — รายละเอียดครบถ้วน
  - **Expert** — ระดับผู้เชี่ยวชาญ
- ปุ่ม Generate AI Prompt และคัดลอกผลลัพธ์
- กฎภาษา (LANGUAGE REQUIREMENTS) แสดงแยกและฝังไว้ในทุก Prompt ที่สร้าง

## เริ่มต้นใช้งาน

```bash
npm install
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000)

## คำสั่งอื่น ๆ

```bash
npm run build      # สร้าง production build
npm run start      # รัน production server
npm run typecheck  # ตรวจ TypeScript
```

## โครงสร้าง

```
app/
  layout.tsx     # metadata, font, global CSS
  page.tsx       # UI ทั้งหมด (Client Component)
  globals.css    # Tailwind + theme
lib/
  prompt.ts      # template และกฎภาษาที่ใช้สร้าง Prompt
```

## เทคโนโลยี

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4

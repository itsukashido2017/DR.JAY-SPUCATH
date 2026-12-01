# Orbit — GitHub Pages edition

เว็บแชท AI ภาษาอังกฤษแบบ static ไม่มี backend ไม่มีสมาชิก ไม่มี API key และไม่บันทึกประวัติ แต่ละคำถามเริ่มใหม่ เหลือเฉพาะคำถาม/คำตอบล่าสุดบนจอ รีเฟรชแล้วหาย

## เปิดบนเครื่อง

```powershell
python server.py
```

เปิด http://127.0.0.1:8000 แล้วกด Load AI → Download & load AI รอโหลดเสร็จแล้วส่งคำถาม
Python เป็นเพียงตัวเปิดไฟล์ static สำหรับ preview ไม่ประมวลผล AI ไม่ต้องใช้ Python บน GitHub Pages

## ขึ้น GitHub Pages

1. สร้าง repository สำหรับ Orbit แล้วอัปโหลด `public/` และ `.github/workflows/pages.yml` โดยคงโครงสร้างโฟลเดอร์ไว้
2. ไป Settings → Pages → Build and deployment → Source เลือก **GitHub Actions**
3. Push เข้า branch `main` หรือ `master` หรือไป Actions → **pages build and deployment** → Run workflow
4. เมื่อ deployment สำเร็จ เปิด URL ที่แสดงใน Settings → Pages

Workflow deploy เฉพาะ `public/` ไม่ส่ง Python, ฐานข้อมูลเก่า หรือไฟล์ทดสอบขึ้นเว็บ ใช้ relative paths จึงรองรับ URL แบบ `https://username.github.io/repository/` ไม่ต้อง npm install หรือ build และไม่ต้องตั้ง secrets
Repository: https://github.com/itsukashido2017/Orbit
URL เมื่อ deploy สำเร็จ: https://itsukashido2017.github.io/Orbit/

## AI และข้อจำกัด

- WebLLM 0.2.79 โหลด `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` ทำงานใน Web Worker บน GPU ของผู้ใช้
- ต้องรองรับ WebGPU และ shader-f16 พร้อม GPU memory ราว 2 GB บวกพื้นที่สำหรับ browser; แนะนำทดสอบเครื่องจริงที่จะใช้ส่งงาน
- ดาวน์โหลดโมเดลหลายร้อย MB ครั้งแรก อาจใช้เวลาหลายนาที มี progress และปุ่มยกเลิก
- โมเดล/ไลบรารีดาวน์โหลดจาก jsDelivr, Hugging Face และ GitHub ต้องมีอินเทอร์เน็ตครั้งแรก อาจต้องดาวน์โหลดใหม่ถ้า browser ล้าง cache
- ไม่มี API fee แต่ใช้เน็ตและทรัพยากรเครื่อง โมเดลขนาดเล็กตอบง่ายๆ ได้ แต่ไม่รับประกันความสามารถเท่าระบบ AI ขนาดใหญ่
- ไม่ค้นเว็บ ไม่วิเคราะห์ภาพ รองรับ TXT UTF-8 และ PDF ที่มีข้อความเลือกได้ (ไม่ทำ OCR) สูงสุด 2 MB / 5 หน้า และข้อความที่สกัดได้ไม่เกิน 2,000 bytes
- คำถามรวมไฟล์ไม่เกิน 2,400 UTF-8 bytes เพื่อเหลือ context สำหรับคำตอบ จำกัดคำตอบ 512 tokens
- คำถามใหม่ไม่เห็นคำถามเก่า `resetChat()` ก่อนและหลังทุกคำตอบ ไม่มี localStorage/sessionStorage/cookie เก็บบทสนทนา cache ของโมเดลไม่ใช่ประวัติผู้ใช้
- Stop หยุด Worker ทันที ต้อง Load AI ใหม่ แต่ใช้ cache ของโมเดลซ้ำได้
- หากอุปกรณ์ไม่รองรับ จะแจ้ง error ไม่แสดงคำตอบจำลองแทน AI

โค้ด backend เก่าถูกแทนที่แล้ว โฟลเดอร์ `data/` เก่าถ้ามีไม่ได้ใช้งานและถูก ignore อย่าอัปโหลดข้อมูลเก่านั้นไป GitHub

## ทดสอบ

```powershell
python -m unittest discover -s tests -v
node --check public/app.js
node --check public/ai-worker.js
node --test tests/worker.test.mjs
```

ทดสอบ static paths, deployment scope และ worker streaming/reset ด้วย mock engine แยกจากการทดสอบ inference จริงบน GPU

## แหล่งอ้างอิงและสิทธิ์ใช้งาน

- WebLLM: https://webllm.mlc.ai/docs/user/basic_usage.html (Apache 2.0)
- โมเดล: https://huggingface.co/mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC
- Qwen license: https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct/blob/main/LICENSE
- PDF.js: https://github.com/mozilla/pdf.js (Apache 2.0)
- GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages

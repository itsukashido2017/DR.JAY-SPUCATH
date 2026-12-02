# DR.JAY SPUCATH — Cloud AI on GitHub Pages

ชื่อแอป: **DR.JAY SPUCATH** ตามข้อกำหนดอาจารย์ (repository และลิงก์เว็บใช้ DR.JAY-SPUCATH)

เว็บแชท AI ภาษาอังกฤษสำหรับงานนักศึกษา เปิดบนมือถือและคอมพิวเตอร์ได้ ไม่ต้องมี GPU หรือดาวน์โหลดโมเดล ไม่มีบัญชีผู้ใช้และไม่เก็บประวัติ แต่ละคำถามเริ่มใหม่ รีเฟรชแล้วข้อความบนจอหาย

- เว็บ: https://itsukashido2017.github.io/DR.JAY-SPUCATH/
- Repository: https://github.com/itsukashido2017/DR.JAY-SPUCATH
- AI endpoint: https://orbit-ai.ochigamerjack.workers.dev/chat

## โครงสร้าง

`public/` เป็นหน้าเว็บ static บน GitHub Pages ส่งคำถามไป `cloudflare/worker.mjs` ซึ่งเรียก Workers AI ผ่าน binding `AI` และส่งคำตอบทยอยกลับแบบ SSE ใช้โมเดลเดียว `@cf/meta/llama-3.3-70b-instruct-fp8-fast` ไม่มี API key ในหน้าเว็บ

## เปิดบนเครื่อง

```powershell
python server.py
```

เปิด http://127.0.0.1:8000 แล้วพิมพ์คำถามได้เลย ต้องมีอินเทอร์เน็ตเพื่อเรียก AI

## การ deploy

GitHub Settings → Pages → Source: GitHub Actions แล้ว push เข้า `main` Workflow **pages build and deployment** จะตรวจ JavaScript และ deploy เฉพาะ `public/` ใช้ relative paths รองรับ URL ใต้ชื่อ repository

Worker แยก deploy ผ่าน Cloudflare Dashboard: เปิด `orbit-ai` → Edit code → วางเนื้อหา `cloudflare/worker.mjs` → Deploy โดยมี Workers AI binding ชื่อ `AI` อยู่แล้ว การ push GitHub จะอัปเดตเฉพาะหน้าเว็บ ไม่อัปเดต Worker อัตโนมัติ

สำหรับบัญชีใหม่ สร้าง Worker เพิ่ม binding `AI` แล้วแก้ API URL ใน `public/app.js` และ allowed origins ใน Worker ให้ตรงกับโดเมนเว็บ หากใช้ Wrangler มี config ที่ `cloudflare/wrangler.jsonc`

## ฟรีและข้อจำกัด

ตรวจสอบบัญชีเป็น Workers **Free** แล้วเมื่อ 1 ธันวาคม 2026 มีโควตา Workers AI รวม 10,000 neurons ต่อวันต่อบัญชี เมื่อหมดจะใช้งานไม่ได้จนโควตารีเซ็ต 00:00 UTC (07:00 เวลาไทย) จำนวนคำถามขึ้นกับความยาวข้อความ ไม่ได้ใช้ฟรีแบบไม่จำกัด อย่าอัปเกรดเป็น Paid หากต้องการคงค่าใช้จ่ายเป็นศูนย์

- ตอบคำถามทั่วไปภาษาอังกฤษ ไม่มีการค้นเว็บสด คำตอบอาจผิดได้
- รองรับ TXT UTF-8 และ PDF ที่มีข้อความเลือกได้ สูงสุด 2 MB / 5 หน้า / ข้อความสกัด 12,000 UTF-8 bytes ไม่รองรับภาพ, OCR, Word หรือ Excel
- คำถามรวมไฟล์สูงสุด 16,000 bytes จำกัดคำตอบ 768 tokens
- Stop ยกเลิกการรับคำตอบในเบราว์เซอร์ แต่ไม่ได้รับประกันหยุด compute ที่ผู้ให้บริการทันที
- มีการจำกัด burst แบบ best-effort ต่อ IP ในแต่ละ Worker isolate ที่ 6 ครั้งต่อนาที ไม่ใช่ระบบ rate limit ทั่วโลก
- Endpoint เป็นสาธารณะ ไม่มี login; CORS ไม่ใช่ระบบยืนยันตัวตน ผู้ใช้อื่นอาจใช้โควตาร่วมจนหมดได้

## ข้อมูลผู้ใช้

แอปไม่บันทึกข้อความลงฐานข้อมูล, localStorage, sessionStorage หรือ cookie แสดงเฉพาะคำถามและคำตอบล่าสุดในหน่วยความจำ คำถามและข้อความที่สกัดจากเอกสารถูกส่งให้ Cloudflare Workers AI ประมวลผล โค้ดไม่ log เนื้อหาบทสนทนา ผู้ให้บริการ Cloudflare/GitHub อาจประมวลผล metadata ตามนโยบายตนเอง PDF.js โหลดจาก jsDelivr

โฟลเดอร์ `data/` เก่าถ้ามีไม่ได้ใช้งานและถูก ignore อย่าอัปโหลดข้อมูลเก่านั้น

## ทดสอบ

```powershell
python -m unittest discover -s tests -v
node --check public/app.js
node --check public/stream.js
node --check cloudflare/worker.mjs
node --test tests/worker.test.mjs
```

ทดสอบ validation, CORS, ขนาดข้อมูล, rate limit, provider errors และ SSE ที่แบ่ง UTF-8 ข้าม chunk รวมทั้งตรวจ static assets และขอบเขต deployment การทดสอบ unit ใช้ mock AI; ควรลองส่งคำถามกับ endpoint จริงหลังเปลี่ยนโมเดลหรือ deploy

## อ้างอิง

- Workers AI model: https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/
- Free quota: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Data usage: https://developers.cloudflare.com/workers-ai/platform/data-usage/
- PDF.js (Apache 2.0): https://github.com/mozilla/pdf.js
- GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages

# ArkHers Meta Review Demo — Handoff

วันที่: 2026-12-07
สถานะ: ยังไม่เสร็จสมบูรณ์; หยุดรอ App Secret และยืนยันปลายทางย้ายไฟล์

## เป้าหมาย
สร้างเว็บเดโม ArkHers จริงสำหรับ Meta App Review: Facebook Login → แสดงเพจที่ authorized → เลือกเพจ → เลือกวิดีโอ → โพสต์ Reel ผ่าน `/page_id/video_reels` → read-back permalink → ตรวจจากบัญชีนอกแอดมิน

## ไฟล์หลัก
- โปรเจกต์ปัจจุบัน: `C:\Affiliate Shopee\FB_API\arkhers-meta-review-demo`
- สเปก: `docs/design.md`
- แผน: `C:\Users\Mtetu\OneDrive\Desktop\H1\docs\superpowers\plans\2026-12-07-arkhers-meta-review-demo.md`
- Ledger: `docs/progress.md`
- Reviewer instructions: `docs/reviewer-instructions.md`
- Tunnel script: `scripts/start-demo.sh`

## ตรวจแล้ว
- `npm test` ผ่าน 18/18
- OAuth state protection, `/me/accounts` filtering, protected Page filtering
- Page token ฝั่ง server เท่านั้น
- Reels API start/upload/finish/read-back
- UI reviewer flow และ `/api/publish`
- พบ 9 เพจจาก API; มีเพจต้องห้าม Satun ID `1901807103402660`; target เหลือ 8 เพจ
- ArkHers App Review submission ID: `1683515703211310`
- สิทธิ์เป้าหมาย: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `public_profile`
- ไม่ใช้ `publish_video` สำหรับ Reels API

## สถานะ Meta
- แอป ArkHers ยังไม่ Live
- App Review ยังไม่ถูกส่งเสร็จ เพราะต้องกรอกคำอธิบายและแนบ screenshot/video ที่แสดงแอปจริง
- ยังไม่มีการโพสต์ Reel จริงและยังไม่มี external-account verification

## Blocker
ต้องสร้างไฟล์ local `.env` เองโดยไม่ส่ง App Secret ในแชท:
```env
META_APP_ID=1683437853219095
META_APP_SECRET=<ใส่ในเครื่องเท่านั้น>
META_REDIRECT_URI=https://<tunnel>/auth/callback
SESSION_SECRET=<สุ่มในเครื่อง>
```
จากนั้นรัน `bash scripts/start-demo.sh`, นำ callback URL ไปตั้งใน Meta, Login, ทดสอบ safe Page 1 เพจ, read-back และตรวจจากบัญชีนอกแอดมิน

Tunnel ทดสอบชั่วคราวที่เคยได้ (`https://upset-doors-accept.loca.lt`) ถูกยุติแล้ว ห้ามใช้ซ้ำ

## งานต่อ
1. บอสยืนยันปลายทางย้ายโปรเจกต์เป็น `C:\Affiliate Shopee\FB_API\arkhers-meta-review-demo`
2. ใส่ App Secret ใน `.env` local
3. เปิด tunnel จริงและตั้ง OAuth callback
4. ทดสอบ Reel จริง 1 เพจที่ปลอดภัย
5. ตรวจจากบัญชีคนนอก
6. อัดวิดีโอหลักฐาน Meta Review
7. บันทึก completion record หลัง public verification เท่านั้น

## ความปลอดภัย
- ห้ามส่ง App Secret/User token/Page token ในแชท
- ห้ามแตะ/โพสต์เพจ Satun ID `1901807103402660`
- ห้ามบันทึก token ลง source, browser localStorage หรือ log
- ยังไม่ได้ย้ายไฟล์ไป `C:\Affiliate Shopee` เพราะรอยืนยันปลายทาง
- มีไฟล์ที่สร้างผิดพาธโดยไม่ตั้งใจนอกขอบเขตที่อนุญาต: `C:\Users\Mtetu\OneDrive\OneDrive\Desktop\H1\arkhers-meta-review-demo\test\oauth-pages.test.js`; ห้ามลบจาก session นี้เพราะอยู่นอก H1 path ที่อนุญาต

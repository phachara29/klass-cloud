# Klass Cloud — ระบบจัดการห้องเรียนออนไลน์ (LMS)

ระบบห้องเรียนออนไลน์สำหรับครูและนักเรียน พัฒนาด้วย Next.js 14 (App Router), Tailwind CSS, Radix UI และ Supabase (PostgreSQL + Auth + Storage + Realtime)

---

## ฟีเจอร์หลัก

- **ระบบยืนยันตัวตนและจัดการสิทธิ์ (Auth + RLS)** — สมัครสมาชิก เข้าสู่ระบบ เปลี่ยนรหัสผ่าน แก้ไขโปรไฟล์ แยกสิทธิ์ครูผู้สอน นักเรียน และผู้ดูแลระบบ (`admin@gmail.com`)
- **จัดการรายวิชาและชั้นเรียน** — ครูสร้างวิชาพร้อมรหัส 6 หลัก, นักเรียนเข้าร่วม/ออกจากวิชาด้วยรหัส, ปุ่มคัดลอกรหัสวิชา
- **มอบหมายงานและสื่อการสอน** — กำหนดคะแนน กำหนดเวลาส่ง แนบไฟล์ (Supabase Storage Private Bucket `klass-files`) แนบลิงก์สื่อการสอน และแบ่งประเภทงานเดี่ยว / งานกลุ่ม
- **ระบบงานกลุ่ม (Group Assignments)** — นักเรียนสร้างกลุ่ม เชิญเพื่อนร่วมกลุ่ม ส่งงานร่วมกัน รับคะแนนและแจ้งเตือนร่วมกันทั้งกลุ่ม
- **ระบบส่งงาน ตรวจงาน และให้คะแนน** — แนบไฟล์/ลิงก์/คำตอบ ยกเลิกส่งก่อนตรวจ ส่งคืนให้แก้ไข และระบบแชทความคิดเห็นส่วนตัวแบบ Real-time
- **สมุดคะแนนและส่งออก CSV** — แสดงคะแนนทุกงานของนักเรียนทั้งห้อง ระบุสถานะส่งช้า และส่งออกไฟล์ CSV (UTF-8 BOM รองรับภาษาไทยใน Excel)
- **กระดานประกาศและการแจ้งเตือน Real-time** — โพสต์ประกาศพร้อมคอมเมนต์ และกระดิ่งแจ้งเตือนลิงก์ตรงไปยังหน้างานทันที
- **Admin Control Center (`/admin`)** — ดูรายวิชา งานที่สั่ง และการส่งงานของครูทุกคน กรองเจาะลึกตามครู → วิชา → งาน → การส่งงาน พร้อมจัดการสิทธิ์และลบข้อมูล

---

## การติดตั้งและใช้งานในเครื่อง (Local Development)

### 1. ติดตั้ง Dependencies

```bash
npm install
```

### 2. ตั้งค่า Supabase

1. สร้างโปรเจคใหม่ที่ [supabase.com](https://supabase.com)
2. ไปที่ **SQL Editor** → New query → วางโค้ดทั้งหมดจาก [supabase/schema.sql](supabase/schema.sql) → กด **Run**
3. สร้างบัญชีผู้ดูแลระบบใน Authentication (อีเมล `admin@gmail.com`) หรือสมัครผ่านหน้าเว็บ

### 3. ตั้งค่า Environment Variables

```bash
cp .env.local.example .env.local
```

กำหนดค่าใน `.env.local` (ได้จาก **Supabase Dashboard → Settings → API**):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 4. รัน Dev Server

```bash
npm run dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:8800`

---

## การ Deploy ขึ้น Vercel (Production)

1. Push โปรเจคขึ้น GitHub Repository
2. เข้า [vercel.com](https://vercel.com) → **Add New Project** → เลือก Repository
3. เพิ่ม Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. กด **Deploy**
5. ใน Supabase Dashboard → **Authentication → URL Configuration**: เพิ่ม URL จริงของ Vercel ใน **Site URL** และ **Redirect URLs**

---

## ทดสอบ SQL Schema & RLS

รัน PostgreSQL ในเครื่อง (PGlite/WASM) เพื่อตรวจตาราง RLS, Triggers, Views และสิทธิ์ทุกบทบาท:

```bash
npm run verify:sql
```

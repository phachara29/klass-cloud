-- =====================================================================
-- Klass Cloud — ข้อมูลตัวอย่างสำหรับสาธิต (รันหลัง schema.sql)
-- บัญชี: ครู 2 คน + นักเรียน 8 คน / รหัสผ่านทุกบัญชีคือ Klass1234
-- หมายเหตุ: ไฟล์นี้สร้างบัญชีใน auth.users ให้เลย (ใช้ได้เฉพาะ SQL Editor
--           ของ Supabase ซึ่งมีสิทธิ์ระดับสูง) — ห้ามรันจากแอป
-- =====================================================================

-- ล้างข้อมูลตัวอย่างเดิม (ถ้ารันซ้ำ)
delete from public.notifications;
delete from public.submission_files;
delete from public.submissions;
delete from public.announcements;
delete from public.assignments;
delete from public.subject_members;
delete from public.subjects;
delete from public.profiles;
delete from auth.users where email like '%@klass.demo';

-- ---------- บัญชีผู้ใช้ ----------
-- รหัสผ่านเข้ารหัสด้วย bcrypt ของ Supabase (Klass1234)
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
values
  ('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','anya@klass.demo', crypt('Klass1234', gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}',
   '{"role":"teacher","display_name":"ครูอัญชลี วรรณศิลป์"}', now() - interval '30 days', now()),
  ('22222222-2222-4222-8222-222222222222','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','somchai@klass.demo', crypt('Klass1234', gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}',
   '{"role":"teacher","display_name":"ครูสมชาย ใจดี"}', now() - interval '29 days', now()),
  ('33333333-3333-4333-8333-333333333333','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','nara@klass.demo', crypt('Klass1234', gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}',
   '{"role":"student","display_name":"นารา ศรีสุข"}', now() - interval '28 days', now()),
  ('44444444-4444-4444-8444-444444444444','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','phum@klass.demo', crypt('Klass1234', gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}',
   '{"role":"student","display_name":"ภูมิ พัฒนกุล"}', now() - interval '27 days', now()),
  ('55555555-5555-4555-8555-555555555555','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','mint@klass.demo', crypt('Klass1234', gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}',
   '{"role":"student","display_name":"มิ้นท์ ธารทอง"}', now() - interval '26 days', now()),
  ('66666666-6666-4666-8666-666666666666','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','kao@klass.demo', crypt('Klass1234', gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}',
   '{"role":"student","display_name":"ข้าว ปิ่นทอง"}', now() - interval '25 days', now())
on conflict (id) do nothing;

-- trigger handle_new_user สร้างโปรไฟล์ให้แล้ว; ปรับ role ให้ตรง metadata
update public.profiles set role = 'teacher' where id in (
  '11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');

-- ---------- วิชา ----------
insert into public.subjects (id, code, name, description, teacher_id, created_at)
values
  ('aaaaaaaa-0000-4000-8000-000000000001','TH64X2','ภาษาไทย 5','อ่านวิเคราะห์วรรณคดีไทย และเขียนเรียงความเชิงสร้างสรรค์','11111111-1111-4111-8111-111111111111', now() - interval '20 days'),
  ('aaaaaaaa-0000-4000-8000-000000000002','MA71BQ','คณิตศาสตร์ 5','ฟังก์ชันตรีโกณมิติและสถิติเบื้องต้น','11111111-1111-4111-8111-111111111111', now() - interval '19 days'),
  ('aaaaaaaa-0000-4000-8000-000000000003','SC33KZ','วิทยาศาสตร์ 5','ระบบร่างกายมนุษย์และการทดลองในห้องปฏิบัติการ','22222222-2222-4222-8222-222222222222', now() - interval '18 days')
on conflict (id) do nothing;

-- ---------- สมาชิก (นักเรียนลง 2 วิชา, ครูสมชายเห็นเฉพาะวิชาวิทยาศาสตร์) ----------
insert into public.subject_members (subject_id, student_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001','33333333-3333-4333-8333-333333333333'),
  ('aaaaaaaa-0000-4000-8000-000000000001','44444444-4444-4444-8444-444444444444'),
  ('aaaaaaaa-0000-4000-8000-000000000001','55555555-5555-4555-8555-555555555555'),
  ('aaaaaaaa-0000-4000-8000-000000000001','66666666-6666-4666-8666-666666666666'),
  ('aaaaaaaa-0000-4000-8000-000000000002','33333333-3333-4333-8333-333333333333'),
  ('aaaaaaaa-0000-4000-8000-000000000002','44444444-4444-4444-8444-444444444444'),
  ('aaaaaaaa-0000-4000-8000-000000000002','55555555-5555-4555-8555-555555555555'),
  ('aaaaaaaa-0000-4000-8000-000000000003','66666666-6666-4666-8666-666666666666')
on conflict do nothing;

-- ---------- งาน ----------
insert into public.assignments (id, subject_id, title, description, points, due_at, visible_from, created_by, created_at)
values
  ('bbbbbbbb-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001',
   'เรียงความ: วรรณคดีที่ฉันรัก','เขียนเรียงความ 2 หน้า A4 เล่าเรื่องจากวรรณคดีไทยที่ประทับใจ พร้อมวิเคราะห์ตัวละคร',
   20, now() + interval '3 days', null, '11111111-1111-4111-8111-111111111111', now() - interval '3 days'),
  ('bbbbbbbb-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-000000000001',
   'แบบฝึกหัดวิเคราะห์บทกวี','ตอบคำถามท้ายบท 1-5 จากบทกวี “นิราศภูเขาทอง”',10, now() + interval '1 day', null,
   '11111111-1111-4111-8111-111111111111', now() - interval '5 days'),
  ('bbbbbbbb-0000-4000-8000-000000000003','aaaaaaaa-0000-4000-8000-000000000001',
   'ใบงาน: โวหารภาพพจน์','จับคู่โวหารภาพพจน์กับตัวอย่างที่กำหนด 10 ข้อ',10, now() - interval '2 days', null,
   '11111111-1111-4111-8111-111111111111', now() - interval '9 days'),
  ('bbbbbbbb-0000-4000-8000-000000000004','aaaaaaaa-0000-4000-8000-000000000002',
   'แบบฝึกหัดตรีโกณมิติ ชุดที่ 1','แก้โจทย์ sin/cos/tan 20 ข้อ แสดงวิธีทำทุกข้อ',15, now() + interval '5 days', null,
   '11111111-1111-4111-8111-111111111111', now() - interval '2 days'),
  ('bbbbbbbb-0000-4000-8000-000000000005','aaaaaaaa-0000-4000-8000-000000000003',
   'รายงานการทดลอง: ระบบย่อยอาหาร','เขียนรายงานผลการทดลอง ตามรูปแบบที่เรียน (ปก/บทนำ/วิธี/ผล/สรุป)',20,
   now() + interval '6 days', null, '22222222-2222-4222-8222-222222222222', now() - interval '1 day')
on conflict (id) do nothing;

-- ---------- ประกาศ ----------
insert into public.announcements (subject_id, author_id, body, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111',
   'สัปดาห์นี้เราจะอ่าน “ขุนช้างขุนแผน” ตอนกำเนิดพลายงาม นักเรียนเตรียมหนังสือมาให้พร้อมนะคะ', now() - interval '1 day'),
  ('aaaaaaaa-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111',
   'แบบฝึกหัดชุดที่ 1 ยากขึ้นเล็กน้อย ถ้าติดตรงไหนให้ทักมาถามในคาบได้เลย', now() - interval '2 days');

-- ---------- การส่งงาน (ให้มีของจริงดูในรายงาน) ----------
insert into public.submissions (assignment_id, student_id, body, status, grade, feedback, submitted_at, graded_at)
values
  ('bbbbbbbb-0000-4000-8000-000000000003','33333333-3333-4333-8333-333333333333',
   'ส่งใบงานครบ 10 ข้อค่ะ', 'graded', 9.5, 'วิเคราะห์ภาพพจน์ได้ละเอียดมาก', now() - interval '3 days', now() - interval '2 days'),
  ('bbbbbbbb-0000-4000-8000-000000000003','44444444-4444-4444-8444-444444444444',
   'ทำครบแล้วครับ แต่ข้อ 7 ไม่แน่ใจ', 'submitted', null, '', now() - interval '2 days', null),
  ('bbbbbbbb-0000-4000-8000-000000000002','33333333-3333-4333-8333-333333333333',
   'ตอบคำถาม 1-5 ครับ', 'returned', null, 'ข้อ 3 ต้องอ้างอิงบทกวีตรง ๆ อีกครั้งนะ', now() - interval '1 day', now() - interval '20 hours');

-- ---------- แจ้งเตือนตัวอย่าง ----------
insert into public.notifications (user_id, subject_id, text, link, created_at) values
  ('33333333-3333-4333-8333-333333333333','aaaaaaaa-0000-4000-8000-000000000001',
   'งานใหม่: เรียงความ: วรรณคดีที่ฉันรัก (กำหนดส่ง 3 วัน)', '/assignments/bbbbbbbb-0000-4000-8000-000000000001', now() - interval '3 days'),
  ('33333333-3333-4333-8333-333333333333','aaaaaaaa-0000-4000-8000-000000000001',
   'ส่งคืนให้แก้: แบบฝึกหัดวิเคราะห์บทกวี', '/assignments/bbbbbbbb-0000-4000-8000-000000000002', now() - interval '20 hours'),
  ('11111111-1111-4111-8111-111111111111','aaaaaaaa-0000-4000-8000-000000000001',
   'ภูมิ พัฒนกุล ส่งงาน: ใบงาน: โวหารภาพพจน์', '/assignments/bbbbbbbb-0000-4000-8000-000000000003', now() - interval '2 days');
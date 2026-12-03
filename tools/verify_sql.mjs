// ตรวจไฟล์ SQL ของ Supabase ด้วย PostgreSQL จริง (PGlite = Postgres 16 compiled to WASM)
// รัน:  npm run verify:sql
//
// ทำอะไร:
//   1) สร้าง auth schema จำลอง (users + auth.uid()) ให้เหมือน Supabase
//   2) รัน supabase/schema.sql ทั้งไฟล์
//   3) ตรวจว่า RLS policy / trigger / function ทำงานตามกติกาจริง
//   4) รายงาน PASS/FAIL เป็นภาษาไทย

import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const schema = readFileSync(join(root, 'supabase', 'schema.sql'), 'utf8');
const seed = readFileSync(join(root, 'supabase', 'seed.sql'), 'utf8');

const results = [];
function check(label, ok, detail = '') {
  results.push({ label, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : `  — ${detail}`}`);
}
async function q(db, sql, params = []) {
  const r = await db.query(sql, params);
  return r.rows;
}
async function one(db, sql, params = []) {
  const rows = await q(db, sql, params);
  return rows[0];
}

const TEACHER = '11111111-1111-4111-8111-111111111111';
const TEACHER2 = '22222222-2222-4222-8222-222222222222';
const STUDENT = '33333333-3333-4333-8333-333333333333';
const STUDENT2 = '44444444-4444-4444-8444-444444444444';

async function main() {
  const db = new PGlite();
  console.log('='.repeat(68));
  console.log('ตรวจ SQL ของ Klass Cloud ด้วย PostgreSQL จริง (PGlite/WASM)');
  console.log('='.repeat(68));

  // ---------- จำลอง auth ของ Supabase ----------
  await db.exec(`
    create schema if not exists auth;
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
    end $$;
    create table auth.users (
      id uuid primary key,
      instance_id uuid,
      aud text,
      role text,
      email text unique,
      encrypted_password text,
      email_confirmed_at timestamptz,
      raw_app_meta_data jsonb,
      raw_user_meta_data jsonb,
      created_at timestamptz default now(),
      updated_at timestamptz default now()
    );
    create or replace function auth.uid() returns uuid
      language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  `);

  // pgcrypto มีบน Supabase จริงเสมอ แต่ PGlite ไม่มีมาให้ — จำลองไว้เฉพาะเวลาตรวจ
  let hasPgcrypto = true;
  try {
    await db.exec('create extension if not exists pgcrypto');
    await db.exec(`select crypt('x', gen_salt('bf'))`);
  } catch {
    hasPgcrypto = false;
    await db.exec(`
      create or replace function public.gen_salt(text) returns text language sql immutable
        as $$ select '$2a$mock$' $$;
      create or replace function public.crypt(text, text) returns text language sql immutable
        as $$ select md5($1) $$;
    `);
  }
  check(`จำลอง auth.users + auth.uid() ได้${hasPgcrypto ? '' : ' (ไม่มี pgcrypto — ใช้ตัวแทน)'}`, true);

  // ---------- รัน schema จริง ----------
  try {
    await db.exec(schema);
    check('schema.sql รันผ่านทั้งไฟล์ (ไม่ error)', true);
  } catch (e) {
    check('schema.sql รันผ่านทั้งไฟล์ (ไม่ error)', false, String(e.message).slice(0, 300));
    return finish();
  }

  const tables = await q(db, `select tablename from pg_tables where schemaname='public' order by 1`);
  const names = tables.map((r) => r.tablename);
  const need = ['profiles', 'subjects', 'subject_members', 'assignments', 'submissions',
    'submission_files', 'announcements', 'announcement_comments', 'submission_comments',
    'notifications', 'assignment_groups', 'assignment_group_members'];
  check(`สร้างตารางครบ ${need.length} ตาราง`, need.every((t) => names.includes(t)), names.join(','));

  const rls = await q(db, `select relname, relrowsecurity from pg_class
    where relnamespace='public'::regnamespace and relkind='r' and relrowsecurity`);
  check('เปิด Row Level Security ครบทุกตาราง', rls.length >= need.length, `${rls.length} ตาราง`);

  // ---------- seed (รันในสิทธิ์ superuser เหมือน SQL Editor) ----------
  try {
    await db.exec(seed);
    check('seed.sql รันผ่าน (สร้างข้อมูลตัวอย่างได้)', true);
  } catch (e) {
    check('seed.sql รันผ่าน (สร้างข้อมูลตัวอย่างได้)', false, String(e.message).slice(0, 400));
    return finish();
  }

  await db.exec('reset role');
  // สลับไปรันในสิทธิ์ role `authenticated` เหมือนคำขอจริงของ Supabase (superuser จะข้าม RLS)
  const asUser = async (uid) => db.exec(
    `reset role; select set_config('request.jwt.claim.sub', '${uid}', false); set role authenticated;`);
  const asAnon = async () => db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;`);
  const asAdmin = async () => db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false)`);

  const pcount = await one(db, `select count(*)::int n from public.profiles`);
  check('trigger สร้างโปรไฟล์อัตโนมัติจาก auth.users', pcount.n === 6, `ได้ ${pcount.n} โปรไฟล์`);
  await asAnon();
  let anonBlocked = false;
  let anonRows = 0;
  try {
    anonRows = (await q(db, `select * from public.profiles`)).length;
    anonBlocked = anonRows === 0;
  } catch {
    anonBlocked = true; // ไม่มีสิทธิ์ระดับตาราง = ถูกบล็อกตั้งแต่ต้น
  }
  check('ผู้ที่ยังไม่ล็อกอินอ่านข้อมูลใด ๆ ไม่ได้เลย', anonBlocked, `เห็น ${anonRows} แถว`);
  await asAdmin();

  const teachers = await one(db, `select count(*)::int n from public.profiles where role='teacher'`);
  check('กำหนดบทบาทครู/นักเรียนถูกต้อง', teachers.n === 2, `ครู ${teachers.n} คน`);

  // ---------- กติกา RLS: นักเรียนเห็นเฉพาะวิชาที่ตนเรียน ----------
  await asUser(STUDENT);
  const stuSubjects = await q(db, `select name from public.subjects order by name`);
  check('นักเรียนเห็นเฉพาะวิชาที่ลงทะเบียน (2 วิชา)', stuSubjects.length === 2,
    stuSubjects.map((r) => r.name).join(','));

  await asUser(TEACHER2);
  const t2Subjects = await q(db, `select name from public.subjects`);
  check('ครูสมชายเห็นเฉพาะวิชาตัวเอง (1 วิชา)', t2Subjects.length === 1,
    t2Subjects.map((r) => r.name).join(','));

  await asUser(TEACHER);
  const t1Subjects = await q(db, `select name from public.subjects`);
  check('ครูอัญชลีเห็น 2 วิชาที่ตัวเองสอน', t1Subjects.length === 2, `${t1Subjects.length} วิชา`);

  // ---------- ครูสร้างงาน -> แจ้งเตือนนักเรียน ----------
  await asUser(TEACHER);
  await asAdmin();
  const beforeNotif = await one(db, `select count(*)::int n from public.notifications where user_id='${STUDENT}'`);
  await asUser(TEACHER);
  const newA = await one(db, `
    insert into public.assignments (subject_id, title, description, points, due_at, created_by)
    values ('aaaaaaaa-0000-4000-8000-000000000001', 'งานทดสอบ SQL', 'ทดสอบ', 10, now() + interval '2 days', '${TEACHER}')
    returning id`);
  await asAdmin();
  const afterNotif = await one(db, `select count(*)::int n from public.notifications where user_id='${STUDENT}'`);
  await asUser(STUDENT);
  check('ครูเพิ่มงาน → เกิดแจ้งเตือนถึงนักเรียนทุกคน',
    afterNotif.n > beforeNotif.n, `${beforeNotif.n} → ${afterNotif.n}`);

  // ---------- นักเรียนส่งงาน ----------
  await asUser(STUDENT);
  await db.exec(`
    insert into public.submissions (assignment_id, student_id, body)
    values ('${newA.id}', '${STUDENT}', 'ส่งงานทดสอบ')`);
  check('นักเรียนส่งงานได้', true);
  let dup = false;
  try {
    await db.exec(`insert into public.submissions (assignment_id, student_id, body)
      values ('${newA.id}', '${STUDENT}', 'ส่งซ้ำ')`);
  } catch { dup = true; }
  check('ส่งซ้ำงานเดิมถูกกัน (unique assignment+student)', dup);

  await asAdmin();
  const teacherNotif = await one(db, `select count(*)::int n from public.notifications
    where user_id='${TEACHER}' and text like '%ส่งงาน: งานทดสอบ SQL%'`);
  await asUser(STUDENT);
  check('นักเรียนส่งงาน → ครูได้รับการแจ้งเตือน', teacherNotif.n === 1);

  // ---------- ให้คะแนน ----------
  await asUser(TEACHER);
  await db.exec(`update public.submissions set grade = 8.5, status='graded', graded_at=now(), feedback='ดี'
    where assignment_id='${newA.id}' and student_id='${STUDENT}'`);
  await asUser(STUDENT);
  const gradeNotif = await one(db, `select text, link from public.notifications
    where user_id='${STUDENT}' order by created_at desc limit 1`);
  check('ครูให้คะแนน → นักเรียนได้แจ้งเตือนพร้อมคะแนนเต็มและลิงก์ถูกต้อง',
    /8\.5\/10/.test(gradeNotif.text) && gradeNotif.link === `/assignments/${newA.id}`, `${gradeNotif.text} (${gradeNotif.link})`);

  await asUser(TEACHER);
  await db.exec(`update public.submissions set status='returned', feedback='แก้ด้วย'
    where assignment_id='${newA.id}' and student_id='${STUDENT}'`);
  await asUser(STUDENT);
  const returnNotif = await one(db, `select text from public.notifications
    where user_id='${STUDENT}' order by created_at desc limit 1`);
  check('ครูกดส่งคืน → นักเรียนได้แจ้งเตือน “ส่งคืนให้แก้”', returnNotif.text.includes('ส่งคืนให้แก้'),
    returnNotif.text);

  // ---------- กันการข้ามสิทธิ์ ----------
  await asUser(STUDENT2);
  const otherSub = await q(db, `select id from public.submissions where student_id='${STUDENT}'`);
  check('นักเรียนเห็นงานที่ส่งของตัวเองเท่านั้น (ไม่เห็นของเพื่อน)', otherSub.length === 0,
    `เห็น ${otherSub.length} รายการ`);

  const notifOther = await q(db, `select id from public.notifications where user_id='${TEACHER}'`);
  check('นักเรียนอ่านแจ้งเตือนของครูไม่ได้', notifOther.length === 0);

  // ---------- รหัสเข้าร่วมวิชา ----------
  await asUser(STUDENT2);
  const joined = await one(db, `select public.join_subject('SC33KZ') as id`);
  const memberCount = await one(db, `select count(*)::int n from public.subject_members
    where subject_id='aaaaaaaa-0000-4000-8000-000000000003' and student_id='${STUDENT2}'`);
  check('เข้าร่วมวิชาด้วยรหัสได้จริง (join_subject)', joined.id === 'aaaaaaaa-0000-4000-8000-000000000003' && memberCount.n === 1);
  let badCode = false;
  try { await db.exec(`select public.join_subject('XXXXXX')`); } catch { badCode = true; }
  check('รหัสวิชาที่ไม่มีจริงถูกปฏิเสธ', badCode);

  // ---------- ครูของวิชาอื่นแทรกไม่ได้ ----------
  await asUser(TEACHER2);
  const hacked = await q(db, `select id from public.submissions where assignment_id='${newA.id}'`);
  check('ครูต่างวิชาเห็นการส่งงานของวิชาที่ไม่ใช่ของตนไม่ได้', hacked.length === 0);

  // ---------- gradebook view ----------
  await asUser(TEACHER);
  const gb = await q(db, `select * from public.v_gradebook where assignment_id='${newA.id}'`);
  check('วิว v_gradebook แสดงนักเรียนครบทุกคนในวิชา (4 คน)', gb.length === 4, `${gb.length} แถว`);

  const todo = await q(db, `select * from public.v_student_todo where student_id='${STUDENT}'`);
  check('วิว v_student_todo ใช้ได้', todo.length >= 4, `${todo.length} งาน`);

  // ---------- เวลาที่ซ่อนงาน (visible_from) ----------
  await asUser(TEACHER);
  const hidden = await one(db, `
    insert into public.assignments (subject_id, title, points, visible_from, created_by)
    values ('aaaaaaaa-0000-4000-8000-000000000002', 'งานที่จะปล่อยสัปดาห์หน้า', 10, now() + interval '7 days', '${TEACHER}')
    returning id`);
  await asUser(STUDENT);
  const hiddenVisible = await q(db, `select id from public.assignments where id='${hidden.id}'`);
  check('งานที่ตั้งเวลาไว้ ยังไม่ปรากฏกับนักเรียน', hiddenVisible.length === 0);

  // ---------- ตรวจสอบสิทธิ์ Admin (admin@gmail.com) ----------
  const ADMIN = '99999999-9999-4999-8999-999999999999';
  await asAdmin();
  await db.exec(`
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
    values ('${ADMIN}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@gmail.com', 'x', now(), '{}', '{"role":"teacher","display_name":"Super Admin"}')
  `);
  await asUser(ADMIN);
  const adminSubjects = await q(db, `select id from public.subjects`);
  const adminAssignments = await q(db, `select id from public.assignments`);
  const adminSubmissions = await q(db, `select id from public.submissions`);
  check('Admin เห็นวิชา งาน และการส่งงานของครูทุกคนได้ครบ',
    adminSubjects.length === 3 && adminAssignments.length >= 6 && adminSubmissions.length >= 4,
    `วิชา=${adminSubjects.length}, งาน=${adminAssignments.length}, ส่ง=${adminSubmissions.length}`);

  // ---------- งานกลุ่มใน v_gradebook และ v_student_todo ----------
  await asUser(TEACHER);
  const grpAssignment = await one(db, `
    insert into public.assignments (subject_id, title, points, is_group, max_group_size, created_by)
    values ('aaaaaaaa-0000-4000-8000-000000000001', 'โครงงานกลุ่มทดสอบ', 20, true, 4, '${TEACHER}')
    returning id`);
  await asUser(STUDENT);
  const grpId = await one(db, `select public.create_assignment_group('${grpAssignment.id}', 'กลุ่ม A') as id`);
  await asUser(STUDENT2);
  await db.exec(`select public.join_assignment_group('${grpId.id}')`);
  await asUser(STUDENT);
  await db.exec(`insert into public.submissions (assignment_id, student_id, body) values ('${grpAssignment.id}', '${STUDENT}', 'ส่งในนามกลุ่ม')`);
  await asUser(TEACHER);
  await db.exec(`update public.submissions set grade = 18, status = 'graded' where assignment_id='${grpAssignment.id}' and student_id='${STUDENT}'`);
  const grpGb = await q(db, `select student_id, grade, status from public.v_gradebook where assignment_id='${grpAssignment.id}' and student_id in ('${STUDENT}', '${STUDENT2}')`);
  check('งานกลุ่ม: เพื่อนร่วมกลุ่มได้รับสถานะและคะแนนร่วมกันใน v_gradebook',
    grpGb.length === 2 && grpGb.every((r) => Number(r.grade) === 18 && r.status === 'graded'));

  // ---------- ยืนยันอีเมลอัตโนมัติ (auto_confirm_user) ----------
  await asAdmin();
  const AUTO_U = '88888888-8888-4888-8888-888888888888';
  await db.exec(`
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
    values ('${AUTO_U}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'testuser@hotmail.com', 'x', null, '{}', '{"role":"student","display_name":"ผู้ใช้ใหม่"}')
  `);
  const confirmedRow = await one(db, `select email_confirmed_at from auth.users where id='${AUTO_U}'`);
  check('สมัครสมาชิกใหม่ยืนยันอีเมลอัตโนมัติ (ไม่ต้องกดลิงก์ยืนยัน)', !!confirmedRow?.email_confirmed_at);

  await finish();
  await db.close();
}

function finish() {
  const ok = results.filter((r) => r.ok).length;
  console.log('-'.repeat(68));
  console.log(`สรุป: ผ่าน ${ok}/${results.length} ข้อ`);
  if (ok !== results.length) {
    console.log('รายการที่ไม่ผ่าน:');
    results.filter((r) => !r.ok).forEach((r) => console.log(' - ' + r.label));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error('ตรวจไม่สำเร็จ:', e.message);
  process.exitCode = 1;
});
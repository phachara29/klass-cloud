-- =====================================================================
-- Klass Cloud — โครงสร้างฐานข้อมูล Supabase (PostgreSQL)
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางทั้งไฟล์ → Run
-- ปลอดภัยถ้ารันซ้ำ (idempotent) ในระดับสร้างตาราง/ดัชนี/policy
-- =====================================================================

-- ---------- ชนิดข้อมูลช่วย ----------
do $$ begin
  create type public.user_role as enum ('teacher', 'student');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.submission_status as enum ('submitted', 'graded', 'returned');
exception when duplicate_object then null; end $$;

-- =====================================================================
-- 1) โปรไฟล์ผู้ใช้ (ผูกกับ auth.users ของ Supabase)
-- =====================================================================
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  role         public.user_role not null default 'student',
  display_name text not null,
  created_at   timestamptz not null default now()
);

-- ยืนยันอีเมลให้อัตโนมัติตอนสมัคร (ไม่บังคับกดลิงก์ยืนยันทางอีเมล)
create or replace function public.auto_confirm_user()
returns trigger
language plpgsql
security definer set search_path = auth, public
as $$
begin
  if new.email_confirmed_at is null then
    new.email_confirmed_at := now();
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_auto_confirm on auth.users;
create trigger on_auth_user_auto_confirm
before insert on auth.users
for each row execute function public.auto_confirm_user();

-- สร้างโปรไฟล์อัตโนมัติเมื่อสมัคร (role มาจาก metadata ที่หน้าสมัครส่งไป)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'student'),
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- =====================================================================
-- 2) วิชา + สมาชิก
-- =====================================================================
create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null,
  description text not null default '',
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  archived_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists subjects_teacher_idx on public.subjects(teacher_id);

create table if not exists public.subject_members (
  subject_id uuid not null references public.subjects(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (subject_id, student_id)
);
create index if not exists subject_members_student_idx on public.subject_members(student_id);

-- =====================================================================
-- 3) งาน + การส่งงาน + ไฟล์แนบ
-- =====================================================================
create table if not exists public.assignments (
  id           uuid primary key default gen_random_uuid(),
  subject_id   uuid not null references public.subjects(id) on delete cascade,
  title        text not null,
  description  text not null default '',
  points       numeric(6,2) not null default 10 check (points > 0 and points <= 1000),
  due_at       timestamptz,
  visible_from timestamptz,
  created_by   uuid not null references public.profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.assignments add column if not exists assignment_type text default 'homework';
alter table public.assignments add column if not exists reference_link text default '';
alter table public.assignments add column if not exists attachments jsonb default '[]'::jsonb;
alter table public.assignments add column if not exists is_group boolean default false;
alter table public.assignments add column if not exists max_group_size integer default 4;
create index if not exists assignments_subject_idx on public.assignments(subject_id, due_at);

create table if not exists public.assignment_groups (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  name          text not null,
  leader_id     uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now()
);
create index if not exists assignment_groups_assignment_idx on public.assignment_groups(assignment_id);

create table if not exists public.assignment_group_members (
  group_id   uuid not null references public.assignment_groups(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (group_id, student_id)
);
create index if not exists group_members_student_idx on public.assignment_group_members(student_id);

create table if not exists public.submissions (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id    uuid not null references public.profiles(id) on delete cascade,
  body          text not null default '',
  status        public.submission_status not null default 'submitted',
  grade         numeric(6,2) check (grade is null or grade >= 0),
  feedback      text not null default '',
  submitted_at  timestamptz not null default now(),
  graded_at     timestamptz,
  unique (assignment_id, student_id)
);
create index if not exists submissions_student_idx on public.submissions(student_id);
create index if not exists submissions_assignment_idx on public.submissions(assignment_id);

create table if not exists public.submission_files (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  object_path   text not null,
  file_name     text not null,
  size_bytes    bigint not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists submission_files_submission_idx on public.submission_files(submission_id);

-- =====================================================================
-- 4) ประกาศ + แจ้งเตือน
-- =====================================================================
create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists announcements_subject_idx on public.announcements(subject_id, created_at desc);

create table if not exists public.announcement_comments (
  id              uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  author_id       uuid not null references public.profiles(id) on delete cascade,
  body            text not null,
  created_at      timestamptz not null default now()
);
create index if not exists announcement_comments_idx on public.announcement_comments(announcement_id, created_at asc);

create table if not exists public.submission_comments (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  author_id     uuid not null references public.profiles(id) on delete cascade,
  body          text not null,
  created_at    timestamptz not null default now()
);
create index if not exists submission_comments_idx on public.submission_comments(submission_id, created_at asc);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  text       text not null,
  link       text not null default '',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications(user_id) where read_at is null;

-- =====================================================================
-- 5) ฟังก์ชันช่วยตรวจสิทธิ์ (ใช้ซ้ำใน policy)
-- =====================================================================
create or replace function public.fmt_num(v numeric)
returns text language sql immutable as $$
  select case when v is null then '' else rtrim(rtrim(to_char(v, 'FM9999990.00'), '0'), '.') end;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and lower(u.email) = 'admin@gmail.com'
  );
$$;

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher');
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public, auth as $$
  -- Admin สูงสุด (admin@gmail.com) หรือครูคนแรกที่สมัคร
  select public.is_admin() or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'teacher'
      and p.id = (select id from public.profiles where role = 'teacher' order by created_at, id limit 1)
  );
$$;

create or replace function public.teaches_subject(p_subject uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subjects s where s.id = p_subject and s.teacher_id = auth.uid()
  );
$$;

create or replace function public.member_of_subject(p_subject uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subject_members m where m.subject_id = p_subject and m.student_id = auth.uid()
  );
$$;

create or replace function public.can_view_subject(p_subject uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.teaches_subject(p_subject) or public.member_of_subject(p_subject) or public.is_admin();
$$;

create or replace function public.can_view_assignment(p_assignment uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.assignments a
    where a.id = p_assignment
      and (
        public.teaches_subject(a.subject_id)
        or (public.member_of_subject(a.subject_id)
            and (a.visible_from is null or a.visible_from <= now()))
      )
  );
$$;

-- =====================================================================
-- 6) เปิด RLS + policy
-- =====================================================================
alter table public.profiles         enable row level security;
alter table public.subjects         enable row level security;
alter table public.subject_members  enable row level security;
alter table public.assignments      enable row level security;
alter table public.submissions      enable row level security;
alter table public.submission_files enable row level security;
alter table public.announcements    enable row level security;
alter table public.announcement_comments enable row level security;
alter table public.submission_comments enable row level security;
alter table public.notifications    enable row level security;

-- ---------- profiles ----------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- ---------- subjects ----------
drop policy if exists subjects_select on public.subjects;
create policy subjects_select on public.subjects
  for select to authenticated using (public.can_view_subject(id));

drop policy if exists subjects_insert on public.subjects;
create policy subjects_insert on public.subjects
  for insert to authenticated with check (public.is_teacher() and teacher_id = auth.uid());

drop policy if exists subjects_update on public.subjects;
create policy subjects_update on public.subjects
  for update to authenticated using (public.teaches_subject(id)) with check (public.teaches_subject(id));

drop policy if exists subjects_delete on public.subjects;
create policy subjects_delete on public.subjects
  for delete to authenticated
  using (
    teacher_id = auth.uid()
    or public.is_admin()
  );

-- ---------- subject_members ----------
drop policy if exists members_select on public.subject_members;
create policy members_select on public.subject_members
  for select to authenticated using (public.can_view_subject(subject_id));

-- นักเรียนลงทะเบียนตัวเองด้วยรหัสวิชา (ทำผ่านฟังก์ชัน join_subject เพื่อตรวจรหัส)
drop policy if exists members_insert_self on public.subject_members;
create policy members_insert_self on public.subject_members
  for insert to authenticated with check (student_id = auth.uid());

drop policy if exists members_delete on public.subject_members;
create policy members_delete on public.subject_members
  for delete to authenticated
  using (
    student_id = auth.uid()
    or public.teaches_subject(subject_id)
    or public.is_admin()
  );

-- ---------- assignments ----------
drop policy if exists assignments_select on public.assignments;
create policy assignments_select on public.assignments
  for select to authenticated using (public.can_view_assignment(id));

drop policy if exists assignments_write on public.assignments;
create policy assignments_write on public.assignments
  for all to authenticated
  using (public.teaches_subject(subject_id) or public.is_admin())
  with check ((public.teaches_subject(subject_id) and created_by = auth.uid()) or public.is_admin());

-- ---------- submissions ----------
drop policy if exists submissions_select on public.submissions;
create policy submissions_select on public.submissions
  for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.assignments a
               where a.id = assignment_id and public.teaches_subject(a.subject_id))
  );

drop policy if exists submissions_insert on public.submissions;
create policy submissions_insert on public.submissions
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and exists (select 1 from public.assignments a
                where a.id = assignment_id
                  and public.member_of_subject(a.subject_id)
                  and (a.visible_from is null or a.visible_from <= now()))
  );

drop policy if exists submissions_update_student on public.submissions;
create policy submissions_update_student on public.submissions
  for update to authenticated
  using (
    status <> 'graded' and (
      student_id = auth.uid()
      or exists (
        select 1 from public.assignments a
        join public.assignment_groups g on g.assignment_id = a.id
        join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = auth.uid()
        join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = submissions.student_id
        where a.id = submissions.assignment_id and coalesce(a.is_group, false) = true
      )
    )
  )
  with check (
    status <> 'graded' and (
      student_id = auth.uid()
      or exists (
        select 1 from public.assignments a
        join public.assignment_groups g on g.assignment_id = a.id
        join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = auth.uid()
        join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = submissions.student_id
        where a.id = submissions.assignment_id and coalesce(a.is_group, false) = true
      )
    )
  );

drop policy if exists submissions_update_teacher on public.submissions;
create policy submissions_update_teacher on public.submissions
  for update to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.assignments a
               where a.id = assignment_id and public.teaches_subject(a.subject_id))
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.assignments a
               where a.id = assignment_id and public.teaches_subject(a.subject_id))
  );

drop policy if exists submissions_delete on public.submissions;
create policy submissions_delete on public.submissions
  for delete to authenticated
  using (
    (status <> 'graded' and (
      student_id = auth.uid()
      or exists (
        select 1 from public.assignments a
        join public.assignment_groups g on g.assignment_id = a.id
        join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = auth.uid()
        join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = submissions.student_id
        where a.id = submissions.assignment_id and coalesce(a.is_group, false) = true
      )
    ))
    or public.is_admin()
  );

-- ---------- submission_files ----------
drop policy if exists files_select on public.submission_files;
create policy files_select on public.submission_files
  for select to authenticated
  using (exists (select 1 from public.submissions s where s.id = submission_id));

drop policy if exists files_insert on public.submission_files;
create policy files_insert on public.submission_files
  for insert to authenticated
  with check (
    exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where s.id = submission_id
        and s.status <> 'graded'
        and (
          s.student_id = auth.uid()
          or (
            coalesce(a.is_group, false) = true
            and exists (
              select 1 from public.assignment_groups g
              join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = auth.uid()
              join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = s.student_id
              where g.assignment_id = a.id
            )
          )
        )
    )
  );

drop policy if exists files_delete on public.submission_files;
create policy files_delete on public.submission_files
  for delete to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where s.id = submission_id
        and s.status <> 'graded'
        and (
          s.student_id = auth.uid()
          or (
            coalesce(a.is_group, false) = true
            and exists (
              select 1 from public.assignment_groups g
              join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = auth.uid()
              join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = s.student_id
              where g.assignment_id = a.id
            )
          )
        )
    )
  );

-- ---------- announcements ----------
drop policy if exists announcements_select on public.announcements;
create policy announcements_select on public.announcements
  for select to authenticated using (public.can_view_subject(subject_id));

drop policy if exists announcements_write on public.announcements;
create policy announcements_write on public.announcements
  for all to authenticated
  using (public.teaches_subject(subject_id) or public.is_admin())
  with check ((public.teaches_subject(subject_id) and author_id = auth.uid()) or public.is_admin());

-- ---------- announcement_comments ----------
drop policy if exists announcement_comments_select on public.announcement_comments;
create policy announcement_comments_select on public.announcement_comments
  for select to authenticated using (
    exists (select 1 from public.announcements a where a.id = announcement_id and public.can_view_subject(a.subject_id))
  );

drop policy if exists announcement_comments_insert on public.announcement_comments;
create policy announcement_comments_insert on public.announcement_comments
  for insert to authenticated with check (
    author_id = auth.uid() and
    exists (select 1 from public.announcements a where a.id = announcement_id and public.can_view_subject(a.subject_id))
  );

-- ---------- submission_comments ----------
drop policy if exists submission_comments_select on public.submission_comments;
create policy submission_comments_select on public.submission_comments
  for select to authenticated using (
    exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where s.id = submission_id and (s.student_id = auth.uid() or public.teaches_subject(a.subject_id))
    )
  );

drop policy if exists submission_comments_insert on public.submission_comments;
create policy submission_comments_insert on public.submission_comments
  for insert to authenticated with check (
    author_id = auth.uid() and
    exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where s.id = submission_id and (s.student_id = auth.uid() or public.teaches_subject(a.subject_id))
    )
  );

-- ---------- notifications ----------
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- =====================================================================
-- 7) ฟังก์ชันธุรกิจ: เข้าร่วมวิชา, ตั้งรหัสวิชา, แจ้งเตือน
-- =====================================================================
-- เข้าร่วมวิชาด้วยรหัส (ตรวจรหัสฝั่งเซิร์ฟเวอร์ ไม่ต้องอ่านตาราง subjects ก่อน)
create or replace function public.join_subject(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_subject uuid;
  v_teacher uuid;
begin
  select id, teacher_id into v_subject, v_teacher
  from public.subjects
  where code = upper(trim(p_code)) and archived_at is null;

  if v_subject is null then
    raise exception 'ไม่พบวิชานี้ ตรวจรหัสอีกครั้ง';
  end if;
  if v_teacher = auth.uid() then
    raise exception 'คุณเป็นครูของวิชานี้อยู่แล้ว';
  end if;

  insert into public.subject_members (subject_id, student_id)
  values (v_subject, auth.uid())
  on conflict do nothing;

  return v_subject;
end $$;

-- สร้างรหัสวิชาแบบสุ่ม 6 ตัว (ตัดตัวอักษรที่อ่านสับสนออก)
create or replace function public.generate_subject_code()
returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    (floor(random() * 32) + 1)::int, 1), '')
  from generate_series(1, 6);
$$;

-- ครูเพิ่มงาน → แจ้งนักเรียนทุกคนในวิชา
create or replace function public.notify_new_assignment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, subject_id, text, link)
  select m.student_id, new.subject_id,
         format('งานใหม่: %s (กำหนดส่ง %s)', new.title,
                coalesce(to_char(new.due_at at time zone 'Asia/Bangkok', 'DD/MM/YYYY HH24:MI'), 'ไม่กำหนด')),
         '/assignments/' || new.id
  from public.subject_members m
  where m.subject_id = new.subject_id;
  return new;
end $$;

drop trigger if exists trg_notify_assignment on public.assignments;
create trigger trg_notify_assignment
after insert on public.assignments
for each row execute function public.notify_new_assignment();

-- ครูเลื่อนกำหนดส่ง → แจ้งนักเรียน
create or replace function public.notify_due_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.due_at is distinct from old.due_at then
    insert into public.notifications (user_id, subject_id, text, link)
    select m.student_id, new.subject_id,
           format('เลื่อนกำหนดส่ง: %s → %s', new.title,
                  coalesce(to_char(new.due_at at time zone 'Asia/Bangkok', 'DD/MM/YYYY HH24:MI'), 'ไม่กำหนด')),
           '/assignments/' || new.id
    from public.subject_members m where m.subject_id = new.subject_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_notify_due_change on public.assignments;
create trigger trg_notify_due_change
after update of due_at on public.assignments
for each row execute function public.notify_due_change();

-- นักเรียนส่งงาน → แจ้งครู
create or replace function public.notify_submission()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_subject uuid;
  v_title text;
  v_teacher uuid;
  v_name text;
begin
  select a.subject_id, a.title, s.teacher_id into v_subject, v_title, v_teacher
  from public.assignments a join public.subjects s on s.id = a.subject_id
  where a.id = new.assignment_id;

  select display_name into v_name from public.profiles where id = new.student_id;

  insert into public.notifications (user_id, subject_id, text, link)
  values (v_teacher, v_subject, format('%s ส่งงาน: %s', coalesce(v_name, 'นักเรียน'), v_title),
          '/assignments/' || new.assignment_id);
  return new;
end $$;

drop trigger if exists trg_notify_submission on public.submissions;
create trigger trg_notify_submission
after insert on public.submissions
for each row execute function public.notify_submission();

-- ครูให้คะแนน/ส่งคืน → แจ้งนักเรียน (รวมเพื่อนร่วมกลุ่มถ้าเป็นงานกลุ่ม)
create or replace function public.notify_grade()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_subject uuid;
  v_title text;
  v_points numeric;
  v_is_group boolean;
  v_msg text;
begin
  if new.status is distinct from old.status or new.grade is distinct from old.grade
     or new.feedback is distinct from old.feedback then
    select a.subject_id, a.title, a.points, coalesce(a.is_group, false)
    into v_subject, v_title, v_points, v_is_group
    from public.assignments a where a.id = new.assignment_id;

    v_msg := case
      when new.status = 'returned' then format('ส่งคืนให้แก้: %s', v_title)
      when new.grade is not null then format('ได้คะแนน %s/%s: %s',
        public.fmt_num(new.grade), public.fmt_num(v_points), v_title)
      else format('ครูอัปเดตงาน: %s', v_title)
    end;

    if v_is_group then
      insert into public.notifications (user_id, subject_id, text, link)
      select distinct target_uid, v_subject, v_msg, '/assignments/' || new.assignment_id
      from (
        select new.student_id as target_uid
        union all
        select gm2.student_id as target_uid
        from public.assignment_groups g
        join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = new.student_id
        join public.assignment_group_members gm2 on gm2.group_id = g.id
        where g.assignment_id = new.assignment_id
      ) targets;
    else
      insert into public.notifications (user_id, subject_id, text, link)
      values (new.student_id, v_subject, v_msg, '/assignments/' || new.assignment_id);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_notify_grade on public.submissions;
create trigger trg_notify_grade
after update on public.submissions
for each row execute function public.notify_grade();

-- อัปเดต updated_at ของงาน
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_assignments_touch on public.assignments;
create trigger trg_assignments_touch
before update on public.assignments
for each row execute function public.touch_updated_at();

-- =====================================================================
-- 8) วิวช่วยอ่านข้อมูล (gradebook / งานค้างของนักเรียน)
-- =====================================================================
create or replace view public.v_gradebook as
select
  s.id                as subject_id,
  a.id                as assignment_id,
  a.title,
  a.points,
  a.due_at,
  m.student_id,
  p.display_name      as student_name,
  sub.id              as submission_id,
  sub.status,
  sub.grade,
  sub.submitted_at,
  case when sub.submitted_at is not null and a.due_at is not null
            and sub.submitted_at > a.due_at then true else false end as is_late
from public.subjects s
join public.assignments a on a.subject_id = s.id
join public.subject_members m on m.subject_id = s.id
join public.profiles p on p.id = m.student_id
left join lateral (
  select sb.id, sb.status, sb.grade, sb.submitted_at
  from public.submissions sb
  where sb.assignment_id = a.id
    and (
      sb.student_id = m.student_id
      or (
        coalesce(a.is_group, false) = true
        and exists (
          select 1
          from public.assignment_groups g
          join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = m.student_id
          join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = sb.student_id
          where g.assignment_id = a.id
        )
      )
    )
  order by (sb.student_id = m.student_id) desc, sb.submitted_at desc
  limit 1
) sub on true;

create or replace view public.v_student_todo as
select
  a.id as assignment_id,
  a.subject_id,
  s.name as subject_name,
  a.title,
  a.due_at,
  a.points,
  m.student_id,
  sub.status,
  sub.id as submission_id
from public.assignments a
join public.subjects s on s.id = a.subject_id
join public.subject_members m on m.subject_id = a.subject_id
left join lateral (
  select sb.id, sb.status
  from public.submissions sb
  where sb.assignment_id = a.id
    and (
      sb.student_id = m.student_id
      or (
        coalesce(a.is_group, false) = true
        and exists (
          select 1
          from public.assignment_groups g
          join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = m.student_id
          join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = sb.student_id
          where g.assignment_id = a.id
        )
      )
    )
  order by (sb.student_id = m.student_id) desc, sb.submitted_at desc
  limit 1
) sub on true
where a.visible_from is null or a.visible_from <= now();

-- =====================================================================
-- 9) Storage: ถังเก็บไฟล์แนบ (ทำได้เฉพาะบน Supabase จริง)
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('klass-files', 'klass-files', false, 10485760)
    on conflict (id) do nothing;

    -- ลบ policy เก่าชื่อเดียวกันถ้ามี
    begin
      drop policy if exists "klass files read" on storage.objects;
      drop policy if exists "klass files insert" on storage.objects;
      drop policy if exists "klass files delete" on storage.objects;
    exception when undefined_object then null; end;

    create policy "klass files read" on storage.objects
      for select to authenticated
      using (bucket_id = 'klass-files' and (
        public.is_admin()
        or (storage.foldername(name))[1] = auth.uid()::text
        or (
          (storage.foldername(name))[2] = 'assignments'
          and (storage.foldername(name))[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          and public.can_view_subject(((storage.foldername(name))[3])::uuid)
        )
        or exists (
          select 1 from public.submission_files f
          join public.submissions s on s.id = f.submission_id
          join public.assignments a on a.id = s.assignment_id
          where f.object_path = storage.objects.name
            and (
              s.student_id = auth.uid()
              or public.teaches_subject(a.subject_id)
              or (
                coalesce(a.is_group, false) = true
                and exists (
                  select 1 from public.assignment_groups g
                  join public.assignment_group_members gm1 on gm1.group_id = g.id and gm1.student_id = auth.uid()
                  join public.assignment_group_members gm2 on gm2.group_id = g.id and gm2.student_id = s.student_id
                  where g.assignment_id = a.id
                )
              )
            )
        )
      ));

    create policy "klass files insert" on storage.objects
      for insert to authenticated
      with check (bucket_id = 'klass-files' and (storage.foldername(name))[1] = auth.uid()::text);

    create policy "klass files delete" on storage.objects
      for delete to authenticated
      using (bucket_id = 'klass-files' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
end $$;

-- =====================================================================
-- 10) สิทธิ์ระดับตาราง (กัน RLS ถูกข้ามผ่าน view/functions)
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- =====================================================================
-- 11) RPC สำหรับการลบข้อมูล (Admin & Teacher & Student)
-- =====================================================================

-- ลบบัญชีผู้ใช้ (เฉพาะ Admin เท่านั้น)
create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: เฉพาะ Admin เท่านั้นที่สามารถลบบัญชีผู้ใช้ได้';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'ไม่สามารถลบบัญชี Admin ของตนเองได้';
  end if;

  -- ลบงานที่ผู้ใช้นี้สร้างก่อนป้องกัน FK assignments_created_by_fkey ติดค้าง
  delete from public.assignments where created_by = p_user_id;
  delete from public.subjects where teacher_id = p_user_id;

  -- ลบจาก auth.users ซึ่งจะ cascade ไปลบ profiles, submissions อัตโนมัติ
  delete from auth.users where id = p_user_id;
end $$;

-- ลบวิชา (ครูผู้สอน หรือ Admin)
create or replace function public.delete_subject(p_subject_id uuid)
returns void
language plpgsql
security definer set search_path = public, auth
as $$
begin
  if not exists (
    select 1 from public.subjects s
    where s.id = p_subject_id
      and (s.teacher_id = auth.uid() or public.is_admin())
  ) then
    raise exception 'Unauthorized: คุณไม่มีสิทธิ์ลบรายวิชานี้';
  end if;

  delete from public.subjects where id = p_subject_id;
end $$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.delete_subject(uuid) to authenticated;

-- =====================================================================
-- 12) ระบบงานกลุ่ม (Group Assignments)
-- =====================================================================
alter table public.assignments add column if not exists is_group boolean default false;
alter table public.assignments add column if not exists max_group_size integer default 4;

create table if not exists public.assignment_groups (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  name          text not null,
  leader_id     uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now()
);
create index if not exists assignment_groups_assignment_idx on public.assignment_groups(assignment_id);

create table if not exists public.assignment_group_members (
  group_id   uuid not null references public.assignment_groups(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (group_id, student_id)
);
create index if not exists group_members_student_idx on public.assignment_group_members(student_id);

alter table public.assignment_groups enable row level security;
alter table public.assignment_group_members enable row level security;

-- Policies สำหรับ assignment_groups
drop policy if exists groups_select on public.assignment_groups;
create policy groups_select on public.assignment_groups
  for select to authenticated using (public.can_view_assignment(assignment_id));

drop policy if exists groups_insert on public.assignment_groups;
create policy groups_insert on public.assignment_groups
  for insert to authenticated with check (public.can_view_assignment(assignment_id));

drop policy if exists groups_update on public.assignment_groups;
create policy groups_update on public.assignment_groups
  for update to authenticated using (leader_id = auth.uid());

drop policy if exists groups_delete on public.assignment_groups;
create policy groups_delete on public.assignment_groups
  for delete to authenticated using (leader_id = auth.uid());

-- Policies สำหรับ assignment_group_members
drop policy if exists group_members_select on public.assignment_group_members;
create policy group_members_select on public.assignment_group_members
  for select to authenticated using (
    exists (
      select 1 from public.assignment_groups g
      where g.id = group_id and public.can_view_assignment(g.assignment_id)
    )
  );

drop policy if exists group_members_insert on public.assignment_group_members;
create policy group_members_insert on public.assignment_group_members
  for insert to authenticated with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.assignment_groups g
      where g.id = group_id and public.can_view_assignment(g.assignment_id)
    )
  );

drop policy if exists group_members_delete on public.assignment_group_members;
create policy group_members_delete on public.assignment_group_members
  for delete to authenticated using (
    student_id = auth.uid() 
    or exists (select 1 from public.assignment_groups g where g.id = group_id and g.leader_id = auth.uid())
  );

-- RPC 1: สร้างกลุ่มใหม่
create or replace function public.create_assignment_group(p_assignment_id uuid, p_name text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_group_id uuid;
begin
  if exists (
    select 1 from public.assignment_group_members gm
    join public.assignment_groups g on g.id = gm.group_id
    where g.assignment_id = p_assignment_id and gm.student_id = auth.uid()
  ) then
    raise exception 'คุณอยู่ในกลุ่มของงานชิ้นนี้แล้ว';
  end if;

  insert into public.assignment_groups (assignment_id, name, leader_id)
  values (p_assignment_id, p_name, auth.uid())
  returning id into v_group_id;

  insert into public.assignment_group_members (group_id, student_id)
  values (v_group_id, auth.uid());

  return v_group_id;
end $$;

-- RPC 2: ขอเข้ากลุ่ม
create or replace function public.join_assignment_group(p_group_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_assignment_id uuid;
  v_max_size int;
  v_curr_count int;
begin
  select a.id, coalesce(a.max_group_size, 4) into v_assignment_id, v_max_size
  from public.assignment_groups g
  join public.assignments a on a.id = g.assignment_id
  where g.id = p_group_id;

  if exists (
    select 1 from public.assignment_group_members gm
    join public.assignment_groups g on g.id = gm.group_id
    where g.assignment_id = v_assignment_id and gm.student_id = auth.uid()
  ) then
    raise exception 'คุณมีกลุ่มสำหรับงานชิ้นนี้อยู่แล้ว';
  end if;

  select count(*) into v_curr_count from public.assignment_group_members where group_id = p_group_id;
  if v_curr_count >= v_max_size then
    raise exception 'กลุ่มนี้มีสมาชิกเต็มแล้ว';
  end if;

  insert into public.assignment_group_members (group_id, student_id)
  values (p_group_id, auth.uid());
end $$;

-- RPC 3: ออกจากกลุ่ม
create or replace function public.leave_assignment_group(p_group_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_leader uuid;
  v_remaining int;
  v_new_leader uuid;
begin
  select leader_id into v_leader from public.assignment_groups where id = p_group_id;

  delete from public.assignment_group_members
  where group_id = p_group_id and student_id = auth.uid();

  select count(*) into v_remaining from public.assignment_group_members where group_id = p_group_id;

  if v_remaining = 0 then
    delete from public.assignment_groups where id = p_group_id;
  elsif v_leader = auth.uid() then
    select student_id into v_new_leader from public.assignment_group_members where group_id = p_group_id limit 1;
    update public.assignment_groups set leader_id = v_new_leader where id = p_group_id;
  end if;
end $$;

-- RPC 4: ดึงเพื่อนเข้ากลุ่ม
create or replace function public.add_member_to_group(p_group_id uuid, p_student_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_assignment_id uuid;
  v_max_size int;
  v_curr_count int;
begin
  select a.id, coalesce(a.max_group_size, 4) into v_assignment_id, v_max_size
  from public.assignment_groups g
  join public.assignments a on a.id = g.assignment_id
  where g.id = p_group_id;

  if not exists (select 1 from public.assignment_groups where id = p_group_id and leader_id = auth.uid()) then
    raise exception 'เฉพาะหัวหน้ากลุ่มเท่านั้นที่สามารถดึงเพื่อนเข้ากลุ่มได้';
  end if;

  if exists (
    select 1 from public.assignment_group_members gm
    join public.assignment_groups g on g.id = gm.group_id
    where g.assignment_id = v_assignment_id and gm.student_id = p_student_id
  ) then
    raise exception 'เพื่อนคนนี้มีกลุ่มแล้ว';
  end if;

  select count(*) into v_curr_count from public.assignment_group_members where group_id = p_group_id;
  if v_curr_count >= v_max_size then
    raise exception 'กลุ่มนี้มีสมาชิกเต็มแล้ว';
  end if;

  insert into public.assignment_group_members (group_id, student_id)
  values (p_group_id, p_student_id);
end $$;

grant execute on function public.create_assignment_group(uuid, text) to authenticated;
grant execute on function public.join_assignment_group(uuid) to authenticated;
grant execute on function public.leave_assignment_group(uuid) to authenticated;
grant execute on function public.add_member_to_group(uuid, uuid) to authenticated;
grant select, insert, update, delete on public.assignment_groups to authenticated;
grant select, insert, update, delete on public.assignment_group_members to authenticated;

-- ---------- submission_comments (Group Aware Policies) ----------
drop policy if exists submission_comments_select on public.submission_comments;
create policy submission_comments_select on public.submission_comments
  for select to authenticated using (
    public.is_admin()
    or exists (
      select 1 from public.submissions s
      join public.assignments a on a.id = s.assignment_id
      where s.id = submission_id and (
        s.student_id = auth.uid() 
        or public.teaches_subject(a.subject_id)
        or exists (
          select 1 from public.assignment_groups g
          join public.assignment_group_members gm on gm.group_id = g.id
          where g.assignment_id = a.id
            and gm.student_id = auth.uid()
            and exists (
              select 1 from public.assignment_group_members gm2
              where gm2.group_id = g.id and gm2.student_id = s.student_id
            )
        )
      )
    )
  );

drop policy if exists submission_comments_insert on public.submission_comments;
create policy submission_comments_insert on public.submission_comments
  for insert to authenticated with check (
    author_id = auth.uid() and (
      public.is_admin()
      or exists (
        select 1 from public.submissions s
        join public.assignments a on a.id = s.assignment_id
        where s.id = submission_id and (
          s.student_id = auth.uid() 
          or public.teaches_subject(a.subject_id)
          or exists (
            select 1 from public.assignment_groups g
            join public.assignment_group_members gm on gm.group_id = g.id
            where g.assignment_id = a.id
              and gm.student_id = auth.uid()
              and exists (
                select 1 from public.assignment_group_members gm2
                where gm2.group_id = g.id and gm2.student_id = s.student_id
              )
          )
        )
      )
    )
  );

-- =====================================================================
-- 13) เปิด Supabase Realtime สำหรับการแจ้งเตือนและแชทส่วนตัว
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.notifications;
    exception when duplicate_object then null; end;
    begin
      alter publication supabase_realtime add table public.submission_comments;
    exception when duplicate_object then null; end;
  end if;
end $$;


import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CreateSubjectModal } from "@/components/create-subject-modal";
import { JoinSubjectModal } from "@/components/join-subject-modal";
import { NotificationBell } from "@/components/notification-bell";
import { ProfileSettingsModal } from "@/components/profile-settings-modal";
import { StudentTodoDashboard } from "@/components/student-todo-dashboard";
import {
  BookOpen,
  GraduationCap,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Layers,
  ChevronRight,
  LogOut,
  Sliders,
} from "lucide-react";

export const dynamic = "force-dynamic";

// ชุดสี Gradient สวยสะดุดตาสำหรับแต่ละการ์ดวิชา
const CARD_GRADIENTS = [
  {
    bg: "from-blue-600 to-indigo-700",
    badge: "bg-blue-500/20 text-blue-200 border-blue-400/30",
    glow: "group-hover:shadow-blue-500/20",
    iconBg: "bg-blue-400/20 text-blue-300",
  },
  {
    bg: "from-violet-600 to-purple-800",
    badge: "bg-purple-500/20 text-purple-200 border-purple-400/30",
    glow: "group-hover:shadow-purple-500/20",
    iconBg: "bg-purple-400/20 text-purple-300",
  },
  {
    bg: "from-emerald-600 to-teal-800",
    badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
    glow: "group-hover:shadow-emerald-500/20",
    iconBg: "bg-emerald-400/20 text-emerald-300",
  },
  {
    bg: "from-rose-600 to-pink-800",
    badge: "bg-rose-500/20 text-rose-200 border-rose-400/30",
    glow: "group-hover:shadow-rose-500/20",
    iconBg: "bg-rose-400/20 text-rose-300",
  },
  {
    bg: "from-amber-600 to-orange-700",
    badge: "bg-amber-500/20 text-amber-200 border-amber-400/30",
    glow: "group-hover:shadow-amber-500/20",
    iconBg: "bg-amber-400/20 text-amber-300",
  },
];

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  // ดึง profile, enrollments, ownedSubjects และ todos พร้อมกันใน 1 roundtrip
  const [
    { data: profile },
    { data: enrollments },
    { data: ownedSubjects },
    { data: rawTodos },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("subject_members").select("subject_id").eq("student_id", user.id),
    supabase
      .from("subjects")
      .select("*, profiles!teacher_id(display_name)")
      .eq("teacher_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("v_student_todo")
      .select("*")
      .eq("student_id", user.id),
  ]);

  if (!profile) redirect("/");

  // ---- แก้บัค: subject_members!inner ซ่อนวิชาที่ยังไม่มีสมาชิก ----
  // 1) หา subject_id ที่ user ลงทะเบียนอยู่
  const enrolledIds = (enrollments ?? []).map((e) => e.subject_id);

  // 3) วิชาที่ user เป็นสมาชิก (ไม่นับที่สอนอยู่แล้ว)
  const ownedIds = new Set((ownedSubjects ?? []).map((s) => s.id));
  const filteredEnrolledIds = enrolledIds.filter((id) => !ownedIds.has(id));

  const { data: enrolledSubjects } =
    filteredEnrolledIds.length > 0
      ? await supabase
        .from("subjects")
        .select("*, profiles!teacher_id(display_name)")
        .in("id", filteredEnrolledIds)
        .order("created_at", { ascending: false })
      : { data: [] as typeof ownedSubjects };

  const mySubjects = [...(ownedSubjects ?? []), ...(enrolledSubjects ?? [])];
  const isTeacher = profile.role === "teacher";
  const isAdmin = user.email === "admin@gmail.com";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white">
      {/* Background Ambient Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-600/15 blur-[120px]" />
        <div className="absolute top-[20%] right-[-10%] w-[450px] h-[450px] rounded-full bg-purple-600/15 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[30%] w-[550px] h-[550px] rounded-full bg-blue-600/10 blur-[130px]" />
      </div>

      {/* Navigation Bar */}
      <nav className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-xl sticky top-0 z-40 transition-all">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 p-0.5 shadow-lg shadow-indigo-500/25">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-indigo-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-black tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
                  KLASS
                </span>
                <span className="text-[10px] font-bold tracking-widest px-2 py-0.5 rounded-full bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-300">
                  CLOUD
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">ระบบจัดการการเรียนรู้ (LMS)</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Notification Bell */}
            <NotificationBell currentUserId={user.id} />

            {/* User Profile Settings Modal */}
            <ProfileSettingsModal
              userId={user.id}
              currentDisplayName={profile.display_name}
              userEmail={user.email || ""}
              role={profile.role}
            />

            {/* Admin Dashboard Pill (เฉพาะ admin@gmail.com) */}
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 shadow-sm text-xs font-medium transition-colors"
              >
                <Sliders className="w-3.5 h-3.5 text-purple-400" />
                <span className="hidden sm:inline">จัดการฐานข้อมูล</span>
              </Link>
            )}

            {/* Logout Form */}
            <form action="/auth/signout" method="post">
              <Button
                variant="ghost"
                size="sm"
                type="submit"
                className="rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                title="ออกจากระบบ"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <main className="container mx-auto px-6 py-10 max-w-7xl">
        {/* Welcome Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900/90 to-indigo-950/40 p-8 md:p-10 shadow-2xl mb-12">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>ระบบการเรียนการสอนออนไลน์</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white mb-3">
              สวัสดี, <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">{profile.display_name}</span>
            </h1>
            <p className="text-slate-400 text-sm md:text-base leading-relaxed mb-6">
              {isTeacher
                ? "จัดการห้องเรียน มอบหมายงานใหม่ ตรวจการบ้าน และติดตามผลการเรียนรู้ของนักเรียนทุกคนได้ในที่เดียว"
                : "ส่งงาน ติดตามคะแนนสอบ และเรียนรู้ร่วมกับเพื่อนๆ ในชั้นเรียนได้อย่างมีประสิทธิภาพ"}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {isTeacher ? <CreateSubjectModal /> : <JoinSubjectModal />}
              <span className="text-xs text-slate-500 font-mono">
                {mySubjects.length} รายวิชาทั้งหมดของคุณ
              </span>
            </div>
          </div>

          <div className="absolute right-[-20px] bottom-[-20px] opacity-10 pointer-events-none md:opacity-20 transition-opacity">
            <BookOpen className="w-80 h-80 text-indigo-400" />
          </div>
        </div>

        {/* Student To-Do Dashboard (แสดงเฉพาะนักเรียน) */}
        {!isTeacher && (
          <div className="mb-12">
            <StudentTodoDashboard todoItems={(rawTodos as any) || []} />
          </div>
        )}

        {/* Section Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Layers className="w-6 h-6 text-indigo-400" />
              ห้องเรียนของคุณ
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              เลือกรายวิชาเพื่อเข้าสู่ห้องเรียนและติดตามงาน
            </p>
          </div>
        </div>

        {/* Subjects Grid */}
        {mySubjects.length === 0 ? (
          <div className="border border-dashed border-slate-800 rounded-3xl p-16 text-center bg-slate-900/30 backdrop-blur">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-4 text-indigo-400">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">ยังไม่มีรายวิชาในระบบ</h3>
            <p className="text-slate-400 text-sm max-w-md mx-auto mb-6">
              {isTeacher
                ? "คุณยังไม่ได้สร้างห้องเรียน คลิกปุ่มด้านล่างเพื่อเริ่มสร้างวิชาแรกของคุณ"
                : "ยังไม่ได้เข้าร่วมวิชาใดๆ นำรหัสวิชาจากอาจารย์มากรอกเพื่อเริ่มเรียน"}
            </p>
            <div className="inline-block">
              {isTeacher ? <CreateSubjectModal /> : <JoinSubjectModal />}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {mySubjects.map((subject, index) => {
              const theme = CARD_GRADIENTS[index % CARD_GRADIENTS.length];
              return (
                <Link
                  key={subject.id}
                  href={`/subjects/${subject.id}`}
                  prefetch={true}
                  className="group block relative"
                >
                  <div
                    className={`h-full rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-sm p-6 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 hover:border-slate-700 shadow-xl ${theme.glow}`}
                  >
                    <div>
                      {/* Top Banner on Card */}
                      <div className="flex items-start justify-between gap-3 mb-5">
                        <div
                          className={`w-12 h-12 rounded-xl bg-gradient-to-br ${theme.bg} flex items-center justify-center text-white shadow-md font-bold text-lg`}
                        >
                          {subject.name.slice(0, 1)}
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border ${theme.badge}`}
                          >
                            CODE: {subject.code}
                          </span>
                        </div>
                      </div>

                      {/* Subject Name & Description */}
                      <h3 className="text-xl font-bold text-white group-hover:text-indigo-300 transition-colors line-clamp-1 mb-2">
                        {subject.name}
                      </h3>
                      <p className="text-sm text-slate-400 line-clamp-2 leading-relaxed mb-6 font-sans">
                        {subject.description || "ไม่มีคำอธิบายสำหรับรายวิชานี้"}
                      </p>
                    </div>

                    {/* Card Footer Info */}
                    <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" />
                        <span>เปิดใช้งาน</span>
                      </div>

                      <div className="flex items-center gap-1 text-slate-300 font-medium group-hover:text-indigo-400 transition-colors">
                        <span>เข้าสู่ห้องเรียน</span>
                        <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

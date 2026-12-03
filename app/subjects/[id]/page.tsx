import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { CreateAssignmentModal } from "@/components/create-assignment-modal";
import { DeleteSubjectButton } from "@/components/delete-subject-button";
import { LeaveSubjectButton } from "@/components/leave-subject-button";
import { SubjectTabsContainer } from "@/components/subject-tabs-container";
import { NotificationBell } from "@/components/notification-bell";
import { ProfileSettingsModal } from "@/components/profile-settings-modal";
import { CopyCodeButton } from "@/components/copy-code-button";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Award,
  ChevronRight,
  BookOpen,
  Sparkles,
  ClipboardList,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SubjectPage({ params }: { params: { id: string } }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  // ดึงข้อมูล subject, assignments, members, profile, announcements, gradebook พร้อมกันใน 1 roundtrip
  const [
    { data: subject },
    { data: assignments },
    { data: members },
    { data: profile },
    { data: rawAnnouncements },
    { data: gradebookData },
    { data: studentSubmissions },
  ] = await Promise.all([
    supabase
      .from("subjects")
      .select("*, profiles!teacher_id(display_name)")
      .eq("id", params.id)
      .single(),
    supabase
      .from("assignments")
      .select("*")
      .eq("subject_id", params.id)
      .order("due_at", { ascending: true }),
    supabase
      .from("subject_members")
      .select("student_id, joined_at, profiles(display_name)")
      .eq("subject_id", params.id)
      .order("joined_at", { ascending: true }),
    supabase
      .from("profiles")
      .select("role, display_name")
      .eq("id", user.id)
      .single(),
    supabase
      .from("announcements")
      .select(`
        *,
        profiles(display_name),
        comments:announcement_comments(
          *,
          profiles(display_name)
        )
      `)
      .eq("subject_id", params.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("v_gradebook")
      .select("*")
      .eq("subject_id", params.id),
    supabase
      .from("submissions")
      .select("assignment_id, status, grade")
      .eq("student_id", user.id),
  ]);

  if (!subject) redirect("/home");

  const isTeacher = profile?.role === "teacher" && subject.teacher_id === user.id;
  const isAdmin = user.email === "admin@gmail.com";
  const canManage = isTeacher || isAdmin;
  const isMember = (members ?? []).some((m) => m.student_id === user.id);

  // Map submission status ของนักเรียนปัจจุบัน
  const studentSubmissionsMap: Record<string, { status: string; grade: number | null }> = {};
  (studentSubmissions || []).forEach((sub) => {
    studentSubmissionsMap[sub.assignment_id] = {
      status: sub.status,
      grade: sub.grade,
    };
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white">
      {/* Background Ambient Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-[-5%] left-[20%] w-[500px] h-[500px] rounded-full bg-indigo-600/10 blur-[130px]" />
        <div className="absolute bottom-[10%] right-[-5%] w-[450px] h-[450px] rounded-full bg-purple-600/10 blur-[130px]" />
      </div>

      {/* Navigation */}
      <nav className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-xl sticky top-0 z-40">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/home"
              prefetch={true}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ห้องเรียนทั้งหมด</span>
            </Link>
            <div className="h-4 w-px bg-slate-800" />
            <div>
              <h1 className="text-lg font-bold text-white truncate max-w-xs md:max-w-md">
                {subject.name}
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                <span>CODE: {subject.code}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell currentUserId={user.id} />
            <ProfileSettingsModal
              userId={user.id}
              currentDisplayName={profile?.display_name || "ผู้ใช้งาน"}
              userEmail={user.email || ""}
              role={profile?.role || "student"}
            />
            {canManage && <CreateAssignmentModal subjectId={params.id} />}
            {canManage && (
              <DeleteSubjectButton
                subjectId={subject.id}
                subjectName={subject.name}
              />
            )}
            {!isTeacher && isMember && (
              <LeaveSubjectButton
                subjectId={subject.id}
                subjectName={subject.name}
              />
            )}
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 py-10 max-w-6xl space-y-10">
        {/* Subject Header Banner */}
        <div className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900/90 to-indigo-950/40 p-8 md:p-10 shadow-2xl relative overflow-hidden">
          <div className="max-w-3xl relative z-10">
            <div className="mb-4">
              <CopyCodeButton code={subject.code} />
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-3 tracking-tight">
              {subject.name}
            </h2>
            <p className="text-slate-400 text-sm md:text-base leading-relaxed mb-6 font-sans">
              {subject.description || "ยินดีต้อนรับสู่ห้องเรียนออนไลน์"}
            </p>

            <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/80">
                <ClipboardList className="w-4 h-4 text-indigo-400" />
                <span>{assignments?.length || 0} การบ้าน/งานที่มอบหมาย</span>
              </div>
              {isTeacher && (
                <div className="px-3 py-1.5 rounded-lg bg-purple-950/50 border border-purple-800/50 text-purple-300">
                  สิทธิ์ผู้สอน: คุณเป็นผู้ดูแลวิชานี้
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Subject Tabs (Assignments, Stream, Gradebook, Students) */}
        <SubjectTabsContainer
          subjectId={subject.id}
          subjectName={subject.name}
          isTeacher={isTeacher}
          canManage={canManage}
          currentUserId={user.id}
          assignments={assignments || []}
          announcements={(rawAnnouncements as any) || []}
          members={(members as any) || []}
          gradebookData={(gradebookData as any) || []}
          studentSubmissionsMap={studentSubmissionsMap}
        />
      </main>
    </div>
  );
}

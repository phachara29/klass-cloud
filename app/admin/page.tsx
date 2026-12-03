import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DatabaseConsole } from "@/components/admin-database-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  // ตรวจสอบสิทธิ์เฉพาะผู้ดูแลระบบสูงสุด (admin@gmail.com)
  const isAdmin = user.email === "admin@gmail.com";

  if (!isAdmin) {
    redirect("/home");
  }

  // ดึงข้อมูลครบทุกตารางสำหรับ Admin Control Center
  const [
    { data: profiles },
    { data: subjects },
    { data: assignments },
    { data: submissions },
    { data: subjectMembers },
    { data: submissionFiles },
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    supabase
      .from("subjects")
      .select("*, profiles!teacher_id(id, display_name, role)")
      .order("created_at", { ascending: false }),
    supabase
      .from("assignments")
      .select("*, subjects(id, name, code, teacher_id, profiles!teacher_id(id, display_name))")
      .order("created_at", { ascending: false }),
    supabase
      .from("submissions")
      .select(
        "*, profiles(id, display_name), assignments(id, title, points, due_at, is_group, subject_id, subjects(id, name, code, teacher_id, profiles!teacher_id(id, display_name)))"
      )
      .order("submitted_at", { ascending: false }),
    supabase
      .from("subject_members")
      .select("subject_id, student_id, joined_at, profiles(display_name)")
      .order("joined_at", { ascending: true }),
    supabase.from("submission_files").select("*"),
  ]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <nav className="border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-xl sticky top-0 z-30 px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/20 shrink-0">
              DB
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                  ศูนย์ควบคุมและจัดการฐานข้อมูล (Admin Console)
                </h1>
                <span className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono px-2 py-0.5 rounded-full">
                  CONNECTED
                </span>
                <span className="hidden sm:inline-flex bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px] font-mono px-2 py-0.5 rounded-full">
                  ADMIN: {user.email}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-sans truncate">
                ดูข้อมูลครูทุกคน รายวิชา งานที่สั่ง การส่งงานของนักเรียน และจัดการสิทธิ์ผู้ใช้ทั้งหมด
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link href="/home">
              <Button variant="outline" size="sm" className="bg-slate-800/90 border-slate-700 text-slate-200 hover:bg-slate-700 hover:text-white rounded-xl text-xs">
                ← กลับหน้าห้องเรียน
              </Button>
            </Link>
            <form action="/auth/signout" method="post">
              <Button variant="ghost" size="sm" type="submit" className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl text-xs">
                ออกจากระบบ
              </Button>
            </form>
          </div>
        </div>
      </nav>

      {/* Main Admin Console Workspace */}
      <main className="max-w-7xl mx-auto p-6">
        <DatabaseConsole
          initialProfiles={(profiles as any) || []}
          initialSubjects={(subjects as any) || []}
          initialAssignments={(assignments as any) || []}
          initialSubmissions={(submissions as any) || []}
          initialMembers={(subjectMembers as any) || []}
          initialFiles={(submissionFiles as any) || []}
          currentUserId={user.id}
        />
      </main>
    </div>
  );
}

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDate, formatScore } from "@/lib/utils";
import { resolveFileUrls } from "@/lib/storage";
import { SubmissionForm } from "@/components/submission-form";
import { GradeModal } from "@/components/grade-modal";
import { EditAssignmentModal } from "@/components/edit-assignment-modal";
import { DeleteAssignmentButton } from "@/components/delete-assignment-button";
import { AssignmentGroupManager } from "@/components/assignment-group-manager";
import { UnsubmitButton } from "@/components/unsubmit-button";
import { NotificationBell } from "@/components/notification-bell";
import { ProfileSettingsModal } from "@/components/profile-settings-modal";
import { SubmissionPrivateComments } from "@/components/submission-private-comments";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Award,
  CheckCircle2,
  AlertCircle,
  FileText,
  User,
  Send,
  ExternalLink,
  Paperclip,
  RotateCcw,
  Sparkles,
  Users,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AssignmentPage({ params }: { params: { id: string } }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  // ดึง assignment, profile และกลุ่ม พร้อมกันใน 1 roundtrip
  const [
    { data: assignment },
    { data: profile },
    { data: rawGroups },
  ] = await Promise.all([
    supabase
      .from("assignments")
      .select(`
        *,
        subjects(name, code)
      `)
      .eq("id", params.id)
      .single(),
    supabase.from("profiles").select("role, display_name").eq("id", user.id).single(),
    supabase
      .from("assignment_groups")
      .select(`
        *,
        members:assignment_group_members(
          student_id,
          joined_at,
          profiles(display_name)
        )
      `)
      .eq("assignment_id", params.id)
      .order("created_at", { ascending: true }),
  ]);

  if (!assignment) redirect("/home");

  const isTeacher = profile?.role === "teacher";
  const isAdmin = user.email === "admin@gmail.com";
  const canManage = isTeacher || isAdmin;
  const isGroupAssignment = Boolean((assignment as any).is_group);
  const maxGroupSize = (assignment as any).max_group_size || 4;

  const initialGroups = (rawGroups || []).map((g: any) => ({
    id: g.id,
    assignment_id: g.assignment_id,
    name: g.name,
    leader_id: g.leader_id,
    created_at: g.created_at,
    members: g.members || [],
  }));

  // หาวิชา/กลุ่ม ที่นักเรียนปัจจุบันสังกัด
  const myGroup = isGroupAssignment
    ? initialGroups.find((g: any) =>
        (g.members || []).some((m: any) => m.student_id === user.id)
      )
    : null;

  // ดึงข้อมูลเพื่อนร่วมวิชา (สำหรับงานกลุ่ม) และการส่งงานใน parallel roundtrip
  const [
    { data: subjectMembers },
    { data: mySubmission },
    { data: submissions },
  ] = await Promise.all([
    isGroupAssignment
      ? supabase
          .from("subject_members")
          .select("student_id, profiles(display_name)")
          .eq("subject_id", assignment.subject_id)
      : Promise.resolve({ data: [] }),
    !canManage
      ? supabase
          .from("submissions")
          .select("*")
          .eq("assignment_id", params.id)
          .eq("student_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    canManage
      ? supabase
          .from("submissions")
          .select(`
            *,
            profiles(display_name)
          `)
          .eq("assignment_id", params.id)
          .order("submitted_at", { ascending: false })
      : Promise.resolve({ data: null }),
  ]);

  // ตรวจสอบงานกลุ่ม: หากตนเองยังไม่ได้กดส่ง แต่เพื่อนในกลุ่มส่งแล้ว ให้แชร์ผลงานร่วมกัน
  let effectiveSubmission = mySubmission;
  let isSubmittedByTeammate = false;
  let teammateSubmitterName = "";

  if (!canManage && isGroupAssignment && myGroup) {
    if (!effectiveSubmission) {
      const groupMemberIds = (myGroup.members || []).map((m: any) => m.student_id);
      if (groupMemberIds.length > 0) {
        const { data: teamSub } = await supabase
          .from("submissions")
          .select("*, profiles:student_id(display_name)")
          .eq("assignment_id", params.id)
          .in("student_id", groupMemberIds)
          .maybeSingle();

        if (teamSub) {
          effectiveSubmission = teamSub;
          isSubmittedByTeammate = teamSub.student_id !== user.id;
          teammateSubmitterName = (teamSub as any).profiles?.display_name || "เพื่อนร่วมกลุ่ม";
        }
      }
    }
  }

  // ดึงไฟล์แนบใน 1 query รวม
  const submissionIds = (submissions || []).map((s: any) => s.id);
  const targetSubmissionIds = canManage
    ? submissionIds
    : effectiveSubmission
    ? [effectiveSubmission.id]
    : [];

  const { data: allFetchedFiles } =
    targetSubmissionIds.length > 0
      ? await supabase
          .from("submission_files")
          .select("*")
          .in("submission_id", targetSubmissionIds)
      : { data: [] };

  const myFilesRaw = !canManage
    ? (allFetchedFiles || []).filter((f: any) => f.submission_id === effectiveSubmission?.id)
    : [];

  const rawAttachments: any[] = Array.isArray((assignment as any).attachments)
    ? (assignment as any).attachments
    : [];

  // สร้าง Signed URLs สำหรับไฟล์แนบทั้งหมดใน private bucket (klass-files)
  const allFilePaths = [
    ...rawAttachments.map((f: any) => f.path || f.url).filter(Boolean),
    ...(allFetchedFiles || []).map((f: any) => f.object_path).filter(Boolean),
  ];
  const signedUrlMap = await resolveFileUrls(supabase, allFilePaths);

  const resolvedAttachments = rawAttachments.map((f: any) => {
    const rawPath = f.path || f.url || "";
    return {
      ...f,
      path: rawPath,
      url: signedUrlMap[rawPath] || f.url || "",
    };
  });

  const myFiles = myFilesRaw.map((f: any) => ({
    ...f,
    signedUrl: signedUrlMap[f.object_path] || f.object_path || "",
  }));

  const filesBySubmission: Record<string, any[]> = {};
  if (canManage) {
    (allFetchedFiles || []).forEach((f: any) => {
      if (!filesBySubmission[f.submission_id]) filesBySubmission[f.submission_id] = [];
      filesBySubmission[f.submission_id].push({
        ...f,
        signedUrl: signedUrlMap[f.object_path] || f.object_path || "",
      });
    });
  }

  const isOverdue = assignment.due_at && new Date(assignment.due_at) < new Date();

  const availableClassmates = (subjectMembers || []).map((m: any) => ({
    student_id: m.student_id,
    display_name: m.profiles?.display_name || "นักเรียน",
  }));

  // Map รหัสนักเรียนเข้ากับชื่อกลุ่ม เพื่อให้ครูเห็นชื่อกลุ่มตอนตรวจ
  const studentToGroupMap: Record<string, { id: string; name: string }> = {};
  (rawGroups || []).forEach((g: any) => {
    (g.members || []).forEach((m: any) => {
      studentToGroupMap[m.student_id] = {
        id: g.id,
        name: g.name,
      };
    });
  });

  // ดึงลิงก์อ้างอิงจากคอลัมน์ หรือค้นหาในเนื้อหาคำอธิบาย
  const refLink =
    (assignment as any).reference_link ||
    (assignment.description?.match(/https?:\/\/[^\s]+/)?.[0] ?? "");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white">
      {/* Background Ambient Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-[-5%] left-[10%] w-[500px] h-[500px] rounded-full bg-indigo-600/10 blur-[130px]" />
        <div className="absolute bottom-[5%] right-[10%] w-[450px] h-[450px] rounded-full bg-purple-600/10 blur-[130px]" />
      </div>

      {/* Navigation */}
      <nav className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-xl sticky top-0 z-40">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href={assignment.subject_id ? `/subjects/${assignment.subject_id}` : "/home"}
              prefetch={true}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับไปยังห้องเรียน</span>
            </Link>
            <div className="h-4 w-px bg-slate-800" />
            <div className="text-xs font-mono text-indigo-400">
              {assignment.subjects?.name} ({assignment.subjects?.code})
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
            {canManage && (
              <>
                <EditAssignmentModal
                  assignmentId={assignment.id}
                  subjectId={assignment.subject_id}
                  initialTitle={assignment.title}
                  initialDescription={assignment.description || ""}
                  initialPoints={assignment.points}
                  initialDueAt={assignment.due_at}
                  initialReferenceLink={(assignment as any).reference_link || ""}
                  initialAttachments={resolvedAttachments}
                  initialIsGroup={isGroupAssignment}
                  initialMaxGroupSize={maxGroupSize}
                />
                <DeleteAssignmentButton
                  assignmentId={assignment.id}
                  assignmentTitle={assignment.title}
                  subjectId={assignment.subject_id}
                  attachmentPaths={rawAttachments.map((f: any) => f.path || f.url).filter(Boolean)}
                />
              </>
            )}
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 py-10 max-w-4xl space-y-8">
        {/* Assignment Hero Card */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 backdrop-blur-sm p-8 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                  {assignment.subjects?.name}
                </span>
                {(assignment as any).assignment_type && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 uppercase">
                    {(assignment as any).assignment_type}
                  </span>
                )}
                {isGroupAssignment && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    <span>งานกลุ่ม ({maxGroupSize} คน/กลุ่ม)</span>
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-extrabold text-white tracking-tight">
                {assignment.title}
              </h1>
            </div>

            <div className="flex items-center gap-3 bg-slate-800/80 border border-slate-700/80 px-4 py-2 rounded-2xl">
              <Award className="w-5 h-5 text-amber-400" />
              <div>
                <div className="text-[10px] uppercase font-mono text-slate-400">คะแนนเต็ม</div>
                <div className="text-lg font-bold text-white">{assignment.points} คะแนน</div>
              </div>
            </div>
          </div>

          {/* Due date status bar */}
          {assignment.due_at && (
            <div className="flex items-center gap-2 text-xs font-mono py-2.5 px-4 rounded-xl bg-slate-950 border border-slate-800">
              <Calendar className="w-4 h-4 text-indigo-400" />
              <span className="text-slate-400">กำหนดส่ง:</span>
              <span className="text-white font-medium">{formatDate(assignment.due_at)}</span>
              <span className="mx-2 text-slate-700">|</span>
              {isOverdue ? (
                <span className="text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> เลยกำหนดเวลาส่งแล้ว
                </span>
              ) : (
                <span className="text-emerald-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> กำลังเปิดรับงาน
                </span>
              )}
            </div>
          )}

          {/* Description */}
          <div className="pt-4 border-t border-slate-800/80 space-y-4">
            <h3 className="text-xs font-mono font-semibold uppercase text-slate-400 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-indigo-400" />
              <span>คำสั่ง / ข้อกำหนดชิ้นงาน</span>
            </h3>
            <div className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-sans bg-slate-950/60 p-5 rounded-2xl border border-slate-800/60">
              {assignment.description || "ไม่มีคำอธิบายเพิ่มเติม"}
            </div>

            {/* สื่อการสอน / ลิงก์อ้างอิงจากครู */}
            {refLink && (
              <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-800/50 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white font-sans">
                      สื่อการสอน / เอกสารตัวอย่างจากครูผู้สอน
                    </p>
                    <p className="text-xs text-indigo-300/80 truncate font-mono">
                      {refLink}
                    </p>
                  </div>
                </div>

                <a
                  href={refLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 transition-colors shadow-sm"
                >
                  <span>เปิดดูสื่อการสอน</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* เอกสารและไฟล์ที่ครูแนบให้นักเรียนดาวน์โหลด */}
            {resolvedAttachments.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-slate-800/80">
                <h4 className="text-xs font-mono font-semibold uppercase text-slate-400 flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4 text-indigo-400" />
                  <span>
                    เอกสารประกอบ / ใบงานจากอาจารย์ผู้สอน ({resolvedAttachments.length} ไฟล์)
                  </span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {resolvedAttachments.map((f: any) => {
                    const fileUrl = f.url || "";
                    const isImg =
                      f.isImage ||
                      fileUrl.startsWith("data:image/") ||
                      f.name?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                    return (
                      <div
                        key={f.id}
                        className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5 flex items-center gap-3 hover:border-slate-700 transition-colors shadow-sm"
                      >
                        {isImg && fileUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={fileUrl}
                            alt={f.name}
                            className="w-12 h-12 rounded-xl object-cover border border-slate-800 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                            <FileText className="w-6 h-6" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-white truncate font-sans">
                            {f.name}
                          </p>
                          {fileUrl && (
                            <a
                              href={fileUrl}
                              target="_blank"
                              download={f.name}
                              rel="noopener noreferrer"
                              className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 mt-1"
                            >
                              <span>เปิดดู / ดาวน์โหลด</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ระบบจัดกลุ่มทำงานสำหรับงานกลุ่ม */}
        {isGroupAssignment && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 backdrop-blur-sm p-8 shadow-2xl">
            <AssignmentGroupManager
              assignmentId={assignment.id}
              maxGroupSize={maxGroupSize}
              currentUserId={user.id}
              isTeacher={canManage}
              initialGroups={initialGroups}
              availableClassmates={availableClassmates}
            />
          </div>
        )}

        {/* Student Submission Box */}
        {!canManage && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 backdrop-blur-sm p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-indigo-400" />
                <h2 className="text-xl font-bold text-white">ส่งผลงานของคุณ</h2>
              </div>
              <div className="text-xs font-mono text-slate-400">
                {effectiveSubmission ? `ส่งเมื่อ: ${formatDate(effectiveSubmission.submitted_at)}` : "ยังไม่ได้ส่ง"}
              </div>
            </div>

            {effectiveSubmission && effectiveSubmission.status !== "returned" ? (
              <div className="space-y-6">
                {/* Status Banners */}
                {isSubmittedByTeammate && (
                  <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-800/60 flex items-center gap-3 text-purple-200 text-xs">
                    <Users className="w-5 h-5 text-purple-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-sm">
                        {teammateSubmitterName} ได้ส่งงานในนามกลุ่ม "{myGroup?.name}"
                      </div>
                      <p className="text-[11px] text-purple-300/80 mt-0.5">
                        เพื่อนร่วมกลุ่มส่งงานเรียบร้อยแล้ว ทุกคนในกลุ่มจะได้รับผลการตรวจและคะแนนร่วมกัน
                      </p>
                    </div>
                  </div>
                )}

                {effectiveSubmission.status === "graded" && effectiveSubmission.grade !== null && (
                  <div className="p-6 rounded-2xl bg-emerald-950/40 border border-emerald-800/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-emerald-400 font-bold">
                        <CheckCircle2 className="w-5 h-5" /> ตรวจเรียบร้อยแล้ว
                      </div>
                      <div className="text-xl font-extrabold text-emerald-300 font-mono">
                        {formatScore(effectiveSubmission.grade, assignment.points)} คะแนน
                      </div>
                    </div>
                    {effectiveSubmission.feedback && (
                      <div className="text-xs text-emerald-200/90 bg-emerald-900/30 p-3 rounded-lg border border-emerald-800/40">
                        <span className="font-semibold text-emerald-300">ความเห็นจากอาจารย์:</span> {effectiveSubmission.feedback}
                      </div>
                    )}
                  </div>
                )}

                {effectiveSubmission.status === "submitted" && (
                  <div className="p-4 rounded-xl bg-indigo-950/40 border border-indigo-800/60 flex flex-wrap items-center justify-between gap-3 text-indigo-300 text-sm">
                    <div className="flex items-center gap-3">
                      <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span>ส่งงานสำเร็จแล้ว — อยู่ระหว่างรออาจารย์ตรวจและให้คะแนน</span>
                    </div>
                    <UnsubmitButton
                      submissionId={effectiveSubmission.id}
                      filePaths={myFiles.map((f: any) => f.object_path).filter(Boolean)}
                    />
                  </div>
                )}

                {/* Submitted text */}
                <div>
                  <div className="text-xs font-mono text-slate-400 uppercase mb-2">ข้อความที่ส่ง:</div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 whitespace-pre-wrap font-sans">
                    {effectiveSubmission.body || "ไม่มีข้อความ"}
                  </div>
                </div>

                {/* Submitted files gallery */}
                {myFiles && myFiles.length > 0 && (
                  <div className="space-y-3">
                    <div className="text-xs font-mono text-slate-400 uppercase flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                      <span>ไฟล์และรูปภาพที่ส่ง ({myFiles.length} ไฟล์):</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {myFiles.map((file: any) => {
                        const fileUrl = file.signedUrl || file.object_path;
                        const isImg =
                          fileUrl?.startsWith("data:image/") ||
                          file.file_name?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                        return (
                          <div
                            key={file.id}
                            className="rounded-xl border border-slate-800 bg-slate-950 p-3 flex items-center gap-3"
                          >
                            {isImg && fileUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={fileUrl}
                                alt={file.file_name}
                                className="w-12 h-12 rounded-lg object-cover border border-slate-800 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                                <FileText className="w-6 h-6" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-white truncate font-sans">
                                {file.file_name}
                              </p>
                              {fileUrl && (
                                <a
                                  href={fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 mt-0.5"
                                >
                                  <span>เปิดดูไฟล์</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ความคิดเห็นส่วนตัวสนทนากับครู */}
                <div className="pt-4 border-t border-slate-800/80">
                  <SubmissionPrivateComments
                    submissionId={effectiveSubmission.id}
                    currentUserId={user.id}
                    isTeacher={false}
                    targetName="อาจารย์ผู้สอน"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {isGroupAssignment && !myGroup ? (
                  <div className="p-5 rounded-2xl bg-amber-950/40 border border-amber-800/60 flex items-center gap-3 text-amber-200 text-xs">
                    <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <span className="font-bold text-amber-300">ชิ้นงานนี้เป็นงานกลุ่ม:</span>{" "}
                      กรุณาสร้างกลุ่มหรือขอเข้ากลุ่มด้านบนก่อน จึงจะสามารถส่งผลงานได้
                    </div>
                  </div>
                ) : (
                  <>
                    {isGroupAssignment && myGroup && (
                      <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-800/60 flex items-center gap-2.5 text-indigo-200 text-xs">
                        <Users className="w-4 h-4 text-indigo-400 shrink-0" />
                        <span>
                          คุณอยู่ในกลุ่ม <strong className="text-white">&ldquo;{myGroup.name}&rdquo;</strong> (สมาชิก {myGroup.members.length}/{maxGroupSize} คน) — สมาชิกคนใดคนหนึ่งสามารถส่งงานแทนกลุ่มได้
                        </span>
                      </div>
                    )}

                    {effectiveSubmission?.status === "returned" && (
                      <div className="p-6 rounded-2xl bg-amber-950/40 border border-amber-800/60 space-y-3">
                        <div className="flex items-center gap-2 text-amber-400 font-bold">
                          <RotateCcw className="w-5 h-5" /> อาจารย์ส่งคืนให้แก้ไข
                        </div>
                        {effectiveSubmission.feedback && (
                          <div className="text-xs text-amber-200/90 bg-amber-900/30 p-3.5 rounded-xl border border-amber-800/40">
                            <span className="font-semibold text-amber-300">ข้อเสนอแนะที่ต้องแก้:</span> {effectiveSubmission.feedback}
                          </div>
                        )}
                        <p className="text-xs text-amber-300/80">
                          คุณสามารถแก้ไขข้อความ อัปโหลดไฟล์ใหม่ หรือแนบลิงก์เพิ่มเติมด้านล่างแล้วกดส่งใหม่อีกครั้ง
                        </p>
                      </div>
                    )}

                    <SubmissionForm
                      assignmentId={params.id}
                      existingSubmission={effectiveSubmission}
                      existingFiles={myFiles}
                    />
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Teacher / Admin Submissions List */}
        {canManage && submissions && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 backdrop-blur-sm p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-indigo-400" />
                <h2 className="text-xl font-bold text-white">ผลงานที่นักเรียนส่งเข้ามา</h2>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                ส่งแล้ว {submissions.length} คน
              </span>
            </div>

            {submissions.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm font-mono">
                ยังไม่มีนักเรียนส่งงานสำหรับรายการนี้
              </div>
            ) : (
              <div className="space-y-4">
                {submissions.map((sub: any) => {
                  const studentFiles = filesBySubmission[sub.id] || [];
                  return (
                    <div
                      key={sub.id}
                      className="p-5 rounded-2xl border border-slate-800 bg-slate-950/70 hover:border-slate-700 transition-all space-y-3"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-xs text-white shadow-sm">
                            {sub.profiles?.display_name?.slice(0, 2).toUpperCase() || "ST"}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-white font-sans text-sm">
                                {sub.profiles?.display_name}
                              </span>
                              {studentToGroupMap[sub.student_id] && (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 flex items-center gap-1">
                                  <Users className="w-3 h-3 text-purple-400" />
                                  <span>กลุ่ม: {studentToGroupMap[sub.student_id].name}</span>
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 font-mono">
                              ส่งเมื่อ: {formatDate(sub.submitted_at, true)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {sub.grade !== null && (
                            <div className="text-sm font-mono font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-2.5 py-1 rounded-lg">
                              {formatScore(sub.grade, assignment.points)} คะแนน
                            </div>
                          )}
                          <GradeModal
                            submissionId={sub.id}
                            studentName={sub.profiles?.display_name || "นักเรียน"}
                            maxPoints={assignment.points}
                            currentGrade={sub.grade}
                            currentFeedback={sub.feedback}
                            submissionBody={sub.body}
                            files={studentFiles}
                            groupName={studentToGroupMap[sub.student_id]?.name}
                            currentUserId={user.id}
                          />
                        </div>
                      </div>

                      {/* แสดงข้อความและลิงก์ของนักเรียน */}
                      {sub.body && (
                        <div className="text-xs text-slate-300 bg-slate-900/80 p-3.5 rounded-xl border border-slate-800/80 whitespace-pre-wrap font-sans">
                          {sub.body}
                        </div>
                      )}

                      {/* แสดงไฟล์และรูปภาพของนักเรียนในรายการ */}
                      {studentFiles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {studentFiles.map((f: any) => {
                            const fileUrl = f.signedUrl || f.object_path;
                            const isImg =
                              fileUrl?.startsWith("data:image/") ||
                              f.file_name?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                            return (
                              <a
                                key={f.id}
                                href={fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-indigo-500/40 text-[11px] text-slate-300 hover:text-white transition-colors"
                              >
                                {isImg && fileUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={fileUrl}
                                    alt={f.file_name}
                                    className="w-5 h-5 rounded object-cover"
                                  />
                                ) : (
                                  <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                                )}
                                <span className="max-w-[140px] truncate">{f.file_name}</span>
                                <ExternalLink className="w-3 h-3 text-slate-500" />
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

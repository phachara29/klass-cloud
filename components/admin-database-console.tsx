"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, formatScore } from "@/lib/utils";
import { resolveFileUrls } from "@/lib/storage";
import {
  Users,
  BookOpen,
  ClipboardList,
  Inbox,
  Search,
  Trash2,
  ExternalLink,
  Eye,
  Award,
  Clock,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  GraduationCap,
  Edit3,
  ChevronRight,
  Paperclip,
  FileText,
  FolderTree,
  Calendar,
  AlertCircle,
  Sparkles,
  UserCheck,
} from "lucide-react";

type AdminTab = "explorer" | "subjects" | "assignments" | "submissions" | "profiles";

interface ProfileRow {
  id: string;
  role: "teacher" | "student";
  display_name: string;
  created_at: string;
}

interface SubjectRow {
  id: string;
  code: string;
  name: string;
  description: string;
  teacher_id: string;
  archived_at?: string | null;
  created_at: string;
  profiles?: {
    id?: string;
    display_name: string;
    role?: string;
  } | null;
}

interface AssignmentRow {
  id: string;
  subject_id: string;
  title: string;
  description: string;
  points: number;
  due_at: string | null;
  assignment_type?: string;
  is_group?: boolean;
  max_group_size?: number;
  reference_link?: string;
  created_by: string;
  created_at: string;
  subjects?: {
    id: string;
    name: string;
    code: string;
    teacher_id: string;
    profiles?: {
      id?: string;
      display_name: string;
    } | null;
  } | null;
}

interface SubmissionRow {
  id: string;
  assignment_id: string;
  student_id: string;
  body: string;
  status: "submitted" | "graded" | "returned";
  grade: number | null;
  feedback: string;
  submitted_at: string;
  graded_at: string | null;
  profiles?: {
    id?: string;
    display_name: string;
  } | null;
  assignments?: {
    id: string;
    title: string;
    points: number;
    due_at: string | null;
    is_group?: boolean;
    subject_id: string;
    subjects?: {
      id: string;
      name: string;
      code: string;
      teacher_id: string;
      profiles?: {
        id?: string;
        display_name: string;
      } | null;
    } | null;
  } | null;
}

interface SubjectMemberRow {
  subject_id: string;
  student_id: string;
  joined_at: string;
  profiles?: {
    display_name: string;
  } | null;
}

interface SubmissionFileRow {
  id: string;
  submission_id: string;
  object_path: string;
  file_name: string;
  size_bytes: number;
}

interface DatabaseConsoleProps {
  initialProfiles: ProfileRow[];
  initialSubjects: SubjectRow[];
  initialAssignments: AssignmentRow[];
  initialSubmissions: SubmissionRow[];
  initialMembers?: SubjectMemberRow[];
  initialFiles?: SubmissionFileRow[];
  currentUserId: string;
}

type ConfirmAction =
  | { type: "user"; id: string; label: string }
  | { type: "subject"; id: string; label: string }
  | { type: "assignment"; id: string; label: string }
  | { type: "submission"; id: string; label: string };

export function DatabaseConsole({
  initialProfiles,
  initialSubjects,
  initialAssignments,
  initialSubmissions,
  initialMembers = [],
  initialFiles = [],
  currentUserId,
}: DatabaseConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("explorer");
  const [profiles, setProfiles] = useState<ProfileRow[]>(initialProfiles);
  const [subjects, setSubjects] = useState<SubjectRow[]>(initialSubjects);
  const [assignments, setAssignments] = useState<AssignmentRow[]>(initialAssignments);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>(initialSubmissions);
  const [members, setMembers] = useState<SubjectMemberRow[]>(initialMembers);
  const [files, setFiles] = useState<SubmissionFileRow[]>(initialFiles);

  // Sync เมื่อ Server Component รีเฟรชข้อมูลใหม่
  useEffect(() => setProfiles(initialProfiles), [initialProfiles]);
  useEffect(() => setSubjects(initialSubjects), [initialSubjects]);
  useEffect(() => setAssignments(initialAssignments), [initialAssignments]);
  useEffect(() => setSubmissions(initialSubmissions), [initialSubmissions]);
  useEffect(() => setMembers(initialMembers), [initialMembers]);
  useEffect(() => setFiles(initialFiles), [initialFiles]);

  // Global Teacher Category Filter & Cascaded Filters
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("all");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>("all");
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState<"all" | "submitted" | "graded" | "returned">("all");
  const [profileRoleFilter, setProfileRoleFilter] = useState<"all" | "teacher" | "student">("all");
  const [search, setSearch] = useState("");

  // Explorer Drill-down Selection
  const [explorerSubjectId, setExplorerSubjectId] = useState<string | null>(null);
  const [explorerAssignmentId, setExplorerAssignmentId] = useState<string | null>(null);

  // Modals & Action States
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [editNameModal, setEditNameModal] = useState<{ id: string; name: string } | null>(null);
  const [editingNameValue, setEditingNameValue] = useState("");
  const [inspectSubmission, setInspectSubmission] = useState<SubmissionRow | null>(null);
  const [inspectSignedUrls, setInspectSignedUrls] = useState<Record<string, string>>({});

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (!inspectSubmission) {
      setInspectSignedUrls({});
      return;
    }
    const subFiles = files.filter((f) => f.submission_id === inspectSubmission.id);
    if (subFiles.length === 0) {
      setInspectSignedUrls({});
      return;
    }
    resolveFileUrls(
      supabase,
      subFiles.map((f) => f.object_path)
    ).then(setInspectSignedUrls);
  }, [inspectSubmission, files, supabase]);

  // Map helper lookups
  const membersBySubject = useMemo(() => {
    const map: Record<string, SubjectMemberRow[]> = {};
    for (const m of members) {
      if (!map[m.subject_id]) map[m.subject_id] = [];
      map[m.subject_id].push(m);
    }
    return map;
  }, [members]);

  const filesBySubmission = useMemo(() => {
    const map: Record<string, SubmissionFileRow[]> = {};
    for (const f of files) {
      if (!map[f.submission_id]) map[f.submission_id] = [];
      map[f.submission_id].push(f);
    }
    return map;
  }, [files]);

  const assignmentsBySubject = useMemo(() => {
    const map: Record<string, AssignmentRow[]> = {};
    for (const a of assignments) {
      if (!map[a.subject_id]) map[a.subject_id] = [];
      map[a.subject_id].push(a);
    }
    return map;
  }, [assignments]);

  const submissionsByAssignment = useMemo(() => {
    const map: Record<string, SubmissionRow[]> = {};
    for (const sub of submissions) {
      if (!map[sub.assignment_id]) map[sub.assignment_id] = [];
      map[sub.assignment_id].push(sub);
    }
    return map;
  }, [submissions]);

  // Helper ดึง teacher_id ของ assignment / submission อย่างปลอดภัย
  const subjectTeacherMap = useMemo(() => {
    const map: Record<string, { teacher_id: string; teacher_name: string; subject_name: string; subject_code: string }> = {};
    for (const s of subjects) {
      map[s.id] = {
        teacher_id: s.teacher_id,
        teacher_name: s.profiles?.display_name || "ครูผู้สอน",
        subject_name: s.name,
        subject_code: s.code,
      };
    }
    return map;
  }, [subjects]);

  function getAssignmentTeacherId(a: AssignmentRow): string {
    return a.subjects?.teacher_id || subjectTeacherMap[a.subject_id]?.teacher_id || a.created_by;
  }

  function getAssignmentTeacherName(a: AssignmentRow): string {
    return (
      a.subjects?.profiles?.display_name ||
      subjectTeacherMap[a.subject_id]?.teacher_name ||
      "ไม่ระบุผู้สอน"
    );
  }

  function getSubmissionTeacherId(sub: SubmissionRow): string {
    return (
      sub.assignments?.subjects?.teacher_id ||
      (sub.assignments?.subject_id ? subjectTeacherMap[sub.assignments.subject_id]?.teacher_id : "") ||
      ""
    );
  }

  function getSubmissionTeacherName(sub: SubmissionRow): string {
    return (
      sub.assignments?.subjects?.profiles?.display_name ||
      (sub.assignments?.subject_id ? subjectTeacherMap[sub.assignments.subject_id]?.teacher_name : "") ||
      "ไม่ระบุผู้สอน"
    );
  }

  // สร้างหมวดหมู่ครูทั้งหมด (รวมทุกคนที่ role=teacher หรือเป็นเจ้าของวิชา)
  const teacherCategories = useMemo(() => {
    const teacherMap = new Map<
      string,
      {
        id: string;
        display_name: string;
        role: string;
        subjectCount: number;
        assignmentCount: number;
        submissionCount: number;
        gradedCount: number;
        studentCount: number;
      }
    >();

    for (const p of profiles) {
      if (p.role === "teacher") {
        teacherMap.set(p.id, {
          id: p.id,
          display_name: p.display_name,
          role: p.role,
          subjectCount: 0,
          assignmentCount: 0,
          submissionCount: 0,
          gradedCount: 0,
          studentCount: 0,
        });
      }
    }

    for (const s of subjects) {
      if (!teacherMap.has(s.teacher_id)) {
        teacherMap.set(s.teacher_id, {
          id: s.teacher_id,
          display_name: s.profiles?.display_name || "ผู้สอน",
          role: s.profiles?.role || "teacher",
          subjectCount: 0,
          assignmentCount: 0,
          submissionCount: 0,
          gradedCount: 0,
          studentCount: 0,
        });
      }
      const entry = teacherMap.get(s.teacher_id)!;
      entry.subjectCount += 1;
      entry.studentCount += (membersBySubject[s.id] || []).length;
    }

    for (const a of assignments) {
      const tid = getAssignmentTeacherId(a);
      const entry = teacherMap.get(tid);
      if (entry) entry.assignmentCount += 1;
    }

    for (const sub of submissions) {
      const tid = getSubmissionTeacherId(sub);
      const entry = teacherMap.get(tid);
      if (entry) {
        entry.submissionCount += 1;
        if (sub.status === "graded") entry.gradedCount += 1;
      }
    }

    return Array.from(teacherMap.values()).sort((a, b) => b.subjectCount - a.subjectCount || a.display_name.localeCompare(b.display_name));
  }, [profiles, subjects, assignments, submissions, membersBySubject]);

  // เมื่อเปลี่ยนครู รีเซ็ตตัวกรองย่อยที่ไม่สัมพันธ์กับครูนั้น
  function handleSelectTeacher(teacherId: string) {
    setSelectedTeacherId(teacherId);
    setSelectedSubjectId("all");
    setSelectedAssignmentId("all");

    const teacherSubjects = teacherId === "all" ? subjects : subjects.filter((s) => s.teacher_id === teacherId);
    const firstSub = teacherSubjects[0] || null;
    setExplorerSubjectId(firstSub ? firstSub.id : null);
    if (firstSub) {
      const subAssignments = assignmentsBySubject[firstSub.id] || [];
      setExplorerAssignmentId(subAssignments[0]?.id || null);
    } else {
      setExplorerAssignmentId(null);
    }
  }

  // ตั้งค่า default ให้ Explorer เมื่อมีข้อมูลเข้ามาครั้งแรก
  useEffect(() => {
    const scopeSubjects =
      selectedTeacherId === "all" ? subjects : subjects.filter((s) => s.teacher_id === selectedTeacherId);
    if (scopeSubjects.length === 0) {
      setExplorerSubjectId(null);
      setExplorerAssignmentId(null);
      return;
    }
    const validSubject = scopeSubjects.find((s) => s.id === explorerSubjectId) || scopeSubjects[0];
    if (validSubject.id !== explorerSubjectId) {
      setExplorerSubjectId(validSubject.id);
    }
    const subAssignments = assignmentsBySubject[validSubject.id] || [];
    if (subAssignments.length === 0) {
      setExplorerAssignmentId(null);
    } else if (!subAssignments.some((a) => a.id === explorerAssignmentId)) {
      setExplorerAssignmentId(subAssignments[0].id);
    }
  }, [selectedTeacherId, subjects, assignmentsBySubject, explorerSubjectId, explorerAssignmentId]);

  // Filtered datasets ตาม Teacher Category + Dropdown + Search
  const teacherSubjects = useMemo(() => {
    if (selectedTeacherId === "all") return subjects;
    return subjects.filter((s) => s.teacher_id === selectedTeacherId);
  }, [subjects, selectedTeacherId]);

  const teacherAssignments = useMemo(() => {
    return assignments.filter((a) => {
      if (selectedTeacherId !== "all" && getAssignmentTeacherId(a) !== selectedTeacherId) return false;
      if (selectedSubjectId !== "all" && a.subject_id !== selectedSubjectId) return false;
      return true;
    });
  }, [assignments, selectedTeacherId, selectedSubjectId, subjectTeacherMap]);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teacherSubjects.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q) ||
        (s.profiles?.display_name || "").toLowerCase().includes(q)
      );
    });
  }, [teacherSubjects, search]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teacherAssignments.filter((a) => {
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        (a.description || "").toLowerCase().includes(q) ||
        (a.subjects?.name || "").toLowerCase().includes(q) ||
        getAssignmentTeacherName(a).toLowerCase().includes(q)
      );
    });
  }, [teacherAssignments, search]);

  const filteredSubmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((sub) => {
      if (selectedTeacherId !== "all" && getSubmissionTeacherId(sub) !== selectedTeacherId) return false;
      if (selectedSubjectId !== "all" && sub.assignments?.subject_id !== selectedSubjectId) return false;
      if (selectedAssignmentId !== "all" && sub.assignment_id !== selectedAssignmentId) return false;
      if (submissionStatusFilter !== "all" && sub.status !== submissionStatusFilter) return false;
      if (!q) return true;
      return (
        (sub.profiles?.display_name || "").toLowerCase().includes(q) ||
        (sub.assignments?.title || "").toLowerCase().includes(q) ||
        (sub.assignments?.subjects?.name || "").toLowerCase().includes(q) ||
        getSubmissionTeacherName(sub).toLowerCase().includes(q) ||
        (sub.body || "").toLowerCase().includes(q)
      );
    });
  }, [
    submissions,
    selectedTeacherId,
    selectedSubjectId,
    selectedAssignmentId,
    submissionStatusFilter,
    search,
    subjectTeacherMap,
  ]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (profileRoleFilter !== "all" && p.role !== profileRoleFilter) return false;
      if (!q) return true;
      return (
        (p.display_name || "").toLowerCase().includes(q) ||
        (p.id || "").toLowerCase().includes(q)
      );
    });
  }, [profiles, profileRoleFilter, search]);

  // Scoped summary counts ตามครูที่เลือก
  const scopedStats = useMemo(() => {
    const scopedSubs =
      selectedTeacherId === "all"
        ? submissions
        : submissions.filter((s) => getSubmissionTeacherId(s) === selectedTeacherId);
    const scopedAsg =
      selectedTeacherId === "all"
        ? assignments
        : assignments.filter((a) => getAssignmentTeacherId(a) === selectedTeacherId);
    const totalStudentsInScope = teacherSubjects.reduce(
      (sum, subj) => sum + (membersBySubject[subj.id] || []).length,
      0
    );
    return {
      subjects: teacherSubjects.length,
      assignments: scopedAsg.length,
      submissions: scopedSubs.length,
      graded: scopedSubs.filter((s) => s.status === "graded").length,
      pending: scopedSubs.filter((s) => s.status === "submitted").length,
      returned: scopedSubs.filter((s) => s.status === "returned").length,
      enrollments: totalStudentsInScope,
    };
  }, [selectedTeacherId, teacherSubjects, assignments, submissions, membersBySubject]);

  const activeTeacher = teacherCategories.find((t) => t.id === selectedTeacherId) || null;
  const explorerSubject = teacherSubjects.find((s) => s.id === explorerSubjectId) || null;
  const explorerAssignments = explorerSubject ? assignmentsBySubject[explorerSubject.id] || [] : [];
  const explorerAssignment = explorerAssignments.find((a) => a.id === explorerAssignmentId) || null;
  const explorerSubmissions = explorerAssignment ? submissionsByAssignment[explorerAssignment.id] || [] : [];
  const explorerMembers = explorerSubject ? membersBySubject[explorerSubject.id] || [] : [];

  // Actions
  async function executeConfirmDelete() {
    if (!confirmAction) return;
    const { type, id, label } = confirmAction;
    setUpdatingId(id);
    setStatusMsg(null);

    if (type === "user") {
      const { error: rpcErr } = await supabase.rpc("admin_delete_user", { p_user_id: id });
      if (rpcErr) {
        setStatusMsg({ text: `ลบบัญชีไม่สำเร็จ: ${rpcErr.message}`, error: true });
        setUpdatingId(null);
        setConfirmAction(null);
        return;
      }
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      setSubjects((prev) => prev.filter((s) => s.teacher_id !== id));
      setStatusMsg({ text: `ลบบัญชี "${label}" และข้อมูลที่เกี่ยวข้องออกจากระบบเรียบร้อยแล้ว` });
    } else if (type === "subject") {
      const { error: rpcErr } = await supabase.rpc("delete_subject", { p_subject_id: id });
      if (rpcErr) {
        const { error: delErr } = await supabase.from("subjects").delete().eq("id", id);
        if (delErr) {
          setStatusMsg({ text: `ลบวิชาไม่สำเร็จ: ${delErr.message}`, error: true });
          setUpdatingId(null);
          setConfirmAction(null);
          return;
        }
      }
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      setAssignments((prev) => prev.filter((a) => a.subject_id !== id));
      setStatusMsg({ text: `ลบรายวิชา "${label}" เรียบร้อยแล้ว` });
    } else if (type === "assignment") {
      const { error } = await supabase.from("assignments").delete().eq("id", id);
      if (error) {
        setStatusMsg({ text: `ลบงานไม่สำเร็จ: ${error.message}`, error: true });
        setUpdatingId(null);
        setConfirmAction(null);
        return;
      }
      setAssignments((prev) => prev.filter((a) => a.id !== id));
      setSubmissions((prev) => prev.filter((s) => s.assignment_id !== id));
      setStatusMsg({ text: `ลบงาน "${label}" เรียบร้อยแล้ว` });
    } else if (type === "submission") {
      const { error } = await supabase.from("submissions").delete().eq("id", id);
      if (error) {
        setStatusMsg({ text: `ลบการส่งงานไม่สำเร็จ: ${error.message}`, error: true });
        setUpdatingId(null);
        setConfirmAction(null);
        return;
      }
      setSubmissions((prev) => prev.filter((s) => s.id !== id));
      setStatusMsg({ text: `ลบรายการส่งงานของ "${label}" เรียบร้อยแล้ว` });
    }

    setUpdatingId(null);
    setConfirmAction(null);
    router.refresh();
  }

  async function updateRole(profileId: string, newRole: "teacher" | "student") {
    setUpdatingId(profileId);
    setStatusMsg(null);

    const { error } = await supabase.from("profiles").update({ role: newRole }).eq("id", profileId);
    if (error) {
      setStatusMsg({ text: `เปลี่ยนบทบาทไม่สำเร็จ: ${error.message}`, error: true });
      setUpdatingId(null);
      return;
    }

    setProfiles((prev) => prev.map((p) => (p.id === profileId ? { ...p, role: newRole } : p)));
    setStatusMsg({ text: `เปลี่ยนบทบาทผู้ใช้เป็น "${newRole === "teacher" ? "ครูผู้สอน" : "นักเรียน"}" เรียบร้อยแล้ว` });
    setUpdatingId(null);
    router.refresh();
  }

  async function handleSaveDisplayName(e: React.FormEvent) {
    e.preventDefault();
    if (!editNameModal || !editingNameValue.trim()) return;

    setUpdatingId(editNameModal.id);
    setStatusMsg(null);

    const trimmed = editingNameValue.trim();
    const { error } = await supabase.from("profiles").update({ display_name: trimmed }).eq("id", editNameModal.id);

    if (error) {
      setStatusMsg({ text: `แก้ไขชื่อไม่สำเร็จ: ${error.message}`, error: true });
      setUpdatingId(null);
      return;
    }

    setProfiles((prev) => prev.map((p) => (p.id === editNameModal.id ? { ...p, display_name: trimmed } : p)));
    setStatusMsg({ text: `อัปเดตชื่อผู้ใช้เป็น "${trimmed}" เรียบร้อยแล้ว` });
    setEditNameModal(null);
    setUpdatingId(null);
    router.refresh();
  }

  // Quick Jump Helpers
  function jumpToSubjectAssignments(subject: SubjectRow) {
    setSelectedTeacherId(subject.teacher_id);
    setSelectedSubjectId(subject.id);
    setSelectedAssignmentId("all");
    setSearch("");
    setActiveTab("assignments");
  }

  function jumpToAssignmentSubmissions(assignment: AssignmentRow) {
    const tid = getAssignmentTeacherId(assignment);
    setSelectedTeacherId(tid || "all");
    setSelectedSubjectId(assignment.subject_id);
    setSelectedAssignmentId(assignment.id);
    setSearch("");
    setActiveTab("submissions");
  }

  function renderStatusBadge(status: SubmissionRow["status"]) {
    if (status === "graded") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" />
          <span>ตรวจแล้ว</span>
        </span>
      );
    }
    if (status === "returned") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <RotateCcw className="w-3 h-3" />
          <span>ส่งคืนให้แก้</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
        <Clock className="w-3 h-3" />
        <span>รอตรวจ</span>
      </span>
    );
  }

  const totalTeachersCount = teacherCategories.length;
  const totalStudentsCount = profiles.filter((p) => p.role === "student").length;

  return (
    <div className="space-y-6 font-sans">
      {/* Top KPI Summary Cards (อัปเดตตามหมวดครูที่เลือก) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-slate-400">ครูผู้สอนในระบบ</p>
            <p className="text-2xl font-extrabold text-white mt-0.5">{totalTeachersCount}</p>
            <p className="text-[10px] text-purple-400 mt-0.5">นักเรียน {totalStudentsCount} คน</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-slate-400">รายวิชา{activeTeacher ? "ของครูนี้" : "ทั้งหมด"}</p>
            <p className="text-2xl font-extrabold text-white mt-0.5">{scopedStats.subjects}</p>
            <p className="text-[10px] text-indigo-400 mt-0.5">ลงทะเบียนเรียน {scopedStats.enrollments} ที่นั่ง</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-slate-400">งานที่สั่ง</p>
            <p className="text-2xl font-extrabold text-white mt-0.5">{scopedStats.assignments}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">ชิ้นงานทั้งหมด</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <ClipboardList className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-slate-400">รายการส่งงาน</p>
            <p className="text-2xl font-extrabold text-white mt-0.5">{scopedStats.submissions}</p>
            <p className="text-[10px] text-emerald-400 mt-0.5">ตรวจแล้ว {scopedStats.graded} · รอ {scopedStats.pending}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Inbox className="w-5 h-5" />
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-slate-400">รอตรวจ / ส่งแก้</p>
            <p className="text-2xl font-extrabold text-amber-400 mt-0.5">{scopedStats.pending + scopedStats.returned}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">ส่งคืน {scopedStats.returned} รายการ</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar + Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-1.5">
            <div className="text-[11px] font-mono font-semibold uppercase text-slate-400 px-2.5 py-1">
              โหมดการดูข้อมูล
            </div>

            <button
              type="button"
              onClick={() => { setActiveTab("explorer"); setSearch(""); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === "explorer"
                  ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/20"
                  : "text-slate-300 hover:bg-slate-800/80"
                }`}
            >
              <span className="flex items-center gap-2">
                <FolderTree className="w-4 h-4" />
                <span>เจาะลึกตามครู (Explorer)</span>
              </span>
              <Sparkles className="w-3.5 h-3.5 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab("subjects"); setSearch(""); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === "subjects"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "text-slate-300 hover:bg-slate-800/80"
                }`}
            >
              <span className="flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>รายวิชาทั้งหมด</span>
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-950/50">
                {teacherSubjects.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab("assignments"); setSearch(""); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === "assignments"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "text-slate-300 hover:bg-slate-800/80"
                }`}
            >
              <span className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4" />
                <span>งานที่สั่ง (Assignments)</span>
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-950/50">
                {scopedStats.assignments}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab("submissions"); setSearch(""); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === "submissions"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "text-slate-300 hover:bg-slate-800/80"
                }`}
            >
              <span className="flex items-center gap-2">
                <Inbox className="w-4 h-4" />
                <span>การส่งงาน (Submissions)</span>
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-950/50">
                {scopedStats.submissions}
              </span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab("profiles"); setSearch(""); }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === "profiles"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "text-slate-300 hover:bg-slate-800/80"
                }`}
            >
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span>ผู้ใช้งานและสิทธิ์</span>
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-950/50">
                {profiles.length}
              </span>
            </button>
          </div>

          {/* Live System Info */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="text-[11px] font-mono font-semibold uppercase text-slate-400">
              สรุปภาพรวมทั้งระบบ
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">ผู้ใช้ทั้งหมด</span>
              <span className="font-mono font-bold text-white">{profiles.length} บัญชี</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">ครูผู้สอน</span>
              <span className="font-mono text-purple-300">{totalTeachersCount} คน</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">นักเรียน</span>
              <span className="font-mono text-blue-300">{totalStudentsCount} คน</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-400">ไฟล์งานแนบทั้งหมด</span>
              <span className="font-mono text-indigo-300">{files.length} ไฟล์</span>
            </div>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">Supabase RLS</span>
              <span className="text-emerald-400">ACTIVE</span>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-5">
          {/* Teacher Category Selector Bar (หมวดเลือกครู — ใช้ร่วมกันทั้ง Explorer, Subjects, Assignments, Submissions) */}
          {activeTab !== "profiles" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-purple-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    หมวดเลือกครูผู้สอน (กรองรายวิชา · งาน · การส่งงานของครูที่เลือก)
                  </h2>
                </div>
                {activeTeacher && (
                  <button
                    type="button"
                    onClick={() => handleSelectTeacher("all")}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium"
                  >
                    แสดงครูทั้งหมด
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectTeacher("all")}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all flex items-center gap-2 ${selectedTeacherId === "all"
                      ? "bg-indigo-600/20 border-indigo-500 text-white shadow-sm"
                      : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                    }`}
                >
                  <span>ครูทุกคน (ทั้งหมด)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-300">
                    {subjects.length} วิชา
                  </span>
                </button>

                {teacherCategories.map((t) => {
                  const isSelected = selectedTeacherId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectTeacher(t.id)}
                      className={`px-3 py-2 rounded-xl border text-left transition-all flex items-center gap-2.5 ${isSelected
                          ? "bg-purple-600/20 border-purple-500 text-white ring-1 ring-purple-500/40 shadow-sm"
                          : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900"
                        }`}
                    >
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center font-bold text-[10px] text-white shrink-0">
                        {t.display_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-semibold leading-tight flex items-center gap-1.5">
                          <span>{t.display_name}</span>
                          {t.id === currentUserId && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                              ADMIN
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {t.subjectCount} วิชา · {t.assignmentCount} งาน · {t.submissionCount} ส่ง
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Status Notification Banner */}
          {statusMsg && (
            <div
              className={`p-3.5 rounded-xl text-xs border flex items-center justify-between gap-3 ${statusMsg.error
                  ? "bg-rose-950/50 border-rose-800 text-rose-300"
                  : "bg-emerald-950/50 border-emerald-800 text-emerald-300"
                }`}
            >
              <div className="flex items-center gap-2">
                {statusMsg.error ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{statusMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="text-xs opacity-70 hover:opacity-100"
              >
                ปิด
              </button>
            </div>
          )}

          {/* ==================== TAB 1: EXPLORER (3-LEVEL DRILL-DOWN) ==================== */}
          {activeTab === "explorer" && (
            <div className="space-y-5">
              {/* Level 1 & 2: Subjects -> Assignments */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Column 1: รายวิชาของครู */}
                <div className="xl:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-indigo-400" />
                        <span>1. รายวิชา ({teacherSubjects.length})</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {activeTeacher ? `สอนโดย ${activeTeacher.display_name}` : "คลิกเลือกรายวิชาเพื่อดูงานและนักเรียน"}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 space-y-2 max-h-[420px] overflow-y-auto">
                    {teacherSubjects.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-500">
                        {activeTeacher ? `${activeTeacher.display_name} ยังไม่มีรายวิชา` : "ยังไม่มีรายวิชาในระบบ"}
                      </div>
                    ) : (
                      teacherSubjects.map((s) => {
                        const isActive = s.id === explorerSubject?.id;
                        const sMembers = membersBySubject[s.id] || [];
                        const sAssignments = assignmentsBySubject[s.id] || [];
                        return (
                          <div
                            key={s.id}
                            onClick={() => {
                              setExplorerSubjectId(s.id);
                              setExplorerAssignmentId(sAssignments[0]?.id || null);
                            }}
                            className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-2 ${isActive
                                ? "bg-indigo-600/15 border-indigo-500/70 ring-1 ring-indigo-500/30"
                                : "bg-slate-950/60 border-slate-800 hover:border-slate-700"
                              }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                                    {s.code}
                                  </span>
                                  <h4 className="text-sm font-bold text-white truncate">{s.name}</h4>
                                </div>
                                <p className="text-[11px] text-slate-400 mt-1">
                                  ครู: <span className="text-purple-300">{s.profiles?.display_name || "ไม่ระบุ"}</span>
                                </p>
                              </div>
                              <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${isActive ? "text-indigo-400 translate-x-0.5" : "text-slate-600"}`} />
                            </div>

                            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-2 border-t border-slate-800/70">
                              <span>👥 นักเรียน {sMembers.length} คน</span>
                              <span>📝 งาน {sAssignments.length} ชิ้น</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Column 2: งานที่สั่งในวิชา + รายชื่อนักเรียน */}
                <div className="xl:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950/50">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <ClipboardList className="w-4 h-4 text-blue-400" />
                        <span className="truncate">
                          2. งานที่สั่ง{explorerSubject ? `ใน "${explorerSubject.name}"` : ""} ({explorerAssignments.length})
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        คลิกที่งานเพื่อดูการส่งงานของนักเรียนทั้งหมดด้านล่าง
                      </p>
                    </div>

                    {explorerSubject && (
                      <Link
                        href={`/subjects/${explorerSubject.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 transition-colors shrink-0"
                      >
                        <span>เปิดหน้าวิชา</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>

                  <div className="p-3 space-y-3 max-h-[420px] overflow-y-auto">
                    {!explorerSubject ? (
                      <div className="py-12 text-center text-xs text-slate-500">
                        เลือกรายวิชาจากฝั่งซ้ายเพื่อดูรายละเอียด
                      </div>
                    ) : (
                      <>
                        {/* แสดงนักเรียนที่ลงทะเบียนในวิชานี้แบบย่อ */}
                        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                          <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                              <span>นักเรียนในวิชานี้ ({explorerMembers.length} คน)</span>
                            </span>
                          </div>
                          {explorerMembers.length === 0 ? (
                            <p className="text-[11px] text-slate-500">ยังไม่มีนักเรียนลงทะเบียน</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {explorerMembers.map((m) => (
                                <span
                                  key={m.student_id}
                                  className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
                                >
                                  {m.profiles?.display_name || "นักเรียน"}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {explorerAssignments.length === 0 ? (
                          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                            วิชานี้ยังไม่มีงานที่สั่ง
                          </div>
                        ) : (
                          explorerAssignments.map((a) => {
                            const isActive = a.id === explorerAssignment?.id;
                            const aSubs = submissionsByAssignment[a.id] || [];
                            const aGraded = aSubs.filter((s) => s.status === "graded").length;
                            return (
                              <div
                                key={a.id}
                                onClick={() => setExplorerAssignmentId(a.id)}
                                className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-2 ${isActive
                                    ? "bg-blue-600/15 border-blue-500/70 ring-1 ring-blue-500/30"
                                    : "bg-slate-950/60 border-slate-800 hover:border-slate-700"
                                  }`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="text-sm font-bold text-white">{a.title}</h4>
                                      {a.is_group && (
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                          งานกลุ่ม
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-400 mt-1">
                                      <span className="text-amber-400">เต็ม {a.points} คะแนน</span>
                                      <span>กำหนดส่ง: {formatDate(a.due_at, true)}</span>
                                    </div>
                                  </div>

                                  <div className="text-right shrink-0">
                                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200">
                                      ส่ง {aSubs.length}/{explorerMembers.length}
                                    </span>
                                    <div className="text-[10px] font-mono text-emerald-400 mt-1">
                                      ตรวจแล้ว {aGraded}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Level 3: รายการส่งงานของงานที่เลือก */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
                <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/50">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Inbox className="w-4 h-4 text-emerald-400" />
                      <span>
                        3. รายการส่งงาน{explorerAssignment ? ` — "${explorerAssignment.title}"` : ""} ({explorerSubmissions.length})
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      แสดงข้อความ คะแนน ไฟล์แนบ และสถานะการตรวจของนักเรียนทุกคนในงานนี้
                    </p>
                  </div>

                  {explorerAssignment && (
                    <Link
                      href={`/assignments/${explorerAssignment.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                    >
                      <span>เปิดหน้างานจริง / ตรวจงาน</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>

                {!explorerAssignment ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    เลือกงานด้านบนเพื่อดูรายการส่งงานของนักเรียน
                  </div>
                ) : explorerSubmissions.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    ยังไม่มีนักเรียนส่งงานในรายการนี้
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-950/80 text-slate-400 font-mono text-[11px] border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-3">นักเรียน</th>
                          <th className="px-4 py-3">สถานะ</th>
                          <th className="px-4 py-3">คะแนน</th>
                          <th className="px-4 py-3">ไฟล์แนบ</th>
                          <th className="px-4 py-3">ส่งเมื่อ</th>
                          <th className="px-4 py-3 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {explorerSubmissions.map((sub) => {
                          const subFiles = filesBySubmission[sub.id] || [];
                          const isLate =
                            explorerAssignment.due_at &&
                            new Date(sub.submitted_at) > new Date(explorerAssignment.due_at);
                          return (
                            <tr key={sub.id} className="hover:bg-slate-800/40 transition-colors">
                              <td className="px-4 py-3 font-semibold text-white">
                                {sub.profiles?.display_name || "นักเรียน"}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  {renderStatusBadge(sub.status)}
                                  {isLate && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                      ส่งช้า
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-emerald-400">
                                {sub.grade !== null ? formatScore(sub.grade, explorerAssignment.points) : "—"}
                              </td>
                              <td className="px-4 py-3 font-mono text-slate-300">
                                {subFiles.length > 0 ? `${subFiles.length} ไฟล์` : "-"}
                              </td>
                              <td className="px-4 py-3 font-mono text-slate-400">
                                {formatDate(sub.submitted_at, true)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setInspectSubmission(sub)}
                                    className="h-7 text-[11px] bg-slate-800 border-slate-700 text-indigo-300 hover:bg-slate-700 hover:text-white gap-1 rounded-lg"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>ดูผลงาน</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={updatingId === sub.id}
                                    onClick={() =>
                                      setConfirmAction({
                                        type: "submission",
                                        id: sub.id,
                                        label: sub.profiles?.display_name || "นักเรียน",
                                      })
                                    }
                                    className="h-7 text-[11px] border-rose-800/60 bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 hover:text-white rounded-lg"
                                  >
                                    ลบ
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== SEARCH & TABLE FILTERS (FOR TABLE TABS) ==================== */}
          {activeTab !== "explorer" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      activeTab === "subjects"
                        ? "ค้นหารหัสวิชา ชื่อวิชา หรือชื่อครู..."
                        : activeTab === "assignments"
                          ? "ค้นหาชื่องาน รายวิชา หรือชื่อครู..."
                          : activeTab === "submissions"
                            ? "ค้นหาชื่อนักเรียน ชื่องาน รายวิชา หรือข้อความ..."
                            : "ค้นหาชื่อผู้ใช้ หรือ User ID..."
                    }
                    className="pl-9 h-9 bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-500 rounded-xl text-xs"
                  />
                </div>

                {/* Filter Dropdowns ตาม Tab */}
                <div className="flex flex-wrap items-center gap-2">
                  {(activeTab === "assignments" || activeTab === "submissions") && (
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => {
                        setSelectedSubjectId(e.target.value);
                        setSelectedAssignmentId("all");
                      }}
                      className="h-9 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="all">รายวิชาทั้งหมด ({teacherSubjects.length})</option>
                      {teacherSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          [{s.code}] {s.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {activeTab === "submissions" && (
                    <>
                      <select
                        value={selectedAssignmentId}
                        onChange={(e) => setSelectedAssignmentId(e.target.value)}
                        className="h-9 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500 max-w-[220px]"
                      >
                        <option value="all">งานทั้งหมด ({teacherAssignments.length})</option>
                        {teacherAssignments.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.title}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px]">
                        {(
                          [
                            { id: "all", label: "ทั้งหมด" },
                            { id: "submitted", label: "รอตรวจ" },
                            { id: "graded", label: "ตรวจแล้ว" },
                            { id: "returned", label: "ส่งคืน" },
                          ] as const
                        ).map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setSubmissionStatusFilter(st.id)}
                            className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${submissionStatusFilter === st.id
                                ? "bg-indigo-600 text-white"
                                : "text-slate-400 hover:text-slate-200"
                              }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {activeTab === "profiles" && (
                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px]">
                      {(
                        [
                          { id: "all", label: "ทั้งหมด" },
                          { id: "teacher", label: "ครู" },
                          { id: "student", label: "นักเรียน" },
                        ] as const
                      ).map((rf) => (
                        <button
                          key={rf.id}
                          type="button"
                          onClick={() => setProfileRoleFilter(rf.id)}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${profileRoleFilter === rf.id
                              ? "bg-indigo-600 text-white"
                              : "text-slate-400 hover:text-slate-200"
                            }`}
                        >
                          {rf.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: SUBJECTS TABLE ==================== */}
          {activeTab === "subjects" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950/80 text-slate-300 border-b border-slate-800 font-mono text-[11px]">
                    <tr>
                      <th className="px-4 py-3.5">รหัสวิชา</th>
                      <th className="px-4 py-3.5">ชื่อรายวิชา</th>
                      <th className="px-4 py-3.5">ครูผู้สอน</th>
                      <th className="px-4 py-3.5 text-center">นักเรียน</th>
                      <th className="px-4 py-3.5 text-center">งาน</th>
                      <th className="px-4 py-3.5">วันที่สร้าง</th>
                      <th className="px-4 py-3.5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredSubjects.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                          ไม่พบรายวิชาที่ตรงกับเงื่อนไข
                        </td>
                      </tr>
                    ) : (
                      filteredSubjects.map((s) => {
                        const memberCount = (membersBySubject[s.id] || []).length;
                        const assignmentCount = (assignmentsBySubject[s.id] || []).length;
                        return (
                          <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="px-4 py-3 font-mono font-bold text-indigo-400">{s.code}</td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{s.name}</div>
                              <div className="text-[11px] text-slate-400 truncate max-w-xs">
                                {s.description || "ไม่มีคำอธิบาย"}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-purple-300 font-medium">
                              {s.profiles?.display_name || "ไม่ระบุ"}
                            </td>
                            <td className="px-4 py-3 text-center font-mono text-slate-300">
                              {memberCount} คน
                            </td>
                            <td className="px-4 py-3 text-center font-mono text-slate-300">
                              {assignmentCount} งาน
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-400">
                              {formatDate(s.created_at, true)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => jumpToSubjectAssignments(s)}
                                  className="h-7 text-[11px] bg-slate-800 border-slate-700 text-indigo-300 hover:bg-slate-700 hover:text-white rounded-lg"
                                >
                                  ดูงาน ({assignmentCount})
                                </Button>
                                <Link
                                  href={`/subjects/${s.id}`}
                                  className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700"
                                  title="เปิดหน้าห้องเรียน"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={updatingId === s.id}
                                  onClick={() => setConfirmAction({ type: "subject", id: s.id, label: s.name })}
                                  className="h-7 text-[11px] border-rose-800/60 bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 hover:text-white rounded-lg"
                                >
                                  ลบวิชา
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: ASSIGNMENTS TABLE ==================== */}
          {activeTab === "assignments" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950/80 text-slate-300 border-b border-slate-800 font-mono text-[11px]">
                    <tr>
                      <th className="px-4 py-3.5">ชื่องาน</th>
                      <th className="px-4 py-3.5">รายวิชา / ครูผู้สอน</th>
                      <th className="px-4 py-3.5 text-center">คะแนน</th>
                      <th className="px-4 py-3.5">กำหนดส่ง</th>
                      <th className="px-4 py-3.5 text-center">การส่งงาน</th>
                      <th className="px-4 py-3.5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredAssignments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                          ไม่พบงานที่ตรงกับเงื่อนไข
                        </td>
                      </tr>
                    ) : (
                      filteredAssignments.map((a) => {
                        const aSubs = submissionsByAssignment[a.id] || [];
                        const aGraded = aSubs.filter((s) => s.status === "graded").length;
                        const subjectMemberCount = (membersBySubject[a.subject_id] || []).length;
                        return (
                          <tr key={a.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-white">{a.title}</span>
                                {a.is_group && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                    กลุ่ม
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">
                                {a.description || "ไม่มีคำอธิบาย"}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-indigo-300 font-medium">{a.subjects?.name || "-"}</div>
                              <div className="text-[11px] text-purple-300/90">
                                ครู: {getAssignmentTeacherName(a)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center font-mono font-bold text-amber-400">
                              {a.points}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-400">
                              {formatDate(a.due_at, true)}
                            </td>
                            <td className="px-4 py-3 text-center font-mono">
                              <div className="text-slate-200">
                                ส่ง {aSubs.length}/{subjectMemberCount}
                              </div>
                              <div className="text-[10px] text-emerald-400">ตรวจแล้ว {aGraded}</div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => jumpToAssignmentSubmissions(a)}
                                  className="h-7 text-[11px] bg-slate-800 border-slate-700 text-emerald-300 hover:bg-slate-700 hover:text-white rounded-lg"
                                >
                                  ดูผู้ส่ง ({aSubs.length})
                                </Button>
                                <Link
                                  href={`/assignments/${a.id}`}
                                  className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700"
                                  title="เปิดหน้างาน"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={updatingId === a.id}
                                  onClick={() => setConfirmAction({ type: "assignment", id: a.id, label: a.title })}
                                  className="h-7 text-[11px] border-rose-800/60 bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 hover:text-white rounded-lg"
                                >
                                  ลบงาน
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: SUBMISSIONS TABLE ==================== */}
          {activeTab === "submissions" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950/80 text-slate-300 border-b border-slate-800 font-mono text-[11px]">
                    <tr>
                      <th className="px-4 py-3.5">นักเรียน</th>
                      <th className="px-4 py-3.5">งาน / รายวิชา</th>
                      <th className="px-4 py-3.5">ครูผู้สอน</th>
                      <th className="px-4 py-3.5">สถานะ</th>
                      <th className="px-4 py-3.5 text-center">คะแนน</th>
                      <th className="px-4 py-3.5">ส่งเมื่อ</th>
                      <th className="px-4 py-3.5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredSubmissions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                          ไม่พบรายการส่งงานที่ตรงกับเงื่อนไข
                        </td>
                      </tr>
                    ) : (
                      filteredSubmissions.map((sub) => {
                        const subFiles = filesBySubmission[sub.id] || [];
                        const maxPoints = sub.assignments?.points ?? 10;
                        const dueAt = sub.assignments?.due_at;
                        const isLate = dueAt && new Date(sub.submitted_at) > new Date(dueAt);
                        return (
                          <tr key={sub.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">
                                {sub.profiles?.display_name || "นักเรียน"}
                              </div>
                              {subFiles.length > 0 && (
                                <div className="text-[10px] font-mono text-indigo-300 flex items-center gap-1 mt-0.5">
                                  <Paperclip className="w-3 h-3" />
                                  <span>{subFiles.length} ไฟล์</span>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-200">{sub.assignments?.title || "-"}</div>
                              <div className="text-[11px] text-indigo-400">
                                {sub.assignments?.subjects?.name || "-"}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-purple-300">
                              {getSubmissionTeacherName(sub)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1">
                                {renderStatusBadge(sub.status)}
                                {isLate && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                    ช้า
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center font-mono font-bold text-emerald-400">
                              {sub.grade !== null ? formatScore(sub.grade, maxPoints) : "—"}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-400">
                              {formatDate(sub.submitted_at, true)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setInspectSubmission(sub)}
                                  className="h-7 text-[11px] bg-slate-800 border-slate-700 text-indigo-300 hover:bg-slate-700 hover:text-white gap-1 rounded-lg"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>ดูผลงาน</span>
                                </Button>
                                <Link
                                  href={`/assignments/${sub.assignment_id}`}
                                  className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700"
                                  title="เปิดหน้างาน"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={updatingId === sub.id}
                                  onClick={() =>
                                    setConfirmAction({
                                      type: "submission",
                                      id: sub.id,
                                      label: sub.profiles?.display_name || "นักเรียน",
                                    })
                                  }
                                  className="h-7 text-[11px] border-rose-800/60 bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 hover:text-white rounded-lg"
                                >
                                  ลบ
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: PROFILES TABLE ==================== */}
          {activeTab === "profiles" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950/80 text-slate-300 border-b border-slate-800 font-mono text-[11px]">
                    <tr>
                      <th className="px-4 py-3.5">id (uuid)</th>
                      <th className="px-4 py-3.5">ชื่อผู้ใช้</th>
                      <th className="px-4 py-3.5">บทบาท</th>
                      <th className="px-4 py-3.5">วันที่สร้าง</th>
                      <th className="px-4 py-3.5 text-right">จัดการสิทธิ์</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredProfiles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                          ไม่พบผู้ใช้ที่ตรงกับเงื่อนไข
                        </td>
                      </tr>
                    ) : (
                      filteredProfiles.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="px-4 py-3 font-mono text-slate-400 select-all max-w-[130px] truncate">
                            {p.id}
                            {p.id === currentUserId && (
                              <span className="ml-1 text-[10px] text-amber-400 font-bold">(YOU)</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-white font-medium">
                            <button
                              type="button"
                              onClick={() => {
                                setEditNameModal({ id: p.id, name: p.display_name });
                                setEditingNameValue(p.display_name);
                              }}
                              className="hover:text-indigo-300 inline-flex items-center gap-1.5 text-left"
                              title="คลิกเพื่อแก้ไขชื่อ"
                            >
                              <span>{p.display_name}</span>
                              <Edit3 className="w-3 h-3 text-slate-500" />
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            {p.role === "teacher" ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                ครูผู้สอน (teacher)
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                                นักเรียน (student)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-400">
                            {formatDate(p.created_at, true)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {p.role === "teacher" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] bg-slate-800 border-slate-700 text-blue-400 hover:bg-slate-700 rounded-lg"
                                  disabled={updatingId === p.id}
                                  onClick={() => updateRole(p.id, "student")}
                                >
                                  เปลี่ยนเป็นนักเรียน
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] bg-slate-800 border-slate-700 text-purple-400 hover:bg-slate-700 rounded-lg"
                                  disabled={updatingId === p.id}
                                  onClick={() => updateRole(p.id, "teacher")}
                                >
                                  ตั้งเป็นครู
                                </Button>
                              )}

                              {p.id !== currentUserId && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] border-rose-800/60 bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 hover:text-white rounded-lg"
                                  disabled={updatingId === p.id}
                                  onClick={() =>
                                    setConfirmAction({ type: "user", id: p.id, label: p.display_name })
                                  }
                                >
                                  ลบบัญชี
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== MODAL 1: INSPECT SUBMISSION DETAIL ==================== */}
      <Dialog open={!!inspectSubmission} onOpenChange={(o) => !o && setInspectSubmission(null)}>
        <DialogContent className="sm:max-w-xl bg-slate-900 border-slate-800 text-slate-100 max-h-[90vh] overflow-y-auto">
          {inspectSubmission && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 text-indigo-400 text-xs font-mono uppercase">
                  <Inbox className="w-4 h-4" />
                  <span>รายละเอียดการส่งงาน (Admin Inspector)</span>
                </div>
                <DialogTitle className="text-lg font-bold text-white">
                  {inspectSubmission.profiles?.display_name || "นักเรียน"} — {inspectSubmission.assignments?.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-400">
                  รายวิชา: {inspectSubmission.assignments?.subjects?.name || "-"} · ครูผู้สอน:{" "}
                  {getSubmissionTeacherName(inspectSubmission)} · ส่งเมื่อ:{" "}
                  {formatDate(inspectSubmission.submitted_at)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">สถานะ:</span>
                    {renderStatusBadge(inspectSubmission.status)}
                  </div>
                  <div className="text-sm font-mono font-bold text-emerald-400">
                    คะแนน:{" "}
                    {inspectSubmission.grade !== null
                      ? formatScore(inspectSubmission.grade, inspectSubmission.assignments?.points ?? 10)
                      : "ยังไม่ให้คะแนน"}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400">ข้อความ / คำตอบที่ส่ง:</div>
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {inspectSubmission.body || "ไม่มีข้อความ"}
                  </div>
                </div>

                {inspectSubmission.feedback && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-emerald-300">ข้อเสนอแนะจากครูผู้สอน:</div>
                    <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-800/50 text-xs text-emerald-200 whitespace-pre-wrap">
                      {inspectSubmission.feedback}
                    </div>
                  </div>
                )}

                {/* ไฟล์แนบ */}
                {(filesBySubmission[inspectSubmission.id] || []).length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                      <span>ไฟล์แนบ ({(filesBySubmission[inspectSubmission.id] || []).length} ไฟล์):</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(filesBySubmission[inspectSubmission.id] || []).map((f) => {
                        const fileUrl = inspectSignedUrls[f.object_path] || (f.object_path.startsWith("http") || f.object_path.startsWith("data:") ? f.object_path : "");
                        const isImg =
                          fileUrl.startsWith("data:image/") ||
                          /\.(jpg|jpeg|png|gif|webp)$/i.test(f.file_name);
                        return (
                          <div
                            key={f.id}
                            className="p-2.5 rounded-xl border border-slate-800 bg-slate-950 flex items-center gap-2.5"
                          >
                            {isImg && fileUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={fileUrl}
                                alt={f.file_name}
                                className="w-10 h-10 rounded-lg object-cover border border-slate-800 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                                <FileText className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-white truncate">{f.file_name}</p>
                              {fileUrl ? (
                                <a
                                  href={fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 mt-0.5"
                                >
                                  <span>เปิดดูไฟล์</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-[10px] text-slate-500">กำลังโหลดลิงก์...</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="flex gap-2 sm:justify-between pt-2 border-t border-slate-800">
                <Link
                  href={`/assignments/${inspectSubmission.assignment_id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  <span>ไปยังหน้างานนี้</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setInspectSubmission(null)}
                  className="text-slate-400 hover:text-white text-xs"
                >
                  ปิดหน้าต่าง
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ==================== MODAL 2: CONFIRM DELETE ==================== */}
      <Dialog open={!!confirmAction} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-2">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle className="text-white text-base font-bold">
              ยืนยันการลบข้อมูลถาวร
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-xs leading-relaxed">
              คุณต้องการลบ{" "}
              <span className="text-white font-semibold">&ldquo;{confirmAction?.label}&rdquo;</span>{" "}
              ใช่หรือไม่? ข้อมูลที่เกี่ยวข้องทั้งหมดจะถูกลบออกจากระบบถาวรและไม่สามารถกู้คืนได้
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex gap-2 sm:justify-end mt-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!!updatingId}
              onClick={() => setConfirmAction(null)}
              className="text-slate-400 hover:text-white text-xs"
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!!updatingId}
              onClick={executeConfirmDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              {updatingId ? "กำลังลบ..." : "ยืนยันลบข้อมูล"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== MODAL 3: EDIT DISPLAY NAME ==================== */}
      <Dialog open={!!editNameModal} onOpenChange={(o) => !o && setEditNameModal(null)}>
        <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <form onSubmit={handleSaveDisplayName}>
            <DialogHeader>
              <DialogTitle className="text-white text-base font-bold">แก้ไขชื่อผู้ใช้</DialogTitle>
              <DialogDescription className="text-slate-400 text-xs">
                ปรับปรุงชื่อ-นามสกุลที่แสดงในระบบสำหรับบัญชีนี้
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-2">
              <Label htmlFor="admin-edit-name" className="text-xs text-slate-300">
                ชื่อ-นามสกุล *
              </Label>
              <Input
                id="admin-edit-name"
                required
                value={editingNameValue}
                onChange={(e) => setEditingNameValue(e.target.value)}
                className="bg-slate-950 border-slate-800 text-white rounded-xl text-sm"
              />
            </div>

            <DialogFooter className="flex gap-2 sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditNameModal(null)}
                className="text-slate-400 hover:text-white text-xs"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={!!updatingId || !editingNameValue.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                {updatingId ? "กำลังบันทึก..." : "บันทึกชื่อ"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

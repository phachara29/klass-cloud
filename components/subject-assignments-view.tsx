"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { CreateAssignmentModal } from "@/components/create-assignment-modal";
import {
  Search,
  Filter,
  Calendar,
  ChevronRight,
  BookOpen,
  ClipboardList,
  Users,
  Award,
  CheckCircle2,
  Clock,
  AlertCircle,
  SlidersHorizontal,
} from "lucide-react";

export interface AssignmentItemData {
  id: string;
  subject_id: string;
  title: string;
  description: string | null;
  points: number;
  due_at: string | null;
  is_group?: boolean;
  max_group_size?: number;
  assignment_type?: string;
  created_at: string;
}

interface SubjectAssignmentsViewProps {
  assignments: AssignmentItemData[];
  canManage: boolean;
  isTeacher: boolean;
  subjectId: string;
  studentSubmissionsMap?: Record<string, { status: string; grade: number | null }>;
}

export function SubjectAssignmentsView({
  assignments,
  canManage,
  isTeacher,
  subjectId,
  studentSubmissionsMap = {},
}: SubjectAssignmentsViewProps) {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | "group" | "individual">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "done">("all");
  const [sortBy, setSortBy] = useState<"due" | "created" | "points">("due");

  const now = new Date();

  // กรองตามคำค้นหา
  let filtered = assignments.filter((a) => {
    const matchSearch =
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      (a.description || "").toLowerCase().includes(search.toLowerCase());

    if (!matchSearch) return false;

    // กรองประเภทงาน (เดี่ยว / กลุ่ม)
    if (filterType === "group" && !a.is_group) return false;
    if (filterType === "individual" && a.is_group) return false;

    // กรองสถานะของนักเรียน
    if (!isTeacher) {
      const sub = studentSubmissionsMap[a.id];
      if (filterStatus === "pending" && sub?.status) return false;
      if (filterStatus === "done" && !sub?.status) return false;
    }

    return true;
  });

  // เรียงลำดับ
  filtered.sort((a, b) => {
    if (sortBy === "points") {
      return (b.points || 0) - (a.points || 0);
    }
    if (sortBy === "created") {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
    // sortBy === "due"
    if (!a.due_at && !b.due_at) return 0;
    if (!a.due_at) return 1;
    if (!b.due_at) return -1;
    return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
  });

  return (
    <div className="space-y-6">
      {/* Top Controls: Search, Filters & Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่องานหรือคำสั่ง..."
              className="w-full h-9 pl-9 pr-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 font-sans"
            />
          </div>

          {/* Type Filter */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setFilterType("all")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                filterType === "all" ? "bg-slate-800 text-white font-semibold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              ทั้งหมด
            </button>
            <button
              onClick={() => setFilterType("individual")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                filterType === "individual" ? "bg-slate-800 text-white font-semibold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              งานเดี่ยว
            </button>
            <button
              onClick={() => setFilterType("group")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                filterType === "group" ? "bg-purple-900/60 text-purple-300 font-semibold" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              งานกลุ่ม
            </button>
          </div>

          {/* Status Filter (Student only) */}
          {!isTeacher && (
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
              <button
                onClick={() => setFilterStatus("all")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  filterStatus === "all" ? "bg-slate-800 text-white font-semibold" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                ทุกสถานะ
              </button>
              <button
                onClick={() => setFilterStatus("pending")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  filterStatus === "pending" ? "bg-amber-950/60 text-amber-300 font-semibold" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                ค้างส่ง
              </button>
              <button
                onClick={() => setFilterStatus("done")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  filterStatus === "done" ? "bg-emerald-950/60 text-emerald-300 font-semibold" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                ส่งแล้ว
              </button>
            </div>
          )}

          {/* Sort selector */}
          <select
            value={sortBy}
            onChange={(e: any) => setSortBy(e.target.value)}
            className="h-9 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-indigo-500 font-mono"
          >
            <option value="due">เรียงตาม: กำหนดส่ง</option>
            <option value="created">เรียงตาม: สร้างล่าสุด</option>
            <option value="points">เรียงตาม: คะแนนสูงสุด</option>
          </select>
        </div>

        {canManage && <CreateAssignmentModal subjectId={subjectId} />}
      </div>

      {/* Assignments List */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-slate-800 rounded-3xl p-14 text-center bg-slate-900/30 backdrop-blur">
          <BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h4 className="text-base font-bold text-white mb-1">
            {assignments.length === 0 ? "ยังไม่มีงานที่มอบหมาย" : "ไม่พบงานที่ตรงกับเงื่อนไขการค้นหา"}
          </h4>
          <p className="text-slate-400 text-xs max-w-sm mx-auto mb-5 font-sans">
            {assignments.length === 0
              ? canManage
                ? "กดปุ่ม 'สั่งงานใหม่' เพื่อมอบหมายการบ้านหรือโครงงานให้นักเรียนในวิชานี้"
                : "ยังไม่มีงานที่มอบหมายในขณะนี้ กรุณารออาจารย์ผู้สอนมอบหมาย"
              : "ลองเปลี่ยนคำค้นหา หรือรีเซ็ตตัวกรองเพื่อดูงานทั้งหมด"}
          </p>
          {assignments.length > 0 && (
            <button
              onClick={() => {
                setSearch("");
                setFilterType("all");
                setFilterStatus("all");
              }}
              className="text-xs text-indigo-400 hover:text-indigo-300 underline"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((assignment) => {
            const sub = studentSubmissionsMap[assignment.id];
            const isOverdue = !sub?.status && assignment.due_at && new Date(assignment.due_at) < now;

            return (
              <Link
                key={assignment.id}
                href={`/assignments/${assignment.id}`}
                prefetch={true}
                className="group block"
              >
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-sm p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-slate-700 hover:bg-slate-800/60 transition-all duration-200 shadow-lg">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h4 className="text-lg font-bold text-white group-hover:text-indigo-300 transition-colors font-sans">
                        {assignment.title}
                      </h4>

                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 font-mono font-bold">
                        {assignment.points} คะแนน
                      </span>

                      {assignment.is_group && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 font-medium flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          <span>งานกลุ่ม ({assignment.max_group_size || 4} คน)</span>
                        </span>
                      )}

                      {!isTeacher && sub?.status && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {sub.status === "graded"
                              ? `ได้ ${sub.grade} คะแนน`
                              : sub.status === "returned"
                              ? "ส่งคืนให้แก้"
                              : "ส่งแล้ว"}
                          </span>
                        </span>
                      )}

                      {!isTeacher && isOverdue && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span>เลยกำหนดส่ง</span>
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-400 line-clamp-1 font-sans">
                      {assignment.description || "ไม่มีคำอธิบายเพิ่มเติม"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-6 pt-3 md:pt-0 border-t md:border-t-0 border-slate-800 shrink-0">
                    {assignment.due_at ? (
                      <div className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-indigo-400" />
                        <span>กำหนดส่ง: {formatDate(assignment.due_at, true)}</span>
                      </div>
                    ) : (
                      <div className="text-xs font-mono text-slate-500">ไม่กำหนดเวลาส่ง</div>
                    )}

                    <div className="flex items-center gap-1 text-sm font-medium text-indigo-400 group-hover:text-indigo-300">
                      <span>ดูรายละเอียด</span>
                      <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

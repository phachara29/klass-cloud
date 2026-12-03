"use client";

import { useState } from "react";
import { SubjectAssignmentsView, AssignmentItemData } from "@/components/subject-assignments-view";
import { SubjectAnnouncements, AnnouncementItem } from "@/components/subject-announcements";
import { SubjectGradebook } from "@/components/subject-gradebook";
import { SubjectMemberList } from "@/components/subject-member-list";
import {
  ClipboardList,
  Megaphone,
  Award,
  Users,
} from "lucide-react";

interface SubjectTabsContainerProps {
  subjectId: string;
  subjectName: string;
  isTeacher: boolean;
  canManage: boolean;
  currentUserId: string;
  assignments: AssignmentItemData[];
  announcements: AnnouncementItem[];
  members: any[];
  gradebookData: any[];
  studentSubmissionsMap: Record<string, { status: string; grade: number | null }>;
}

export function SubjectTabsContainer({
  subjectId,
  subjectName,
  isTeacher,
  canManage,
  currentUserId,
  assignments,
  announcements,
  members,
  gradebookData,
  studentSubmissionsMap,
}: SubjectTabsContainerProps) {
  const [activeTab, setActiveTab] = useState<"assignments" | "announcements" | "gradebook" | "students">("assignments");

  return (
    <div className="space-y-8">
      {/* Navigation Tabs Bar */}
      <div className="border-b border-slate-800 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setActiveTab("assignments")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
            activeTab === "assignments"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>งานที่มอบหมาย</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-950/40">
            {assignments.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("announcements")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
            activeTab === "announcements"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>กระดานประกาศ</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-950/40">
            {announcements.length}
          </span>
        </button>

        {canManage && (
          <button
            onClick={() => setActiveTab("gradebook")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
              activeTab === "gradebook"
                ? "bg-amber-600 text-white shadow-md shadow-amber-500/25"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            <Award className="w-4 h-4" />
            <span>สมุดคะแนน</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab("students")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
            activeTab === "students"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>นักเรียนในห้องเรียน</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-950/40">
            {members.length}
          </span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "assignments" && (
        <SubjectAssignmentsView
          assignments={assignments}
          canManage={canManage}
          isTeacher={isTeacher}
          subjectId={subjectId}
          studentSubmissionsMap={studentSubmissionsMap}
        />
      )}

      {activeTab === "announcements" && (
        <SubjectAnnouncements
          subjectId={subjectId}
          isTeacher={isTeacher}
          currentUserId={currentUserId}
          initialAnnouncements={announcements}
        />
      )}

      {activeTab === "gradebook" && canManage && (
        <SubjectGradebook
          subjectName={subjectName}
          assignments={assignments}
          members={members}
          gradebookData={gradebookData}
        />
      )}

      {activeTab === "students" && (
        <SubjectMemberList
          subjectId={subjectId}
          initialMembers={members}
          canManage={canManage}
        />
      )}
    </div>
  );
}

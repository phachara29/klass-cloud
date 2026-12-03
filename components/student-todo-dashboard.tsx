"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import {
  Clock,
  AlertCircle,
  CheckCircle2,
  Calendar,
  ChevronRight,
  ClipboardList,
  Sparkles,
} from "lucide-react";

export interface StudentTodoItem {
  assignment_id: string;
  subject_id: string;
  subject_name: string;
  title: string;
  due_at: string | null;
  points: number;
  status: "submitted" | "graded" | "returned" | null;
  submission_id: string | null;
}

interface StudentTodoDashboardProps {
  todoItems: StudentTodoItem[];
}

export function StudentTodoDashboard({ todoItems }: StudentTodoDashboardProps) {
  const [filter, setFilter] = useState<"all" | "pending" | "overdue" | "done">("pending");

  const now = new Date();

  // จัดหมวดหมู่
  const overdueItems = todoItems.filter(
    (item) => !item.status && item.due_at && new Date(item.due_at) < now
  );

  const pendingItems = todoItems.filter(
    (item) =>
      !item.status &&
      (!item.due_at || new Date(item.due_at) >= now)
  );

  const doneItems = todoItems.filter((item) => item.status !== null);

  const displayedItems =
    filter === "overdue"
      ? overdueItems
      : filter === "pending"
      ? [...overdueItems, ...pendingItems]
      : filter === "done"
      ? doneItems
      : todoItems;

  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900/80 backdrop-blur-sm p-6 md:p-8 space-y-6 shadow-xl">
      {/* Top Header & Summary Chips */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-indigo-400" />
            <span>ภาระงานที่ต้องทำ (To-Do List)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            ติดตามกำหนดส่งงานและการบ้านทุกวิชาของคุณในที่เดียว
          </p>
        </div>

        {/* Status Counters */}
        <div className="flex items-center gap-2">
          {overdueItems.length > 0 && (
            <button
              onClick={() => setFilter("overdue")}
              className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono flex items-center gap-1.5 transition-all ${
                filter === "overdue"
                  ? "bg-rose-500/30 text-rose-300 border border-rose-500/50 shadow-md shadow-rose-500/20"
                  : "bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20"
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
              <span>เลยกำหนด ({overdueItems.length})</span>
            </button>
          )}

          <button
            onClick={() => setFilter("pending")}
            className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono flex items-center gap-1.5 transition-all ${
              filter === "pending"
                ? "bg-amber-500/30 text-amber-300 border border-amber-500/50 shadow-md shadow-amber-500/20"
                : "bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20"
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>ค้างส่ง ({pendingItems.length + overdueItems.length})</span>
          </button>

          <button
            onClick={() => setFilter("done")}
            className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono flex items-center gap-1.5 transition-all ${
              filter === "done"
                ? "bg-emerald-500/30 text-emerald-300 border border-emerald-500/50 shadow-md shadow-emerald-500/20"
                : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>ส่งแล้ว ({doneItems.length})</span>
          </button>
        </div>
      </div>

      {/* Task List */}
      {displayedItems.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-white">
            {filter === "pending" || filter === "overdue"
              ? "ยอดเยี่ยม! ไม่มีงานค้างส่งในขณะนี้"
              : "ไม่มีรายการงานในหมวดนี้"}
          </p>
          <p className="text-xs text-slate-500">
            คุณจัดการงานทุกชิ้นเสร็จเรียบร้อยแล้ว
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedItems.map((item) => {
            const isItemOverdue = !item.status && item.due_at && new Date(item.due_at) < now;
            const isDone = item.status !== null;

            return (
              <Link
                key={item.assignment_id}
                href={`/assignments/${item.assignment_id}`}
                prefetch={true}
                className="group block"
              >
                <div
                  className={`rounded-2xl border p-5 md:p-6 flex flex-col justify-between h-full transition-all duration-200 hover:-translate-y-0.5 shadow-sm ${
                    isItemOverdue
                      ? "border-rose-800/60 bg-rose-950/20 hover:border-rose-700 hover:bg-rose-950/30"
                      : isDone
                      ? "border-emerald-800/40 bg-emerald-950/15 hover:border-emerald-700/60"
                      : "border-slate-800 bg-slate-950/70 hover:border-indigo-500/50 hover:bg-slate-900/90"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-mono font-medium px-2.5 py-0.5 rounded-lg bg-slate-800/90 border border-slate-700/80 text-slate-300 truncate max-w-[200px]">
                        {item.subject_name}
                      </span>
                      <span className="text-xs font-mono font-bold text-amber-400 shrink-0 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20">
                        {item.points} คะแนน
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors line-clamp-2 leading-snug">
                      {item.title}
                    </h4>
                  </div>

                  <div className="pt-3 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-[11px] min-w-0">
                      {isDone ? (
                        <span className="text-emerald-400 flex items-center gap-1 truncate">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {item.status === "graded"
                              ? "ตรวจแล้ว"
                              : item.status === "returned"
                              ? "ส่งคืนให้แก้"
                              : "ส่งงานแล้ว"}
                          </span>
                        </span>
                      ) : isItemOverdue ? (
                        <span className="text-rose-400 flex items-center gap-1 truncate">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">เลยกำหนด: {item.due_at ? formatDate(item.due_at) : ""}</span>
                        </span>
                      ) : item.due_at ? (
                        <span className="text-slate-400 flex items-center gap-1.5 truncate">
                          <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span className="truncate">กำหนดส่ง: {formatDate(item.due_at)}</span>
                        </span>
                      ) : (
                        <span className="text-slate-500 font-sans">ไม่กำหนดเวลา</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 text-slate-400 group-hover:text-indigo-400 font-medium shrink-0">
                      <span>เปิดงาน</span>
                      <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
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

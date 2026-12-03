"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Award, CheckCircle2, Clock, AlertCircle, FileSpreadsheet } from "lucide-react";

interface GradebookItem {
  subject_id: string;
  assignment_id: string;
  title: string;
  points: number;
  student_id: string;
  student_name: string;
  status: string | null;
  grade: number | null;
  submitted_at: string | null;
  is_late: boolean;
}

interface SubjectGradebookProps {
  subjectName: string;
  assignments: { id: string; title: string; points: number }[];
  members: { student_id: string; profiles: { display_name: string } | null }[];
  gradebookData: GradebookItem[];
}

export function SubjectGradebook({
  subjectName,
  assignments,
  members,
  gradebookData,
}: SubjectGradebookProps) {
  const [search, setSearch] = useState("");

  // คำนวณคะแนนเต็มรวมทั้งหมดของรายวิชา
  const totalMaxPoints = assignments.reduce((acc, a) => acc + (a.points || 0), 0);

  // Map ข้อมูล: student_id -> assignment_id -> { grade, status, is_late }
  const gradeMap: Record<string, Record<string, { grade: number | null; status: string | null; is_late: boolean }>> = {};
  gradebookData.forEach((item) => {
    if (!gradeMap[item.student_id]) gradeMap[item.student_id] = {};
    gradeMap[item.student_id][item.assignment_id] = {
      grade: item.grade,
      status: item.status,
      is_late: item.is_late,
    };
  });

  // กรองรายชื่อนักเรียนตามช่องค้นหา
  const filteredStudents = members.filter((m) => {
    const name = m.profiles?.display_name || "นักเรียน";
    return name.toLowerCase().includes(search.toLowerCase());
  });

  // ฟังก์ชันดาวน์โหลดรายงานคะแนนเป็น CSV (รองรับภาษาไทยใน Microsoft Excel ด้วย UTF-8 BOM)
  function exportToCSV() {
    if (assignments.length === 0 || filteredStudents.length === 0) return;

    // Header แถวที่ 1
    const headers = [
      "ลำดับ",
      "ชื่อ-นามสกุล นักเรียน",
      ...assignments.map((a) => `"${a.title.replace(/"/g, '""')} (เต็ม ${a.points})"`),
      `"คะแนนรวม (เต็ม ${totalMaxPoints})"`,
      `"ร้อยละ (%)"`,
    ];

    // ข้อมูลแต่ละแถวของนักเรียน
    const rows = filteredStudents.map((m, index) => {
      const studentName = m.profiles?.display_name || "นักเรียน";
      let studentTotal = 0;

      const assignmentScores = assignments.map((a) => {
        const record = gradeMap[m.student_id]?.[a.id];
        if (record && record.grade !== null) {
          studentTotal += record.grade;
          return record.is_late ? `"${record.grade} (ส่งช้า)"` : record.grade;
        }
        if (record && record.status === "submitted") return record.is_late ? "รอตรวจ (ส่งช้า)" : "รอตรวจ";
        if (record && record.status === "returned") return "ส่งคืนให้แก้";
        return "-";
      });

      const percentage =
        totalMaxPoints > 0 ? ((studentTotal / totalMaxPoints) * 100).toFixed(1) : "0.0";

      return [
        index + 1,
        `"${studentName.replace(/"/g, '""')}"`,
        ...assignmentScores,
        studentTotal,
        `${percentage}%`,
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const cleanSubjectName = subjectName.replace(/[^a-zA-Z0-9ก-๙_-]/g, "_");
    link.href = url;
    link.download = `รายงานคะแนน_${cleanSubjectName}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <span>สมุดคะแนนประจำรายวิชา</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            ภาพรวมคะแนนการบ้านและโครงงานของนักเรียนทุกคน ({members.length} คน, {assignments.length} งาน, รวม {totalMaxPoints} คะแนน)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อนักเรียน..."
            className="h-9 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500 w-44 sm:w-56"
          />

          <Button
            size="sm"
            onClick={exportToCSV}
            disabled={members.length === 0 || assignments.length === 0}
            className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-md shadow-emerald-500/20 text-xs font-semibold gap-1.5 h-9"
          >
            <Download className="w-4 h-4" />
            <span>ส่งออก Excel / CSV</span>
          </Button>
        </div>
      </div>

      {/* Grid Table */}
      {assignments.length === 0 ? (
        <div className="border border-dashed border-slate-800 rounded-2xl p-12 text-center bg-slate-900/30">
          <FileSpreadsheet className="w-10 h-10 text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-300">ยังไม่มีงานที่มอบหมายในวิชานี้</p>
          <p className="text-xs text-slate-500 mt-1">เมื่อครูมอบหมายงาน สมุดคะแนนจะแสดงตารางสรุปคะแนนอัตโนมัติ</p>
        </div>
      ) : members.length === 0 ? (
        <div className="border border-dashed border-slate-800 rounded-2xl p-12 text-center bg-slate-900/30">
          <FileSpreadsheet className="w-10 h-10 text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-300">ยังไม่มีนักเรียนเข้าร่วมในวิชานี้</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-sans text-left border-collapse">
              <thead className="bg-slate-950/80 text-slate-300 border-b border-slate-800 font-mono text-[11px]">
                <tr>
                  <th className="px-4 py-3.5 sticky left-0 bg-slate-950 z-10 w-12 text-center">#</th>
                  <th className="px-4 py-3.5 sticky left-12 bg-slate-950 z-10 min-w-[180px]">ชื่อนักเรียน</th>
                  {assignments.map((a) => (
                    <th key={a.id} className="px-4 py-3.5 text-center min-w-[120px]">
                      <div className="truncate max-w-[140px] font-sans font-semibold text-white">{a.title}</div>
                      <div className="text-[10px] text-amber-400 font-mono font-normal">เต็ม {a.points}</div>
                    </th>
                  ))}
                  <th className="px-4 py-3.5 text-center min-w-[110px] bg-indigo-950/40 text-indigo-300 border-l border-slate-800">
                    <div>รวมคะแนน</div>
                    <div className="text-[10px] text-indigo-400 font-mono">เต็ม {totalMaxPoints}</div>
                  </th>
                  <th className="px-4 py-3.5 text-center min-w-[90px] bg-indigo-950/40 text-indigo-300">
                    ร้อยละ (%)
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800/80">
                {filteredStudents.map((m, idx) => {
                  const studentName = m.profiles?.display_name || "นักเรียน";
                  let studentTotal = 0;

                  return (
                    <tr key={m.student_id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 text-slate-500 font-mono text-center sticky left-0 bg-slate-900/90 z-10">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-semibold text-white sticky left-12 bg-slate-900/90 z-10 truncate max-w-[180px]">
                        {studentName}
                      </td>

                      {assignments.map((a) => {
                        const record = gradeMap[m.student_id]?.[a.id];
                        if (record && record.grade !== null) {
                          studentTotal += record.grade;
                          return (
                            <td key={a.id} className="px-4 py-3 text-center font-mono font-bold text-emerald-400">
                              <span>{record.grade}</span>
                              {record.is_late && (
                                <span className="block text-[9px] font-normal text-rose-400">ส่งช้า</span>
                              )}
                            </td>
                          );
                        }
                        if (record && record.status === "submitted") {
                          return (
                            <td key={a.id} className="px-4 py-3 text-center">
                              <span className="px-2 py-0.5 rounded text-[10px] bg-blue-950/60 border border-blue-800/80 text-blue-300 font-mono">
                                รอตรวจ
                              </span>
                              {record.is_late && (
                                <span className="block text-[9px] font-mono text-rose-400 mt-0.5">ส่งช้า</span>
                              )}
                            </td>
                          );
                        }
                        if (record && record.status === "returned") {
                          return (
                            <td key={a.id} className="px-4 py-3 text-center">
                              <span className="px-2 py-0.5 rounded text-[10px] bg-amber-950/60 border border-amber-800/80 text-amber-300 font-mono">
                                ให้แก้
                              </span>
                            </td>
                          );
                        }
                        return (
                          <td key={a.id} className="px-4 py-3 text-center text-slate-600 font-mono">
                            -
                          </td>
                        );
                      })}

                      {/* คะแนนรวม */}
                      <td className="px-4 py-3 text-center font-mono font-extrabold text-white bg-indigo-950/20 border-l border-slate-800">
                        {studentTotal}
                      </td>

                      {/* ร้อยละ */}
                      <td className="px-4 py-3 text-center font-mono font-bold text-indigo-400 bg-indigo-950/20">
                        {totalMaxPoints > 0
                          ? `${((studentTotal / totalMaxPoints) * 100).toFixed(1)}%`
                          : "0.0%"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

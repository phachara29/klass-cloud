"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Users, UserMinus, ShieldAlert, Calendar } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface StudentMember {
  student_id: string;
  joined_at: string;
  profiles: {
    display_name: string;
  } | null;
}

interface SubjectMemberListProps {
  subjectId: string;
  initialMembers: StudentMember[];
  canManage: boolean; // ครูผู้สอน หรือ Admin
}

export function SubjectMemberList({
  subjectId,
  initialMembers,
  canManage,
}: SubjectMemberListProps) {
  const [members, setMembers] = useState<StudentMember[]>(initialMembers);
  const [selectedStudent, setSelectedStudent] = useState<StudentMember | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setMembers(initialMembers);
  }, [initialMembers]);

  async function handleRemoveStudent() {
    if (!selectedStudent) return;
    setLoading(true);
    setError("");

    // ลบสมาชิกออกจากวิชา
    const { error: delErr } = await supabase
      .from("subject_members")
      .delete()
      .eq("subject_id", subjectId)
      .eq("student_id", selectedStudent.student_id);

    if (delErr) {
      setError(delErr.message || "เกิดข้อผิดพลาดในการนำนักเรียนออก");
      setLoading(false);
      return;
    }

    setMembers((prev) => prev.filter((m) => m.student_id !== selectedStudent.student_id));
    setSelectedStudent(null);
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-400" />
          <span>นักเรียนในห้องเรียน</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 font-mono">
            {members.length} คน
          </span>
        </h3>
      </div>

      {members.length === 0 ? (
        <div className="border border-dashed border-slate-800 rounded-2xl p-10 text-center bg-slate-900/30">
          <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
            <Users className="w-6 h-6" />
          </div>
          <p className="text-sm text-slate-400">ยังไม่มีนักเรียนเข้าร่วมวิชานี้</p>
          <p className="text-xs text-slate-500 mt-1">
            แชร์รหัสวิชาให้นักเรียนเพื่อให้นักเรียนกดเข้าร่วมชั้นเรียน
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((member) => {
            const studentName = member.profiles?.display_name || "นักเรียน";
            return (
              <div
                key={member.student_id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex items-center justify-between gap-3 hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-sm">
                    {studentName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate font-sans">
                      {studentName}
                    </p>
                    <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono">
                      <Calendar className="w-3 h-3 text-slate-500" />
                      <span>เข้าเมื่อ: {formatDate(member.joined_at, false)}</span>
                    </div>
                  </div>
                </div>

                {canManage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedStudent(member)}
                    className="h-8 w-8 p-0 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg shrink-0"
                    title="นำนักเรียนออกจากห้องเรียน"
                  >
                    <UserMinus className="w-4 h-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Dialog สำหรับนำนักเรียนออกจากห้อง */}
      <Dialog
        open={!!selectedStudent}
        onOpenChange={(isOpen) => !isOpen && setSelectedStudent(null)}
      >
        <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-2">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <DialogTitle className="text-white text-lg font-bold">
              ยืนยันการนำนักเรียนออกจากชั้นเรียน
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-sm">
              คุณต้องการนำ{" "}
              <span className="text-white font-semibold">
                {selectedStudent?.profiles?.display_name || "นักเรียนคนนี้"}
              </span>{" "}
              ออกจากรายวิชานี้ใช่หรือไม่?
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-md text-xs text-rose-300">
              {error}
            </div>
          )}

          <DialogFooter className="flex gap-2 sm:justify-end mt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setSelectedStudent(null)}
              disabled={loading}
              className="text-slate-400 hover:text-white"
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleRemoveStudent}
              disabled={loading}
              className="bg-rose-600 hover:bg-rose-700 text-white font-medium"
            >
              {loading ? "กำลังนำออก..." : "นำออกจากห้องเรียน"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

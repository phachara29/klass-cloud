"use client";

import { useState } from "react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { LogOut, AlertCircle } from "lucide-react";

interface LeaveSubjectButtonProps {
  subjectId: string;
  subjectName: string;
}

export function LeaveSubjectButton({ subjectId, subjectName }: LeaveSubjectButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  async function handleLeave() {
    setLoading(true);
    setError("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("ไม่พบข้อมูลผู้ใช้");
      setLoading(false);
      return;
    }

    // ลบสมาชิกออกจากตาราง subject_members
    const { error: delErr } = await supabase
      .from("subject_members")
      .delete()
      .eq("subject_id", subjectId)
      .eq("student_id", user.id);

    if (delErr) {
      setError(delErr.message || "เกิดข้อผิดพลาดในการออกจากห้องเรียน");
      setLoading(false);
      return;
    }

    setOpen(false);
    setLoading(false);
    router.push("/home");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 gap-1.5 text-xs transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 text-amber-400" />
          <span>ออกจากวิชานี้</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
        <DialogHeader>
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-2">
            <AlertCircle className="w-5 h-5" />
          </div>
          <DialogTitle className="text-white text-lg font-bold">
            ยืนยันการออกจากห้องเรียน
          </DialogTitle>
          <DialogDescription className="text-slate-400 text-sm">
            คุณต้องการออกจากวิชา <span className="text-white font-semibold">&ldquo;{subjectName}&rdquo;</span> ใช่หรือไม่? หากออกแล้วคุณจะต้องกรอกรหัสวิชาเพื่อเข้าร่วมใหม่อีกครั้ง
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
            onClick={() => setOpen(false)}
            disabled={loading}
            className="text-slate-400 hover:text-white"
          >
            ยกเลิก
          </Button>
          <Button
            type="button"
            variant="default"
            onClick={handleLeave}
            disabled={loading}
            className="bg-amber-600 hover:bg-amber-700 text-white font-medium"
          >
            {loading ? "กำลังออก..." : "ยืนยันออกจากวิชา"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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
import { Trash2, AlertTriangle } from "lucide-react";
import { deleteFromStorage } from "@/lib/storage";

interface DeleteAssignmentButtonProps {
  assignmentId: string;
  assignmentTitle: string;
  subjectId: string;
  attachmentPaths?: string[];
}

export function DeleteAssignmentButton({
  assignmentId,
  assignmentTitle,
  subjectId,
  attachmentPaths = [],
}: DeleteAssignmentButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  async function handleDelete() {
    setLoading(true);
    setError("");

    const { error: delErr } = await supabase
      .from("assignments")
      .delete()
      .eq("id", assignmentId);

    if (delErr) {
      setError(delErr.message || "เกิดข้อผิดพลาดในการลบงาน");
      setLoading(false);
      return;
    }

    if (attachmentPaths.length > 0) {
      await deleteFromStorage(supabase, attachmentPaths);
    }

    setOpen(false);
    setLoading(false);
    router.push(subjectId ? `/subjects/${subjectId}` : "/home");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 gap-1.5 text-xs transition-colors rounded-xl"
        >
          <Trash2 className="w-3.5 h-3.5 text-rose-400" />
          <span>ลบงานนี้</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
        <DialogHeader>
          <div className="w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-2">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <DialogTitle className="text-white text-lg font-bold">
            ยืนยันการลบการบ้าน / งานที่มอบหมาย
          </DialogTitle>
          <DialogDescription className="text-slate-400 text-sm">
            คุณกำลังจะลบงาน <span className="text-white font-semibold">&ldquo;{assignmentTitle}&rdquo;</span> การส่งงานและคะแนนของนักเรียนทุกคนในงานนี้จะถูกลบถาวร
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
            variant="destructive"
            onClick={handleDelete}
            disabled={loading}
            className="bg-rose-600 hover:bg-rose-700 text-white font-medium"
          >
            {loading ? "กำลังลบ..." : "ยืนยันลบงานนี้"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

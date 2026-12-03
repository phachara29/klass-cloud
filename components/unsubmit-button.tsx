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
import { Undo2, AlertCircle } from "lucide-react";
import { deleteFromStorage } from "@/lib/storage";

interface UnsubmitButtonProps {
  submissionId: string;
  filePaths?: string[];
}

export function UnsubmitButton({ submissionId, filePaths = [] }: UnsubmitButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  async function handleUnsubmit() {
    setLoading(true);
    setError("");

    const { error: delError } = await supabase
      .from("submissions")
      .delete()
      .eq("id", submissionId);

    if (delError) {
      setError(delError.message || "เกิดข้อผิดพลาดในการยกเลิกการส่งงาน");
      setLoading(false);
      return;
    }

    if (filePaths.length > 0) {
      await deleteFromStorage(supabase, filePaths);
    }

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 rounded-xl text-xs gap-1.5 transition-colors"
        >
          <Undo2 className="w-3.5 h-3.5 text-amber-400" />
          <span>ยกเลิกการส่งงาน</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
        <DialogHeader>
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-2">
            <AlertCircle className="w-5 h-5" />
          </div>
          <DialogTitle className="text-white text-lg font-bold">
            ยืนยันการยกเลิกส่งงาน
          </DialogTitle>
          <DialogDescription className="text-slate-400 text-xs leading-relaxed">
            หากยกเลิกการส่งงาน คุณจะสามารถแก้ไขคำตอบ แนบไฟล์หรือรูปภาพใหม่ และกดส่งงานใหม่อีกครั้งได้ก่อนถึงกำหนดเวลาส่ง
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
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
            คงการส่งไว้
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleUnsubmit}
            disabled={loading}
            className="bg-amber-600 hover:bg-amber-700 text-white font-medium"
          >
            {loading ? "กำลังดำเนินการ..." : "ยืนยันยกเลิกการส่ง"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

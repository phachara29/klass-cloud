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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlusCircle } from "lucide-react";

export function JoinSubjectModal() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError("");

    // เรียก database function join_subject ที่มีอยู่ใน schema
    const { data, error: rpcError } = await supabase.rpc("join_subject", {
      p_code: code.trim().toUpperCase(),
    });

    if (rpcError) {
      setError(rpcError.message || "ไม่สามารถเข้าร่วมวิชาได้ กรุณาตรวจสอบรหัสวิชา");
      setLoading(false);
      return;
    }

    setOpen(false);
    setCode("");
    setLoading(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl shadow-lg shadow-indigo-600/25 border border-indigo-500/30 text-xs gap-1.5 h-10 px-4 transition-all cursor-pointer"
        >
          <PlusCircle className="w-4 h-4 text-white" />
          <span className="text-white font-semibold">เข้าร่วมวิชาด้วยรหัส</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
        <form onSubmit={handleJoin}>
          <DialogHeader>
            <DialogTitle className="text-white text-lg font-bold">เข้าร่วมวิชา</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              กรอกรหัสวิชา 6 หลักที่ได้รับจากครูผู้สอน
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="code" className="text-xs font-medium text-slate-300">
                รหัสวิชา *
              </Label>
              <Input
                id="code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="เช่น CS2024 หรือ รหัส 6 หลัก"
                className="bg-slate-950 border-slate-800 text-white font-mono tracking-widest text-center text-lg uppercase rounded-xl h-12"
                maxLength={10}
              />
            </div>

            {error && (
              <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
                {error}
              </div>
            )}
          </div>

          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-white rounded-xl text-xs"
            >
              ยกเลิก
            </Button>
            <Button
              type="submit"
              disabled={loading || !code.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
            >
              {loading ? "กำลังเข้าร่วม..." : "เข้าร่วมวิชา"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

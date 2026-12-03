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

export function CreateSubjectModal() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  // สร้างรหัสวิชาสุ่ม 6 ตัวอักษร เช่น CS2024
  function generateCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let res = "";
    for (let i = 0; i < 6; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return res;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("กรุณาเข้าสู่ระบบก่อนสร้างวิชา");
      setLoading(false);
      return;
    }

    const code = generateCode();

    const { error: insertError } = await supabase.from("subjects").insert({
      name: name.trim(),
      description: description.trim(),
      code,
      teacher_id: user.id,
    });

    if (insertError) {
      console.error("[CreateSubject] insert error:", insertError);
      let msg = insertError.message || "เกิดข้อผิดพลาดในการสร้างวิชา";
      if (insertError.code === "42501") msg = "สิทธิ์ไม่เพียงพอ — บัญชีของคุณต้องเป็น 'ครู' ถึงจะสร้างวิชาได้";
      if (insertError.code === "23505") msg = "รหัสวิชาซ้ำกัน — กรุณาลองใหม่อีกครั้ง";
      setError(msg);
      setLoading(false);
      return;
    }

    setOpen(false);
    setName("");
    setDescription("");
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
          <span className="text-white font-semibold">สร้างวิชาใหม่</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
        <form onSubmit={handleCreate}>
          <DialogHeader>
            <DialogTitle className="text-white text-lg font-bold">สร้างวิชาใหม่</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              สร้างห้องเรียนใหม่สำหรับสอนและมอบหมายงาน
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="sub-name" className="text-xs font-medium text-slate-300">
                ชื่อวิชา *
              </Label>
              <Input
                id="sub-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น การเขียนโปรแกรมเว็บเบื้องต้น"
                className="bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 rounded-xl text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sub-desc" className="text-xs font-medium text-slate-300">
                คำอธิบายรายวิชา
              </Label>
              <textarea
                id="sub-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 resize-y"
                placeholder="รายละเอียดเกี่ยวกับวิชา หรือข้อมูลติดต่อครูผู้สอน..."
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
              disabled={loading || !name.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
            >
              {loading ? "กำลังสร้าง..." : "สร้างห้องเรียน"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

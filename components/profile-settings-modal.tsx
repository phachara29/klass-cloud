"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, KeyRound, Shield, CheckCircle2, AlertCircle } from "lucide-react";

interface ProfileSettingsModalProps {
  userId: string;
  userEmail?: string;
  currentDisplayName: string;
  role?: string;
}

export function ProfileSettingsModal({
  userId,
  userEmail,
  currentDisplayName,
  role = "student",
}: ProfileSettingsModalProps) {
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState(currentDisplayName);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const router = useRouter();
  const supabase = createClient();

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);

    if (!displayName.trim()) {
      setStatusMsg({ text: "กรุณาระบุชื่อ-นามสกุล", error: true });
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setStatusMsg({ text: "รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร", error: true });
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      setStatusMsg({ text: "รหัสผ่านยืนยันไม่ตรงกับรหัสผ่านใหม่", error: true });
      return;
    }

    setLoading(true);

    try {
      // 1) อัปเดต Display Name ในตาราง profiles
      if (displayName.trim() !== currentDisplayName) {
        const { error: profileError } = await supabase
          .from("profiles")
          .update({ display_name: displayName.trim() })
          .eq("id", userId);

        if (profileError) {
          setStatusMsg({ text: profileError.message || "ไม่สามารถบันทึกชื่อได้", error: true });
          setLoading(false);
          return;
        }
      }

      // 2) อัปเดตรหัสผ่าน (ถ้ามีการกรอก)
      if (newPassword) {
        const { error: authError } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (authError) {
          setStatusMsg({ text: authError.message || "ไม่สามารถเปลี่ยนรหัสผ่านได้", error: true });
          setLoading(false);
          return;
        }
      }

      setStatusMsg({ text: "บันทึกการเปลี่ยนแปลงเรียบร้อยแล้ว" });
      setNewPassword("");
      setConfirmPassword("");
      setLoading(false);
      router.refresh();

      setTimeout(() => {
        setOpen(false);
        setStatusMsg(null);
      }, 900);
    } catch (err: any) {
      setStatusMsg({ text: err.message || "เกิดข้อผิดพลาดในการบันทึก", error: true });
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          className="flex items-center gap-3 px-3 py-1.5 rounded-full bg-slate-800/60 border border-slate-700/60 hover:bg-slate-800 hover:border-slate-600 transition-all text-left focus:outline-none group cursor-pointer"
          title="คลิกเพื่อตั้งค่าโปรไฟล์"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-xs text-white shadow-inner group-hover:scale-105 transition-transform">
            {displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="hidden md:block">
            <div className="text-xs font-semibold text-white leading-tight flex items-center gap-1">
              <span>{displayName}</span>
              <span className="text-[10px] text-slate-500 group-hover:text-indigo-400">⚙️</span>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">
              {role === "teacher" ? "👨‍🏫 ครูผู้สอน" : "🎒 นักเรียน"}
            </div>
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
        <form onSubmit={handleSave}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
              <User className="w-5 h-5 text-indigo-400" />
              <span>ตั้งค่าข้อมูลส่วนตัว</span>
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              แก้ไขชื่อที่แสดงในชั้นเรียน หรือเปลี่ยนรหัสผ่านเข้าสู่ระบบ
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* อีเมลและบทบาท (แสดงแบบอ่านอย่างเดียว) */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs font-mono">
              <div className="flex justify-between text-slate-400">
                <span>อีเมล:</span>
                <span className="text-slate-200">{userEmail || "บัญชีผู้ใช้"}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>บทบาท:</span>
                <span className="text-indigo-400 font-bold">
                  {role === "teacher" ? "ครูผู้สอน (Teacher)" : "นักเรียน (Student)"}
                </span>
              </div>
            </div>

            {/* ชื่อ-นามสกุล */}
            <div className="space-y-1.5">
              <Label htmlFor="display_name" className="text-xs font-medium text-slate-300">
                ชื่อที่ใช้แสดงในระบบ *
              </Label>
              <Input
                id="display_name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="ชื่อ-นามสกุลจริง"
                className="bg-slate-950 border-slate-800 text-white rounded-xl text-sm"
              />
            </div>

            {/* รหัสผ่านใหม่ */}
            <div className="pt-2 border-t border-slate-800/80 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                <span>เปลี่ยนรหัสผ่าน (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)</span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new_password" className="text-[11px] text-slate-400">
                  รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)
                </Label>
                <Input
                  id="new_password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="bg-slate-950 border-slate-800 text-white rounded-xl text-xs font-mono"
                />
              </div>

              {newPassword && (
                <div className="space-y-1.5">
                  <Label htmlFor="confirm_password" className="text-[11px] text-slate-400">
                    ยืนยันรหัสผ่านใหม่อีกครั้ง
                  </Label>
                  <Input
                    id="confirm_password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="bg-slate-950 border-slate-800 text-white rounded-xl text-xs font-mono"
                  />
                </div>
              )}
            </div>

            {statusMsg && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                  statusMsg.error
                    ? "bg-rose-950/40 border-rose-800/60 text-rose-300"
                    : "bg-emerald-950/40 border-emerald-800/60 text-emerald-300"
                }`}
              >
                {statusMsg.error ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{statusMsg.text}</span>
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
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
            >
              {loading ? "กำลังบันทึก..." : "บันทึกการเปลี่ยนแปลง"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

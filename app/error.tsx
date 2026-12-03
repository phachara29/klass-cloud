"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AppError]", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl border border-slate-800 bg-slate-900/90 p-8 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-white">เกิดข้อผิดพลาดในการโหลดข้อมูล</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            ระบบไม่สามารถแสดงผลหน้านี้ได้ในขณะนี้ กรุณาลองโหลดใหม่อีกครั้งหรือกลับไปหน้าหลัก
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            onClick={reset}
            className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ลองใหม่อีกครั้ง</span>
          </Button>
          <Link href="/home">
            <Button
              variant="outline"
              className="border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs gap-1.5"
            >
              <Home className="w-3.5 h-3.5" />
              <span>กลับหน้าหลัก</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

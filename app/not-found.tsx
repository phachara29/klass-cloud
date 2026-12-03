import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BookOpen, ArrowLeft } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl border border-slate-800 bg-slate-900/90 p-8 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center mx-auto text-indigo-400">
          <BookOpen className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <div className="text-xs font-mono text-indigo-400 uppercase tracking-widest">404 Not Found</div>
          <h1 className="text-2xl font-bold text-white">ไม่พบหน้าที่คุณต้องการ</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            รายวิชาหรือชิ้นงานนี้อาจถูกลบออกไปแล้ว หรือคุณไม่มีสิทธิ์เข้าถึงหน้านี้
          </p>
        </div>
        <div className="pt-2">
          <Link href="/home">
            <Button className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับสู่หน้าห้องเรียน</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

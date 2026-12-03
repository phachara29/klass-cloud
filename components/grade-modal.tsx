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
import {
  Award,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  RotateCcw,
  CheckCircle2,
  Paperclip,
  Users,
  MessageSquare,
} from "lucide-react";
import { SubmissionPrivateComments } from "@/components/submission-private-comments";

interface SubmittedFile {
  id: string;
  file_name: string;
  object_path: string;
  signedUrl?: string;
  size_bytes?: number;
}

interface GradeModalProps {
  submissionId: string;
  studentName: string;
  maxPoints: number;
  currentGrade: number | null;
  currentFeedback: string | null;
  submissionBody?: string;
  files?: SubmittedFile[];
  groupName?: string;
  currentUserId?: string;
}

export function GradeModal({
  submissionId,
  studentName,
  maxPoints,
  currentGrade,
  currentFeedback,
  submissionBody = "",
  files = [],
  groupName,
  currentUserId,
}: GradeModalProps) {
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState<string>(currentGrade !== null ? String(currentGrade) : "");
  const [feedback, setFeedback] = useState<string>(currentFeedback || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  async function handleGrade(status: "graded" | "returned") {
    const numGrade = parseFloat(grade);
    if (status === "graded" && (isNaN(numGrade) || numGrade < 0 || numGrade > maxPoints)) {
      setError(`กรุณาใส่คะแนนระหว่าง 0 ถึง ${maxPoints}`);
      return;
    }

    setLoading(true);
    setError("");

    const updateData: {
      grade: number | null;
      feedback: string;
      status: "graded" | "returned";
      graded_at: string;
    } = {
      grade: status === "graded" ? numGrade : null,
      feedback: feedback.trim(),
      status,
      graded_at: new Date().toISOString(),
    };

    const { error: updateError } = await supabase
      .from("submissions")
      .update(updateData)
      .eq("id", submissionId);

    if (updateError) {
      setError(updateError.message || "เกิดข้อผิดพลาดในการบันทึก");
      setLoading(false);
      return;
    }

    setOpen(false);
    setLoading(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant={currentGrade !== null ? "outline" : "default"}
          className={`rounded-xl text-xs font-semibold ${currentGrade !== null
            ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20"
            }`}
        >
          {currentGrade !== null ? "แก้ไขคะแนน" : "ตรวจงาน"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl bg-slate-900 border-slate-800 text-slate-100 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-indigo-400 text-xs font-mono uppercase tracking-wider mb-1">
            <Award className="w-4 h-4" />
            <span>ตรวจและประเมินผลงาน</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-xl font-bold text-white">
              ตรวจผลงานของ {studentName}
            </DialogTitle>
            {groupName && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 font-semibold flex items-center gap-1">
                <Users className="w-3 h-3" />
                <span>กลุ่ม: {groupName}</span>
              </span>
            )}
          </div>
          <DialogDescription className="text-slate-400 text-xs">
            {groupName ? `ผลงานของกลุ่ม "${groupName}" (ส่งโดย ${studentName})` : `ตรวจสอบสิ่งที่นักเรียนส่ง`} ให้คะแนนเต็ม {maxPoints} คะแนน หรือส่งคืนพร้อมข้อเสนอแนะ
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-3">
          {/* ส่วนแสดงสิ่งที่นักเรียนส่ง (Submission Inspection) */}
          <div className="space-y-3 p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-400" />
              <span>ผลงานที่นักเรียนส่ง:</span>
            </div>

            {/* ข้อความ / ลิงก์ที่นักเรียนส่ง */}
            {submissionBody ? (
              <div className="text-sm text-slate-200 whitespace-pre-wrap font-sans leading-relaxed bg-slate-900/80 p-3 rounded-xl border border-slate-800/80">
                {submissionBody}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">ไม่มีข้อความแนบมา</p>
            )}

            {/* ไฟล์และรูปภาพที่นักเรียนแนบมา */}
            {files && files.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-800/60">
                <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                  <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                  <span>ไฟล์และรูปภาพแนบ ({files.length} ไฟล์):</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {files.map((file) => {
                    const fileUrl = file.signedUrl || file.object_path;
                    const isImg =
                      fileUrl.startsWith("data:image/") ||
                      file.file_name.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                    return (
                      <div
                        key={file.id}
                        className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 flex items-center gap-2.5 group"
                      >
                        {isImg && fileUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={fileUrl}
                            alt={file.file_name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-800 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-white truncate font-sans">
                            {file.file_name}
                          </p>
                          {fileUrl && (
                            <a
                              href={fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 mt-0.5"
                            >
                              <span>เปิดดูไฟล์</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ส่วนการให้คะแนน */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="grade" className="text-xs font-semibold text-slate-300">
                คะแนนที่ได้ (เต็ม {maxPoints})
              </Label>
              {/* Quick score buttons */}
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setGrade(String(maxPoints))}
                  className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/80 text-emerald-400 text-[10px] font-mono hover:bg-emerald-900/60 transition-colors"
                >
                  เต็ม ({maxPoints})
                </button>
                <button
                  type="button"
                  onClick={() => setGrade(String(maxPoints * 0.8))}
                  className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-mono hover:bg-slate-700 transition-colors"
                >
                  80% ({maxPoints * 0.8})
                </button>
                <button
                  type="button"
                  onClick={() => setGrade(String(maxPoints * 0.5))}
                  className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-mono hover:bg-slate-700 transition-colors"
                >
                  50% ({maxPoints * 0.5})
                </button>
              </div>
            </div>
            <Input
              id="grade"
              type="number"
              step="0.5"
              min="0"
              max={maxPoints}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder={`เช่น ${maxPoints}`}
              className="bg-slate-950 border-slate-800 text-white rounded-xl text-sm font-mono h-11"
            />
          </div>

          {/* ข้อเสนอแนะ */}
          <div className="space-y-2">
            <Label htmlFor="feedback" className="text-xs font-semibold text-slate-300">
              ข้อเสนอแนะ / คำแนะนำให้นักเรียนพัฒนา
            </Label>
            <textarea
              id="feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={3}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-y font-sans leading-relaxed"
              placeholder="เช่น เนื้อหาครบถ้วนดีมากครับ หรือ ให้ปรับปรุงส่วนภาพประกอบเพิ่มเติม..."
            />
          </div>

          {/* ความคิดเห็นส่วนตัวระหว่างครูกับนักเรียน */}
          {currentUserId && (
            <div className="pt-2 border-t border-slate-800">
              <SubmissionPrivateComments
                submissionId={submissionId}
                currentUserId={currentUserId}
                isTeacher={true}
                targetName={studentName}
              />
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
              {error}
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 sm:justify-between pt-3 border-t border-slate-800">
          <Button
            type="button"
            variant="destructive"
            disabled={loading}
            onClick={() => handleGrade("returned")}
            className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ส่งคืนให้แก้ไข</span>
          </Button>

          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-white rounded-xl text-xs"
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              disabled={loading}
              onClick={() => handleGrade("graded")}
              className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold gap-1.5 shadow-md shadow-emerald-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? "กำลังบันทึก..." : "บันทึกผลการตรวจ"}</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

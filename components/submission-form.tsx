"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadToStorage, deleteFromStorage, MAX_FILE_SIZE_BYTES } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import {
  UploadCloud,
  FileText,
  Link as LinkIcon,
  X,
  ExternalLink,
  Paperclip,
} from "lucide-react";

interface PendingFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  previewUrl: string;
  isImage: boolean;
  fileObj: File;
}

interface ExistingFileItem {
  id: string;
  file_name: string;
  object_path: string;
  signedUrl: string;
  size_bytes: number;
}

interface SubmissionFormProps {
  assignmentId: string;
  existingSubmission?: {
    id: string;
    body: string;
    status: string;
  } | null;
  existingFiles?: ExistingFileItem[];
}

export function SubmissionForm({
  assignmentId,
  existingSubmission,
  existingFiles = [],
}: SubmissionFormProps) {
  const [body, setBody] = useState(existingSubmission?.body || "");
  const [linkUrl, setLinkUrl] = useState("");
  const [files, setFiles] = useState<PendingFileItem[]>([]);
  const [savedFiles, setSavedFiles] = useState<ExistingFileItem[]>(existingFiles);
  const [removedFiles, setRemovedFiles] = useState<ExistingFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;
    setError("");

    const nextItems: PendingFileItem[] = [];
    for (const file of Array.from(selectedFiles)) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`ไฟล์ "${file.name}" มีขนาดใหญ่เกิน 10 MB`);
        continue;
      }
      const isImg = file.type.startsWith("image/");
      nextItems.push({
        id: Math.random().toString(36).substring(2, 9),
        name: file.name,
        size: file.size,
        type: file.type,
        previewUrl: isImg ? URL.createObjectURL(file) : "",
        isImage: isImg,
        fileObj: file,
      });
    }

    if (nextItems.length > 0) {
      setFiles((prev) => [...prev, ...nextItems]);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removePendingFile(id: string) {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  }

  function removeSavedFile(file: ExistingFileItem) {
    setSavedFiles((prev) => prev.filter((f) => f.id !== file.id));
    setRemovedFiles((prev) => [...prev, file]);
  }

  function formatBytes(bytes: number) {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() && files.length === 0 && savedFiles.length === 0 && !linkUrl.trim()) {
      setError("กรุณากรอกข้อความ อัปโหลดไฟล์/รูปภาพ หรือแนบลิงก์ผลงานก่อนกดส่ง");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("กรุณาเข้าสู่ระบบก่อนส่งงาน");
        setLoading(false);
        return;
      }

      let finalBody = body.trim();
      if (linkUrl.trim()) {
        finalBody = finalBody
          ? `${finalBody}\n\n🔗 ลิงก์ผลงานแนบ:\n${linkUrl.trim()}`
          : `🔗 ลิงก์ผลงานแนบ:\n${linkUrl.trim()}`;
      }

      let subId = existingSubmission?.id;

      if (existingSubmission) {
        const { error: updateError } = await supabase
          .from("submissions")
          .update({
            body: finalBody,
            status: "submitted",
            submitted_at: new Date().toISOString(),
          })
          .eq("id", existingSubmission.id);

        if (updateError) {
          setError(updateError.message || "เกิดข้อผิดพลาดในการส่งงานใหม่");
          setLoading(false);
          return;
        }
      } else {
        const { data: newSub, error: submitError } = await supabase
          .from("submissions")
          .insert({
            assignment_id: assignmentId,
            student_id: user.id,
            body: finalBody,
            status: "submitted",
          })
          .select("id")
          .single();

        if (submitError) {
          setError(submitError.message || "เกิดข้อผิดพลาดในการส่งงาน");
          setLoading(false);
          return;
        }
        subId = newSub?.id;
      }

      // ลบไฟล์เก่าที่ผู้ใช้กดนำออก
      if (removedFiles.length > 0) {
        const idsToDelete = removedFiles.map((rf) => rf.id);
        await supabase.from("submission_files").delete().in("id", idsToDelete);
        await deleteFromStorage(
          supabase,
          removedFiles.map((rf) => rf.object_path)
        );
      }

      // อัปโหลดไฟล์ใหม่ขึ้น Supabase Storage (klass-files)
      if (subId && files.length > 0) {
        const fileInserts = await Promise.all(
          files.map(async (f) => {
            const uploadRes = await uploadToStorage(supabase, user.id, "submissions", assignmentId, f.fileObj);
            return {
              submission_id: subId,
              object_path: uploadRes.path,
              file_name: f.name,
              size_bytes: f.size,
            };
          })
        );

        const { error: filesErr } = await supabase.from("submission_files").insert(fileInserts);
        if (filesErr) {
          setError(filesErr.message || "บันทึกข้อมูลไฟล์แนบไม่สำเร็จ");
          setLoading(false);
          return;
        }
      }

      files.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });

      setFiles([]);
      setRemovedFiles([]);
      setLinkUrl("");
      setLoading(false);
      toast({ title: "ส่งงานเรียบร้อยแล้ว" });
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* ไฟล์เดิมที่เคยส่งไว้ (กรณีถูกส่งคืนให้แก้ไข) */}
      {savedFiles.length > 0 && (
        <div className="space-y-2.5">
          <Label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Paperclip className="w-4 h-4 text-amber-400" />
            <span>ไฟล์ที่ส่งไว้เดิม ({savedFiles.length} ไฟล์)</span>
          </Label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedFiles.map((sf) => {
              const isImg =
                sf.signedUrl.startsWith("data:image/") ||
                /\.(jpg|jpeg|png|gif|webp)$/i.test(sf.file_name);
              return (
                <div
                  key={sf.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-3 flex items-center gap-3"
                >
                  {isImg && sf.signedUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={sf.signedUrl}
                      alt={sf.file_name}
                      className="w-10 h-10 rounded-lg object-cover border border-slate-800 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-white truncate">{sf.file_name}</p>
                    {sf.signedUrl && (
                      <a
                        href={sf.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
                      >
                        <span>เปิดดู</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSavedFile(sf)}
                    className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 flex items-center justify-center"
                    title="ลบไฟล์นี้"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* กล่องอัปโหลดไฟล์ใหม่ */}
      <div className="space-y-3">
        <Label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Paperclip className="w-4 h-4 text-indigo-400" />
            <span>อัปโหลดชิ้นงาน / ไฟล์เอกสาร / รูปภาพ</span>
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            รองรับ PNG, JPG, PDF, Word, ZIP (ไม่เกิน 10 MB)
          </span>
        </Label>

        <div
          onClick={() => fileInputRef.current?.click()}
          className="group border-2 border-dashed border-slate-800 hover:border-indigo-500/60 rounded-2xl p-6 text-center bg-slate-950/40 hover:bg-indigo-950/10 cursor-pointer transition-all duration-200"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt"
            onChange={handleFileSelect}
            className="hidden"
          />
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-slate-200 group-hover:text-indigo-300 transition-colors">
            คลิกเพื่อเลือกไฟล์ หรืออัปโหลดผลงาน
          </p>
          <p className="text-xs text-slate-500 mt-1 font-sans">สามารถเลือกได้หลายไฟล์พร้อมกัน</p>
        </div>

        {files.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {files.map((file) => (
              <div
                key={file.id}
                className="relative rounded-xl border border-slate-800 bg-slate-950 p-3 flex items-center gap-3 group"
              >
                {file.isImage && file.previewUrl ? (
                  <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-slate-800 bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={file.previewUrl}
                      alt={file.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white truncate font-sans">{file.name}</p>
                  <p className="text-[10px] text-slate-500 font-mono">{formatBytes(file.size)}</p>
                </div>

                <button
                  type="button"
                  onClick={() => removePendingFile(file.id)}
                  className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 flex items-center justify-center transition-colors"
                  title="ลบไฟล์นี้"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* แนบลิงก์ผลงาน */}
      <div className="space-y-2">
        <Label htmlFor="linkUrl" className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
          <LinkIcon className="w-4 h-4 text-purple-400" />
          <span>แนบลิงก์ผลงาน (Google Drive, Canva, Figma, GitHub, YouTube)</span>
        </Label>
        <div className="relative">
          <Input
            id="linkUrl"
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
            className="bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-purple-500 rounded-xl text-xs font-mono pr-10"
          />
          {linkUrl.trim() && (
            <a
              href={linkUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-purple-300 transition-colors"
              title="ทดสอบเปิดลิงก์"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>

      {/* คำอธิบาย */}
      <div className="space-y-2">
        <Label htmlFor="body" className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-indigo-400" />
          <span>คำอธิบายงาน / สรุปเนื้อหาตอบกลับ</span>
        </Label>
        <textarea
          id="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={loading}
          rows={4}
          className="w-full px-3.5 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-y font-sans leading-relaxed"
          placeholder="พิมพ์สรุปคำตอบ แนวคิดในการทำ หรือรายละเอียดที่ต้องการบอกอาจารย์..."
        />
      </div>

      {error && (
        <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
          {error}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={loading}
        className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl shadow-xl shadow-indigo-500/25 font-bold text-sm h-12 transition-all duration-200"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            กำลังอัปโหลดและส่งงาน...
          </span>
        ) : existingSubmission ? (
          "แก้ไขและส่งงานอีกครั้ง"
        ) : (
          "ยืนยันการส่งงาน"
        )}
      </Button>
    </form>
  );
}

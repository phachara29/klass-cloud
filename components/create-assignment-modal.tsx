"use client";

import { useState, useRef } from "react";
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
import { uploadToStorage, MAX_FILE_SIZE_BYTES } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import {
  FileText,
  Briefcase,
  FlaskConical,
  Palette,
  Link as LinkIcon,
  PlusCircle,
  Calendar,
  Award,
  Paperclip,
  UploadCloud,
  X,
  Users,
} from "lucide-react";

interface CreateAssignmentModalProps {
  subjectId: string;
}

interface AttachedFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  previewUrl: string;
  isImage: boolean;
  fileObj: File;
}

const ASSIGNMENT_TYPES = [
  { id: "homework", label: "แบบฝึกหัด / การบ้าน", icon: FileText, color: "text-blue-400 border-blue-500/30 bg-blue-500/10" },
  { id: "project", label: "โครงงาน (งานเดี่ยว / งานกลุ่ม)", icon: Briefcase, color: "text-purple-400 border-purple-500/30 bg-purple-500/10" },
  { id: "lab", label: "รายงานผลการทดลอง / Lab", icon: FlaskConical, color: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" },
  { id: "creative", label: "การนำเสนอ / ชิ้นงานสร้างสรรค์", icon: Palette, color: "text-amber-400 border-amber-500/30 bg-amber-500/10" },
];

export function CreateAssignmentModal({ subjectId }: CreateAssignmentModalProps) {
  const [open, setOpen] = useState(false);
  const [assignmentType, setAssignmentType] = useState("homework");
  const [isGroup, setIsGroup] = useState(false);
  const [maxGroupSize, setMaxGroupSize] = useState("4");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [referenceLink, setReferenceLink] = useState("");
  const [files, setFiles] = useState<AttachedFileItem[]>([]);
  const [points, setPoints] = useState("10");
  const [dueAt, setDueAt] = useState("");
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

    const nextItems: AttachedFileItem[] = [];
    for (const file of Array.from(selectedFiles)) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`ไฟล์ "${file.name}" มีขนาดเกิน 10 MB`);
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

  function removeFile(id: string) {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  }

  function formatBytes(bytes: number) {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("กรุณาเข้าสู่ระบบก่อนสร้างงาน");
        setLoading(false);
        return;
      }

      const uploadedAttachments = await Promise.all(
        files.map(async (f) => {
          const res = await uploadToStorage(supabase, user.id, "assignments", subjectId, f.fileObj);
          return {
            id: f.id,
            name: f.name,
            size: f.size,
            type: f.type,
            path: res.path,
            url: res.path,
            isImage: f.isImage,
          };
        })
      );

      const { error: insertError } = await supabase.from("assignments").insert({
        subject_id: subjectId,
        title: title.trim(),
        description: description.trim(),
        points: parseFloat(points) || 10,
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
        created_by: user.id,
        assignment_type: assignmentType,
        reference_link: referenceLink.trim(),
        attachments: uploadedAttachments,
        is_group: isGroup,
        max_group_size: parseInt(maxGroupSize, 10) || 4,
      });

      if (insertError) {
        setError(insertError.message || "เกิดข้อผิดพลาดในการสร้างงาน");
        setLoading(false);
        return;
      }

      files.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });

      setOpen(false);
      setTitle("");
      setDescription("");
      setReferenceLink("");
      setFiles([]);
      setPoints("10");
      setDueAt("");
      setIsGroup(false);
      setAssignmentType("homework");
      setLoading(false);
      toast({ title: "มอบหมายงานสำเร็จ", description: `สร้างงาน "${title.trim()}" เรียบร้อยแล้ว` });
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/20 gap-1.5 text-xs font-semibold"
        >
          <PlusCircle className="w-4 h-4" />
          <span>สั่งงานใหม่</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl bg-slate-900 border-slate-800 text-slate-100 max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleCreate}>
          <DialogHeader>
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-mono uppercase tracking-wider mb-1">
              <FileText className="w-4 h-4" />
              <span>สร้างงานและมอบหมายการบ้าน</span>
            </div>
            <DialogTitle className="text-xl font-bold text-white">มอบหมายงานใหม่</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              กำหนดรูปแบบชิ้นงาน อัปโหลดเอกสารประกอบ และเกณฑ์การให้คะแนน
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-slate-300">ประเภทชิ้นงานที่ต้องการสั่ง</Label>
              <div className="grid grid-cols-2 gap-2">
                {ASSIGNMENT_TYPES.map((t) => {
                  const Icon = t.icon;
                  const isSelected = assignmentType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setAssignmentType(t.id);
                        if (t.id === "project") setIsGroup(true);
                      }}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-left text-xs transition-all ${isSelected
                          ? `${t.color} border-current ring-1 ring-current font-semibold shadow-sm`
                          : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                        }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title" className="text-xs font-medium text-slate-300">
                หัวข้อ / ชื่องาน *
              </Label>
              <Input
                id="title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น การออกแบบ Wireframe เว็บไซต์ หรือ รายงานทดลอง"
                className="bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-indigo-500 rounded-xl text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description" className="text-xs font-medium text-slate-300">
                รายละเอียดคำสั่ง / ข้อกำหนดชิ้นงาน
              </Label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-y"
                placeholder="อธิบายสิ่งที่ต้องการให้นักเรียนส่ง เช่น เกณฑ์การประเมิน หรือเงื่อนไขชิ้นงาน..."
              />
            </div>

            <div className="space-y-3 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <Label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4 text-indigo-400" />
                  <span>แนบไฟล์เอกสาร / รูปภาพโจทย์ให้นักเรียนดาวน์โหลด</span>
                </span>
                <span className="text-[10px] text-slate-500 font-mono">สูงสุด 10 MB/ไฟล์</span>
              </Label>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="group border border-dashed border-slate-800 hover:border-indigo-500/60 rounded-xl p-4 text-center bg-slate-900/50 hover:bg-indigo-950/20 cursor-pointer transition-all"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <div className="flex items-center justify-center gap-2 text-indigo-400 text-xs font-medium">
                  <UploadCloud className="w-4 h-4" />
                  <span>คลิกเพื่ออัปโหลดใบงาน, สไลด์สรุป, หรือภาพโจทย์</span>
                </div>
              </div>

              {files.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 flex items-center gap-2.5"
                    >
                      {file.isImage && file.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={file.previewUrl}
                          alt={file.name}
                          className="w-9 h-9 rounded-lg object-cover border border-slate-800 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-white truncate font-sans">{file.name}</p>
                        <p className="text-[10px] text-slate-500 font-mono">{formatBytes(file.size)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(file.id)}
                        className="text-slate-500 hover:text-rose-400 p-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="refLink" className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-purple-400" />
                <span>ลิงก์สื่อการสอนภายนอก (Google Drive, Canva, YouTube, เว็บไซต์)</span>
              </Label>
              <Input
                id="refLink"
                type="url"
                value={referenceLink}
                onChange={(e) => setReferenceLink(e.target.value)}
                placeholder="https://..."
                className="bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-purple-500 rounded-xl text-xs font-mono"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-purple-950/20 border border-purple-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="is-group" className="text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer">
                    <Users className="w-4 h-4 text-purple-400" />
                    <span>กำหนดให้เป็นงานกลุ่ม</span>
                  </Label>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    นักเรียนสามารถสร้างกลุ่ม ดึงเพื่อนร่วมทีม และส่งงานร่วมกันได้
                  </p>
                </div>
                <input
                  id="is-group"
                  type="checkbox"
                  checked={isGroup}
                  onChange={(e) => setIsGroup(e.target.checked)}
                  className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                />
              </div>

              {isGroup && (
                <div className="pt-2 border-t border-purple-500/20 flex items-center justify-between gap-4">
                  <Label htmlFor="max-group" className="text-xs text-purple-300">
                    จำนวนสมาชิกสูงสุดต่อกลุ่ม (คน)
                  </Label>
                  <Input
                    id="max-group"
                    type="number"
                    min={2}
                    max={10}
                    value={maxGroupSize}
                    onChange={(e) => setMaxGroupSize(e.target.value)}
                    className="w-24 bg-slate-950 border-purple-500/30 text-white rounded-xl text-xs font-mono h-8 text-center"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="points" className="text-xs font-medium text-slate-300 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>คะแนนเต็ม</span>
                </Label>
                <Input
                  id="points"
                  type="number"
                  min="1"
                  max="1000"
                  step="0.5"
                  required
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="dueAt" className="text-xs font-medium text-slate-300 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                  <span>กำหนดส่ง (วัน/เวลา)</span>
                </Label>
                <Input
                  id="dueAt"
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-white rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
                {error}
              </div>
            )}
          </div>

          <DialogFooter className="flex gap-2 sm:justify-end pt-2 border-t border-slate-800/80">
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
              disabled={loading || !title.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
            >
              {loading ? "กำลังบันทึก..." : "ยืนยันสร้างงาน"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

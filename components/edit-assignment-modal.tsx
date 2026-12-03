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
import { uploadToStorage, deleteFromStorage, MAX_FILE_SIZE_BYTES } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import {
  Edit3,
  Calendar,
  Award,
  Paperclip,
  UploadCloud,
  X,
  FileText,
  Link as LinkIcon,
  Users,
} from "lucide-react";

interface AttachedFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  path?: string;
  url: string;
  isImage: boolean;
  fileObj?: File;
}

interface EditAssignmentModalProps {
  assignmentId: string;
  subjectId: string;
  initialTitle: string;
  initialDescription: string;
  initialPoints: number;
  initialDueAt: string | null;
  initialReferenceLink?: string;
  initialAttachments?: AttachedFileItem[];
  initialIsGroup?: boolean;
  initialMaxGroupSize?: number;
}

function toLocalDatetimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EditAssignmentModal({
  assignmentId,
  subjectId,
  initialTitle,
  initialDescription,
  initialPoints,
  initialDueAt,
  initialReferenceLink = "",
  initialAttachments = [],
  initialIsGroup = false,
  initialMaxGroupSize = 4,
}: EditAssignmentModalProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [referenceLink, setReferenceLink] = useState(initialReferenceLink);
  const [files, setFiles] = useState<AttachedFileItem[]>(initialAttachments);
  const [removedPaths, setRemovedPaths] = useState<string[]>([]);
  const [isGroup, setIsGroup] = useState(initialIsGroup);
  const [maxGroupSize, setMaxGroupSize] = useState(String(initialMaxGroupSize));
  const [points, setPoints] = useState(String(initialPoints));
  const [dueAt, setDueAt] = useState(() => toLocalDatetimeInput(initialDueAt));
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
        url: isImg ? URL.createObjectURL(file) : "",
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
      if (target) {
        if (target.fileObj && target.url.startsWith("blob:")) {
          URL.revokeObjectURL(target.url);
        } else if (target.path) {
          setRemovedPaths((rp) => [...rp, target.path!]);
        }
      }
      return prev.filter((f) => f.id !== id);
    });
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("กรุณาเข้าสู่ระบบก่อนแก้ไขงาน");
        setLoading(false);
        return;
      }

      const uploadedAttachments = await Promise.all(
        files.map(async (f) => {
          if (f.fileObj) {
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
          }
          const storedPath = f.path || f.url;
          return {
            id: f.id,
            name: f.name,
            size: f.size,
            type: f.type,
            path: storedPath,
            url: storedPath,
            isImage: f.isImage,
          };
        })
      );

      const { error: updateError } = await supabase
        .from("assignments")
        .update({
          title: title.trim(),
          description: description.trim(),
          points: parseFloat(points) || 10,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          reference_link: referenceLink.trim(),
          attachments: uploadedAttachments,
          is_group: isGroup,
          max_group_size: parseInt(maxGroupSize, 10) || 4,
          updated_at: new Date().toISOString(),
        })
        .eq("id", assignmentId);

      if (updateError) {
        setError(updateError.message || "เกิดข้อผิดพลาดในการอัปเดตงาน");
        setLoading(false);
        return;
      }

      if (removedPaths.length > 0) {
        await deleteFromStorage(supabase, removedPaths);
        setRemovedPaths([]);
      }

      setOpen(false);
      setLoading(false);
      toast({ title: "บันทึกการแก้ไขแล้ว" });
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "ไม่สามารถบันทึกไฟล์ได้ กรุณาลองใหม่อีกครั้ง");
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl gap-1.5 text-xs font-semibold"
        >
          <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
          <span>แก้ไขงาน / จัดการไฟล์</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl bg-slate-900 border-slate-800 text-slate-100 max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleUpdate}>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-white">แก้ไขข้อมูลงานและเอกสารแนบ</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              ปรับปรุงรายละเอียดคำสั่ง คะแนน กำหนดเวลาส่ง หรืออัปโหลดเอกสารประกอบเพิ่มเติม
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title" className="text-xs font-medium text-slate-300">
                หัวข้อ / ชื่องาน *
              </Label>
              <Input
                id="edit-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="bg-slate-950 border-slate-800 text-white rounded-xl text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-desc" className="text-xs font-medium text-slate-300">
                คำอธิบาย / รายละเอียดคำสั่ง
              </Label>
              <textarea
                id="edit-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500 resize-y"
              />
            </div>

            <div className="space-y-3 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
              <Label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4 text-indigo-400" />
                  <span>ไฟล์เอกสารและรูปภาพที่แนบให้นักเรียน ({files.length} ไฟล์)</span>
                </span>
                <span className="text-[10px] text-slate-500 font-mono">สูงสุด 10 MB/ไฟล์</span>
              </Label>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-slate-800 hover:border-indigo-500/60 rounded-xl p-3 text-center bg-slate-900/50 hover:bg-indigo-950/20 cursor-pointer transition-all"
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
                  <span>คลิกเพื่อแนบไฟล์หรือรูปภาพเพิ่ม</span>
                </div>
              </div>

              {files.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 flex items-center gap-2.5"
                    >
                      {file.isImage && file.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={file.url}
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
              <Label htmlFor="edit-link" className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-purple-400" />
                <span>ลิงก์สื่อการสอนภายนอก (Google Drive, Canva, YouTube)</span>
              </Label>
              <Input
                id="edit-link"
                type="url"
                value={referenceLink}
                onChange={(e) => setReferenceLink(e.target.value)}
                placeholder="https://..."
                className="bg-slate-950 border-slate-800 text-white rounded-xl text-xs font-mono"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-purple-950/20 border border-purple-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="edit-is-group" className="text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer">
                    <Users className="w-4 h-4 text-purple-400" />
                    <span>กำหนดให้เป็นงานกลุ่ม</span>
                  </Label>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    นักเรียนสามารถสร้างกลุ่ม ดึงเพื่อนร่วมทีม และส่งงานร่วมกันได้
                  </p>
                </div>
                <input
                  id="edit-is-group"
                  type="checkbox"
                  checked={isGroup}
                  onChange={(e) => setIsGroup(e.target.checked)}
                  className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                />
              </div>

              {isGroup && (
                <div className="pt-2 border-t border-purple-500/20 flex items-center justify-between gap-4">
                  <Label htmlFor="edit-max-group" className="text-xs text-purple-300">
                    จำนวนสมาชิกสูงสุดต่อกลุ่ม (คน)
                  </Label>
                  <Input
                    id="edit-max-group"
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
                <Label htmlFor="edit-points" className="text-xs font-medium text-slate-300 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>คะแนนเต็ม</span>
                </Label>
                <Input
                  id="edit-points"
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
                <Label htmlFor="edit-due" className="text-xs font-medium text-slate-300 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                  <span>กำหนดส่ง</span>
                </Label>
                <Input
                  id="edit-due"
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
              {loading ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

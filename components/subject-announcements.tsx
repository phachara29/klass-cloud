"use client";

import { useState, useEffect } from "react";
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
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";
import {
  Megaphone,
  Send,
  MessageSquare,
  Trash2,
  CornerDownRight,
  User,
  Sparkles,
} from "lucide-react";

export interface AnnouncementCommentItem {
  id: string;
  announcement_id: string;
  author_id: string;
  body: string;
  created_at: string;
  profiles?: {
    display_name: string;
  } | null;
}

export interface AnnouncementItem {
  id: string;
  subject_id: string;
  author_id: string;
  body: string;
  created_at: string;
  profiles?: {
    display_name: string;
  } | null;
  comments?: AnnouncementCommentItem[];
}

interface SubjectAnnouncementsProps {
  subjectId: string;
  isTeacher: boolean;
  currentUserId: string;
  initialAnnouncements: AnnouncementItem[];
}

export function SubjectAnnouncements({
  subjectId,
  isTeacher,
  currentUserId,
  initialAnnouncements,
}: SubjectAnnouncementsProps) {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(initialAnnouncements);
  const [newBody, setNewBody] = useState("");
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setAnnouncements(initialAnnouncements);
  }, [initialAnnouncements]);

  // ครูโพสต์ประกาศใหม่
  async function handlePostAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!newBody.trim() || !isTeacher) return;

    setLoading(true);
    const { data: newAnn, error } = await supabase
      .from("announcements")
      .insert({
        subject_id: subjectId,
        author_id: currentUserId,
        body: newBody.trim(),
      })
      .select("*, profiles(display_name)")
      .single();

    if (!error && newAnn) {
      setAnnouncements((prev) => [
        {
          ...newAnn,
          comments: [],
        },
        ...prev,
      ]);
      setNewBody("");
    }
    setLoading(false);
    router.refresh();
  }

  // ครูลบประกาศ
  async function confirmDeleteAnnouncement() {
    if (!deleteTargetId) return;
    setLoading(true);
    await supabase.from("announcements").delete().eq("id", deleteTargetId);
    setAnnouncements((prev) => prev.filter((a) => a.id !== deleteTargetId));
    setDeleteTargetId(null);
    setLoading(false);
    router.refresh();
  }

  // ส่งคอมเมนต์ใต้ประกาศ (นักเรียนหรือครู)
  async function handlePostComment(announcementId: string) {
    const text = (commentInputs[announcementId] || "").trim();
    if (!text) return;

    const { data: newCom, error } = await supabase
      .from("announcement_comments")
      .insert({
        announcement_id: announcementId,
        author_id: currentUserId,
        body: text,
      })
      .select("*, profiles(display_name)")
      .single();

    if (!error && newCom) {
      setAnnouncements((prev) =>
        prev.map((a) => {
          if (a.id === announcementId) {
            return {
              ...a,
              comments: [...(a.comments || []), newCom],
            };
          }
          return a;
        })
      );

      setCommentInputs((prev) => ({ ...prev, [announcementId]: "" }));
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Teacher Post Box */}
      {isTeacher && (
        <form
          onSubmit={handlePostAnnouncement}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-3 shadow-lg"
        >
          <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs uppercase tracking-wider font-mono">
            <Megaphone className="w-4 h-4" />
            <span>ประกาศข่าวสารหรือข้อความถึงนักเรียนทุกคน</span>
          </div>

          <textarea
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            rows={3}
            placeholder="พิมพ์ข้อความประกาศ เช่น แจ้งเลื่อนการเรียน, ลิงก์ห้องเรียนพิเศษ หรือคำแนะนำเพิ่มเติม..."
            className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 resize-y font-sans leading-relaxed"
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={loading || !newBody.trim()}
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold gap-1.5 px-4 h-9 shadow-md shadow-indigo-500/20"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{loading ? "กำลังโพสต์..." : "โพสต์ประกาศ"}</span>
            </Button>
          </div>
        </form>
      )}

      {/* Announcements Stream */}
      {announcements.length === 0 ? (
        <div className="border border-dashed border-slate-800 rounded-2xl p-12 text-center bg-slate-900/30">
          <Megaphone className="w-10 h-10 text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-300">ยังไม่มีประกาศข่าวสารในรายวิชานี้</p>
          <p className="text-xs text-slate-500 mt-1">
            {isTeacher
              ? "ครูสามารถพิมพ์ประกาศข่าวสารผ่านกล่องด้านบนเพื่อแจ้งนักเรียนทุกคน"
              : "เมื่อครูโพสต์ประกาศ ข่าวสารจะปรากฏบนกระดานนี้"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => {
            const authorName = item.profiles?.display_name || "อาจารย์ผู้สอน";
            const comments = item.comments || [];

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 shadow-sm"
              >
                {/* Header: Author + Timestamp + Actions */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-xs text-white shadow-sm shrink-0">
                      {authorName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white font-sans">{authorName}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-purple-300">
                          ครูผู้สอน
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {formatDate(item.created_at, true)}
                      </p>
                    </div>
                  </div>

                  {isTeacher && (
                    <button
                      onClick={() => setDeleteTargetId(item.id)}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="ลบประกาศนี้"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Announcement Body */}
                <div className="text-sm text-slate-200 whitespace-pre-wrap font-sans leading-relaxed pl-12">
                  {item.body}
                </div>

                {/* Comments Section */}
                <div className="pt-3 border-t border-slate-800/80 space-y-3 pl-12">
                  {comments.length > 0 && (
                    <div className="space-y-2.5">
                      {comments.map((c) => {
                        const commenterName = c.profiles?.display_name || "ผู้ใช้งาน";
                        return (
                          <div
                            key={c.id}
                            className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-start gap-2.5 text-xs"
                          >
                            <div className="w-6 h-6 rounded-lg bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-300 shrink-0">
                              {commenterName.slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="font-semibold text-white font-sans">{commenterName}</span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {formatDate(c.created_at, true)}
                                </span>
                              </div>
                              <p className="text-slate-300 font-sans leading-relaxed">{c.body}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Comment Input */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={commentInputs[item.id] || ""}
                      onChange={(e) =>
                        setCommentInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handlePostComment(item.id);
                        }
                      }}
                      placeholder="พิมพ์ข้อความตอบกลับหรือคำถาม..."
                      className="flex-1 h-9 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
                    />
                    <Button
                      size="sm"
                      onClick={() => handlePostComment(item.id)}
                      disabled={!commentInputs[item.id]?.trim()}
                      className="h-9 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-semibold shrink-0"
                    >
                      <Send className="w-3 h-3" />
                      <span>ส่ง</span>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!deleteTargetId} onOpenChange={(o) => !o && setDeleteTargetId(null)}>
        <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white">ยืนยันการลบประกาศ</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              คุณต้องการลบประกาศนี้และความคิดเห็นทั้งหมดใต้ประกาศใช่หรือไม่?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={loading}
              onClick={() => setDeleteTargetId(null)}
              className="text-slate-400 hover:text-white text-xs"
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={loading}
              onClick={confirmDeleteAnnouncement}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
            >
              {loading ? "กำลังลบ..." : "ลบประกาศ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare, Send, User, Sparkles, Clock, ShieldCheck, GraduationCap } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface CommentItem {
  id: string;
  submission_id: string;
  author_id: string;
  body: string;
  created_at: string;
  profiles?: {
    display_name: string;
    role: "teacher" | "student";
  };
}

interface SubmissionPrivateCommentsProps {
  submissionId: string;
  currentUserId: string;
  isTeacher: boolean;
  targetName?: string;
}

export function SubmissionPrivateComments({
  submissionId,
  currentUserId,
  isTeacher,
  targetName,
}: SubmissionPrivateCommentsProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  useEffect(() => {
    async function fetchComments() {
      setLoading(true);
      const { data, error: fetchErr } = await supabase
        .from("submission_comments")
        .select(`
          id,
          submission_id,
          author_id,
          body,
          created_at,
          profiles:author_id(display_name, role)
        `)
        .eq("submission_id", submissionId)
        .order("created_at", { ascending: true });

      if (!fetchErr && data) {
        setComments(data as any);
      }
      setLoading(false);
    }

    fetchComments();

    // Realtime Subscription
    const channel = supabase
      .channel(`submission_comments_${submissionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "submission_comments",
          filter: `submission_id=eq.${submissionId}`,
        },
        async (payload) => {
          // ดึง profile ของผู้โพสต์เพื่อให้แสดงชื่อและบทบาทได้ทันที
          const { data: authorProfile } = await supabase
            .from("profiles")
            .select("display_name, role")
            .eq("id", payload.new.author_id)
            .single();

          const fullComment: CommentItem = {
            ...(payload.new as any),
            profiles: authorProfile || undefined,
          };

          setComments((prev) => {
            if (prev.some((c) => c.id === fullComment.id)) return prev;
            return [...prev, fullComment];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [submissionId, supabase]);

  useEffect(() => {
    // เลื่อนลงไปที่ข้อความล่าสุดอัตโนมัติ
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim() || sending) return;

    setSending(true);
    setError("");

    const text = newComment.trim();

    const { data: inserted, error: insertErr } = await supabase
      .from("submission_comments")
      .insert({
        submission_id: submissionId,
        author_id: currentUserId,
        body: text,
      })
      .select(`
        id,
        submission_id,
        author_id,
        body,
        created_at,
        profiles:author_id(display_name, role)
      `)
      .single();

    if (insertErr) {
      setError("ไม่สามารถส่งข้อความได้: " + insertErr.message);
      setSending(false);
      return;
    }

    if (inserted) {
      setComments((prev) => {
        if (prev.some((c) => c.id === inserted.id)) return prev;
        return [...prev, inserted as any];
      });
    }

    setNewComment("");
    setSending(false);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <span>ความคิดเห็นส่วนตัว</span>
              {targetName && (
                <span className="text-xs font-normal text-slate-400">
                  (สนทนาระหว่างคุณกับ {targetName})
                </span>
              )}
            </h4>
            <p className="text-[11px] text-slate-400">
              ข้อความในส่วนนี้จะเห็นเฉพาะคุณและ{isTeacher ? "นักเรียนเจ้าของงาน" : "อาจารย์ผู้สอน"}เท่านั้น
            </p>
          </div>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700/60">
          {comments.length} ข้อความ
        </span>
      </div>

      {/* Messages Thread Container */}
      <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500 font-mono">
            กำลังโหลดบทสนทนา...
          </div>
        ) : comments.length === 0 ? (
          <div className="py-8 text-center space-y-1.5 bg-slate-950/40 rounded-xl border border-dashed border-slate-800/80">
            <MessageSquare className="w-6 h-6 text-slate-600 mx-auto" />
            <p className="text-xs font-medium text-slate-400">ยังไม่มีความคิดเห็นส่วนตัว</p>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
              {isTeacher
                ? "คุณสามารถพิมพ์ข้อเสนอแนะเพิ่มเติมหรือซักถามนักเรียนได้ที่นี่"
                : "พิมพ์ข้อสงสัยหรือปรึกษาอาจารย์เกี่ยวกับชิ้นงานนี้ได้โดยตรง"}
            </p>
          </div>
        ) : (
          comments.map((c) => {
            const isMe = c.author_id === currentUserId;
            const authorRole = c.profiles?.role || "student";
            const authorIsTeacher = authorRole === "teacher";

            return (
              <div
                key={c.id}
                className={`flex gap-3 text-xs ${isMe ? "justify-end" : "justify-start"}`}
              >
                {!isMe && (
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 text-white shadow-sm ${
                      authorIsTeacher
                        ? "bg-gradient-to-tr from-purple-600 to-indigo-600"
                        : "bg-slate-700"
                    }`}
                  >
                    {authorIsTeacher ? (
                      <GraduationCap className="w-3.5 h-3.5 text-white" />
                    ) : (
                      c.profiles?.display_name?.slice(0, 2).toUpperCase() || "นร"
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[80%] rounded-2xl p-3.5 space-y-1.5 shadow-sm border ${
                    isMe
                      ? "bg-indigo-600 text-white border-indigo-500/40"
                      : "bg-slate-950 text-slate-200 border-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[10px] font-mono opacity-80">
                    <span className="font-semibold flex items-center gap-1">
                      {isMe ? "คุณ" : c.profiles?.display_name || "ผู้ใช้"}
                      {authorIsTeacher && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/30 text-purple-200 text-[9px] font-bold">
                          ครูผู้สอน
                        </span>
                      )}
                    </span>
                    <span>{formatDate(c.created_at, true)}</span>
                  </div>
                  <p className="text-xs font-sans leading-relaxed whitespace-pre-wrap break-words">
                    {c.body}
                  </p>
                </div>

                {isMe && (
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-[10px] shrink-0 text-white shadow-sm">
                    คุณ
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <form onSubmit={handleSend} className="space-y-2 pt-2 border-t border-slate-800/80">
        {error && (
          <div className="text-xs text-rose-400 p-2 rounded-lg bg-rose-950/40 border border-rose-800/60">
            {error}
          </div>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={
              isTeacher
                ? "พิมพ์ความคิดเห็นหรือคำแนะนำถึงนักเรียน..."
                : "พิมพ์ข้อสงสัยหรือข้อความถึงอาจารย์..."
            }
            rows={2}
            className="bg-slate-950 border-slate-800 text-white placeholder:text-slate-500 rounded-xl text-xs resize-none focus:border-indigo-500"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
          />
          <Button
            type="submit"
            disabled={sending || !newComment.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl h-10 px-3.5 shadow-md shadow-indigo-600/25 shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}

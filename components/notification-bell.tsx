"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import {
  Bell,
  CheckCheck,
  Trash2,
  BookOpen,
  ClipboardList,
  Award,
  Sparkles,
  ExternalLink,
} from "lucide-react";

export interface NotificationItem {
  id: string;
  user_id: string;
  subject_id: string | null;
  text: string;
  link: string;
  read_at: string | null;
  created_at: string;
}

interface NotificationBellProps {
  currentUserId: string;
}

export function NotificationBell({ currentUserId }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const fetchNotifications = useCallback(async () => {
    if (!currentUserId) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", currentUserId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (data) {
      setNotifications(data as NotificationItem[]);
    }
  }, [currentUserId, supabase]);

  useEffect(() => {
    fetchNotifications();

    // ฟัง Realtime อัปเดตแจ้งเตือนอัตโนมัติ
    const channel = supabase
      .channel(`notifications:${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${currentUserId}`,
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, fetchNotifications, supabase]);

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  async function markAllAsRead() {
    setLoading(true);
    const now = new Date().toISOString();
    await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", currentUserId)
      .is("read_at", null);

    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || now })));
    setLoading(false);
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.read_at) {
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", item.id);

      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n))
      );
    }

    setOpen(false);

    if (item.link) {
      router.push(item.link);
    }
  }

  async function deleteNotification(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    await supabase.from("notifications").delete().eq("id", id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }

  function getNotificationIcon(text: string) {
    if (text.includes("คะแนน") || text.includes("ตรวจแล้ว")) {
      return <Award className="w-4 h-4 text-emerald-400 shrink-0" />;
    }
    if (text.includes("งานใหม่") || text.includes("มอบหมาย")) {
      return <ClipboardList className="w-4 h-4 text-indigo-400 shrink-0" />;
    }
    if (text.includes("ส่งงาน") || text.includes("การบ้าน")) {
      return <BookOpen className="w-4 h-4 text-purple-400 shrink-0" />;
    }
    return <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative p-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus:outline-none"
          title="การแจ้งเตือน"
          aria-label="การแจ้งเตือน"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono flex items-center justify-center shadow-lg shadow-rose-500/50 animate-pulse">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-80 sm:w-96 p-0 bg-slate-900 border-slate-800 text-slate-100 shadow-2xl rounded-2xl overflow-hidden z-50"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 backdrop-blur">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-400" />
            <span className="font-bold text-sm text-white">การแจ้งเตือน</span>
            {unreadCount > 0 && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {unreadCount} ใหม่
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={markAllAsRead}
              className="h-7 px-2 text-xs text-indigo-300 hover:text-white hover:bg-indigo-950/40 rounded-lg gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>อ่านทั้งหมด</span>
            </Button>
          )}
        </div>

        {/* Notifications List */}
        <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-800/60">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-600 opacity-50" />
              <p className="text-xs">ยังไม่มีการแจ้งเตือนในขณะนี้</p>
            </div>
          ) : (
            notifications.map((item) => {
              const isUnread = !item.read_at;
              return (
                <div
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer group ${
                    isUnread
                      ? "bg-slate-800/70 hover:bg-slate-800"
                      : "bg-slate-900/40 hover:bg-slate-800/40 opacity-80 hover:opacity-100"
                  }`}
                >
                  <div className="mt-0.5 p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 shrink-0">
                    {getNotificationIcon(item.text)}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className={`text-xs leading-relaxed font-sans ${isUnread ? "text-white font-medium" : "text-slate-300"}`}>
                      {item.text}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                      <span>{formatDate(item.created_at, true)}</span>
                      {isUnread && (
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 inline-block" />
                      )}
                    </div>
                  </div>

                  <button
                    onClick={(e) => deleteNotification(e, item.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0"
                    title="ลบการแจ้งเตือน"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

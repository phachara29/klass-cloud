"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

interface Profile {
  id: string;
  role: "teacher" | "student";
  display_name: string;
  created_at: string;
}

interface AdminUsersTableProps {
  initialProfiles: Profile[];
  currentUserId: string;
}

export function AdminUsersTable({ initialProfiles, currentUserId }: AdminUsersTableProps) {
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const router = useRouter();
  const supabase = createClient();

  async function toggleRole(profile: Profile) {
    const newRole = profile.role === "teacher" ? "student" : "teacher";
    setUpdatingId(profile.id);
    setMessage(null);

    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", profile.id);

    if (error) {
      setMessage({ text: `เปลี่ยนสิทธิ์ไม่สำเร็จ: ${error.message}`, type: "error" });
      setUpdatingId(null);
      return;
    }

    setProfiles((prev) =>
      prev.map((p) => (p.id === profile.id ? { ...p, role: newRole } : p))
    );
    setMessage({
      text: `เปลี่ยนสิทธิ์ของ "${profile.display_name}" เป็น ${newRole === "teacher" ? "ครู" : "นักเรียน"} เรียบร้อยแล้ว`,
      type: "success",
    });
    setUpdatingId(null);
    router.refresh();
  }

  const filteredProfiles = profiles.filter((p) =>
    p.display_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อผู้ใช้..."
          className="max-w-sm w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <div className="text-sm text-muted-foreground">
          ทั้งหมด {filteredProfiles.length} คน
        </div>
      </div>

      {message && (
        <div
          className={`p-3 rounded-md text-sm ${
            message.type === "success"
              ? "bg-green-50 border border-green-200 text-green-800"
              : "bg-red-50 border border-red-200 text-red-800"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-700 font-semibold border-b">
            <tr>
              <th className="px-4 py-3">ชื่อ-นามสกุล / Display Name</th>
              <th className="px-4 py-3">บทบาทปัจจุบัน (Role)</th>
              <th className="px-4 py-3">วันที่สร้างบัญชี</th>
              <th className="px-4 py-3 text-right">การจัดการสิทธิ์</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredProfiles.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                  ไม่พบรายชื่อผู้ใช้
                </td>
              </tr>
            ) : (
              filteredProfiles.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-xs">
                        {p.display_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div>{p.display_name}</div>
                        {p.id === currentUserId && (
                          <span className="text-xs text-blue-600 font-medium">(บัญชีของคุณ)</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {p.role === "teacher" ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
                        👨‍🏫 ครู (Teacher)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                        🎒 นักเรียน (Student)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDate(p.created_at, true)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant={p.role === "teacher" ? "outline" : "default"}
                      disabled={updatingId === p.id}
                      onClick={() => toggleRole(p)}
                    >
                      {updatingId === p.id
                        ? "กำลังบันทึก..."
                        : p.role === "teacher"
                        ? "เปลี่ยนเป็นนักเรียน"
                        : "ตั้งเป็นครู"}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

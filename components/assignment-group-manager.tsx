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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Users,
  UserPlus,
  Crown,
  LogOut,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
} from "lucide-react";

export interface GroupMemberItem {
  student_id: string;
  joined_at: string;
  profiles: {
    display_name: string;
  } | null;
}

export interface GroupItem {
  id: string;
  assignment_id: string;
  name: string;
  leader_id: string;
  created_at: string;
  members: GroupMemberItem[];
}

export interface ClassmateItem {
  student_id: string;
  display_name: string;
}

interface AssignmentGroupManagerProps {
  assignmentId: string;
  maxGroupSize: number;
  currentUserId: string;
  isTeacher: boolean;
  initialGroups: GroupItem[];
  availableClassmates: ClassmateItem[];
}

export function AssignmentGroupManager({
  assignmentId,
  maxGroupSize,
  currentUserId,
  isTeacher,
  initialGroups,
  availableClassmates,
}: AssignmentGroupManagerProps) {
  const [groups, setGroups] = useState<GroupItem[]>(initialGroups);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [leaveGroupId, setLeaveGroupId] = useState<string | null>(null);
  const [selectedStudentToInvite, setSelectedStudentToInvite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setGroups(initialGroups);
  }, [initialGroups]);

  // หากลุ่มที่นักเรียนปัจจุบันสังกัดอยู่
  const myGroup = groups.find((g) =>
    g.members.some((m) => m.student_id === currentUserId)
  );

  const isLeader = myGroup?.leader_id === currentUserId;

  // นักเรียนในวิชาที่ยังไม่มีกลุ่ม
  const membersInAnyGroup = new Set(
    groups.flatMap((g) => g.members.map((m) => m.student_id))
  );
  const unassignedClassmates = availableClassmates.filter(
    (c) => !membersInAnyGroup.has(c.student_id) && c.student_id !== currentUserId
  );

  // 1) สร้างกลุ่มใหม่
  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    setLoading(true);
    setError("");

    const { error: rpcErr } = await supabase.rpc("create_assignment_group", {
      p_assignment_id: assignmentId,
      p_name: newGroupName.trim(),
    });

    if (rpcErr) {
      setError(rpcErr.message || "เกิดข้อผิดพลาดในการสร้างกลุ่ม");
      setLoading(false);
      return;
    }

    setCreateModalOpen(false);
    setNewGroupName("");
    setLoading(false);
    router.refresh();
  }

  // 2) ขอเข้าร่วมกลุ่ม
  async function handleJoinGroup(groupId: string) {
    setLoading(true);
    setError("");

    const { error: rpcErr } = await supabase.rpc("join_assignment_group", {
      p_group_id: groupId,
    });

    if (rpcErr) {
      setError(rpcErr.message || "ไม่สามารถเข้าร่วมกลุ่มนี้ได้");
      setLoading(false);
      return;
    }

    setLoading(false);
    router.refresh();
  }

  // 3) ออกจากกลุ่ม
  async function confirmLeaveGroup() {
    if (!leaveGroupId) return;

    setLoading(true);
    setError("");

    const { error: rpcErr } = await supabase.rpc("leave_assignment_group", {
      p_group_id: leaveGroupId,
    });

    if (rpcErr) {
      setError(rpcErr.message || "ไม่สามารถออกจากกลุ่มได้");
      setLoading(false);
      return;
    }

    setLeaveGroupId(null);
    setLoading(false);
    router.refresh();
  }

  // 4) หัวหน้าดึงเพื่อนเข้ากลุ่ม
  async function handleInviteStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!myGroup || !selectedStudentToInvite) return;

    setLoading(true);
    setError("");

    const { error: rpcErr } = await supabase.rpc("add_member_to_group", {
      p_group_id: myGroup.id,
      p_student_id: selectedStudentToInvite,
    });

    if (rpcErr) {
      setError(rpcErr.message || "เกิดข้อผิดพลาดในการดึงเพื่อนเข้ากลุ่ม");
      setLoading(false);
      return;
    }

    setInviteModalOpen(false);
    setSelectedStudentToInvite("");
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-purple-400" />
            <span>การทำงานกลุ่ม (กลุ่มละไม่เกิน {maxGroupSize} คน)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isTeacher
              ? `งานชิ้นนี้กำหนดให้ทำงานร่วมกัน กลุ่มละไม่เกิน ${maxGroupSize} คน`
              : myGroup
                ? `คุณอยู่ในกลุ่ม "${myGroup.name}" สามารถช่วยกันส่งงานได้ในนามกลุ่ม`
                : `สร้างกลุ่มใหม่เพื่อเป็นหัวหน้า หรือกดขอเข้าร่วมกลุ่มของเพื่อนด้านล่าง`}
          </p>
        </div>

        {!isTeacher && !myGroup && (
          <Button
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-md shadow-purple-500/20 text-xs font-semibold gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>สร้างกลุ่มใหม่</span>
          </Button>
        )}
      </div>

      {error && (
        <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* กรณีนักเรียนมีกลุ่มแล้ว: แสดงการ์ดกลุ่มของตนเอง */}
      {!isTeacher && myGroup && (
        <div className="rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-950/30 via-slate-900/90 to-slate-900 p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-500/20 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300 font-bold text-lg">
                👥
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white font-sans">{myGroup.name}</h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-300">
                    กลุ่มของคุณ
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  สมาชิก: {myGroup.members.length} / {maxGroupSize} คน
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isLeader && myGroup.members.length < maxGroupSize && unassignedClassmates.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setInviteModalOpen(true)}
                  className="rounded-xl border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 text-xs gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>เชิญเพื่อนเข้ากลุ่ม</span>
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setLeaveGroupId(myGroup.id)}
                disabled={loading}
                className="rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 text-xs gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ออกจากกลุ่ม</span>
              </Button>
            </div>
          </div>

          {/* รายชื่อสมาชิกในกลุ่มของฉัน */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {myGroup.members.map((m) => {
              const isGroupLeader = m.student_id === myGroup.leader_id;
              const isMe = m.student_id === currentUserId;
              const name = m.profiles?.display_name || "นักเรียน";
              return (
                <div
                  key={m.student_id}
                  className={`rounded-xl border p-3 flex items-center gap-3 ${isMe
                      ? "border-purple-500/40 bg-purple-950/20"
                      : "border-slate-800 bg-slate-950"
                    }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center font-bold text-xs text-purple-300 shrink-0">
                    {name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate font-sans flex items-center gap-1.5">
                      <span>{name}</span>
                      {isMe && <span className="text-[10px] text-purple-400 font-mono">(คุณ)</span>}
                    </p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1">
                      {isGroupLeader ? (
                        <span className="text-amber-400 flex items-center gap-1">
                          <Crown className="w-3 h-3" /> หัวหน้ากลุ่ม
                        </span>
                      ) : (
                        <span>สมาชิก</span>
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* รายการกลุ่มทั้งหมดในงานชิ้นนี้ */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-300 flex items-center justify-between">
          <span>กลุ่มทั้งหมดในชิ้นงานนี้ ({groups.length} กลุ่ม)</span>
          <span className="text-xs text-slate-500 font-mono">
            {unassignedClassmates.length} คนยังไม่มีกลุ่ม
          </span>
        </h3>

        {groups.length === 0 ? (
          <div className="border border-dashed border-slate-800 rounded-2xl p-8 text-center bg-slate-900/40">
            <Users className="w-10 h-10 text-slate-500 mx-auto mb-2" />
            <p className="text-sm text-slate-300">ยังไม่มีใครสร้างกลุ่มสำหรับงานชิ้นนี้</p>
            {!isTeacher && (
              <p className="text-xs text-slate-500 mt-1">
                คลิกปุ่ม &quot;สร้างกลุ่มใหม่&quot; เพื่อเป็นหัวหน้ากลุ่มแรก
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.map((group) => {
              const isFull = group.members.length >= maxGroupSize;
              const isMyGrp = group.id === myGroup?.id;
              return (
                <div
                  key={group.id}
                  className={`rounded-2xl border p-5 space-y-3 transition-all ${isMyGrp
                      ? "border-purple-500/40 bg-purple-950/20 ring-1 ring-purple-500/30"
                      : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                    }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-white font-sans flex items-center gap-2">
                        <span>{group.name}</span>
                        {isMyGrp && (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300">
                            กลุ่มของคุณ
                          </span>
                        )}
                      </h4>
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                        สมาชิก: {group.members.length} / {maxGroupSize} คน
                        {isFull && <span className="text-rose-400 ml-2">(เต็มแล้ว)</span>}
                      </p>
                    </div>

                    {!isTeacher && !myGroup && (
                      <Button
                        size="sm"
                        disabled={isFull || loading}
                        onClick={() => handleJoinGroup(group.id)}
                        className={`rounded-xl text-xs font-semibold ${isFull
                            ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                            : "bg-purple-600 hover:bg-purple-500 text-white shadow-sm"
                          }`}
                      >
                        {isFull ? "กลุ่มเต็ม" : "ขอเข้ากลุ่มนี้"}
                      </Button>
                    )}
                  </div>

                  {/* สมาชิกในกลุ่ม */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {group.members.map((m) => {
                      const isLeaderMember = m.student_id === group.leader_id;
                      const name = m.profiles?.display_name || "นักเรียน";
                      return (
                        <span
                          key={m.student_id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300"
                        >
                          {isLeaderMember && <Crown className="w-3 h-3 text-amber-400" />}
                          <span className="truncate max-w-[120px]">{name}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal สร้างกลุ่มใหม่ */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <form onSubmit={handleCreateGroup}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-white">
                สร้างกลุ่มงานใหม่
              </DialogTitle>
              <DialogDescription className="text-slate-400 text-xs">
                ตั้งชื่อกลุ่มของคุณ คุณจะเป็นผู้สร้างกลุ่มและสามารถเชิญสมาชิกในรายวิชาเข้าร่วมกลุ่มได้
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-2">
              <Label htmlFor="grp-name" className="text-xs font-medium text-slate-300">
                ชื่อกลุ่ม *
              </Label>
              <Input
                id="grp-name"
                required
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="เช่น กลุ่มที่ 1 หรือ โครงงานระบบอัตโนมัติ"
                className="bg-slate-950 border-slate-800 text-white rounded-xl text-sm"
              />
            </div>

            <DialogFooter className="flex gap-2 sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={loading || !newGroupName.trim()}
                className="bg-purple-600 hover:bg-purple-500 text-white font-medium"
              >
                {loading ? "กำลังสร้าง..." : "สร้างกลุ่ม"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal ดึงเพื่อนเข้ากลุ่ม */}
      <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
        <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <form onSubmit={handleInviteStudent}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-white">
                เชิญเพื่อนร่วมชั้นเข้ากลุ่ม
              </DialogTitle>
              <DialogDescription className="text-slate-400 text-xs">
                เลือกเพื่อนในรายวิชาที่ยังไม่มีกลุ่มเพื่อเพิ่มเข้ากลุ่ม &ldquo;{myGroup?.name}&rdquo;
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-2">
              <Label htmlFor="invite-student" className="text-xs font-medium text-slate-300">
                เลือกเพื่อนที่ต้องการเชิญเข้ากลุ่ม
              </Label>
              {unassignedClassmates.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  เพื่อนทุกคนในชั้นเรียนมีกลุ่มครบหมดแล้ว
                </p>
              ) : (
                <select
                  id="invite-student"
                  required
                  value={selectedStudentToInvite}
                  onChange={(e) => setSelectedStudentToInvite(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-purple-500"
                >
                  <option value="">-- เลือกเพื่อนร่วมชั้น --</option>
                  {unassignedClassmates.map((c) => (
                    <option key={c.student_id} value={c.student_id}>
                      {c.display_name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <DialogFooter className="flex gap-2 sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setInviteModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={loading || !selectedStudentToInvite}
                className="bg-purple-600 hover:bg-purple-500 text-white font-medium"
              >
                {loading ? "กำลังเพิ่ม..." : "เพิ่มเข้ากลุ่ม"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal ยืนยันออกจากกลุ่ม */}
      <Dialog open={!!leaveGroupId} onOpenChange={(o) => !o && setLeaveGroupId(null)}>
        <DialogContent className="sm:max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white">ยืนยันการออกจากกลุ่ม</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              คุณต้องการออกจากกลุ่ม &ldquo;{myGroup?.name}&rdquo; ใช่หรือไม่? หากเป็นสมาชิกคนสุดท้าย กลุ่มนี้จะถูกลบอัตโนมัติ
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={loading}
              onClick={() => setLeaveGroupId(null)}
              className="text-slate-400 hover:text-white text-xs"
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={loading}
              onClick={confirmLeaveGroup}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
            >
              {loading ? "กำลังออก..." : "ยืนยันออกจากกลุ่ม"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GraduationCap, Sparkles, User, BookOpen, KeyRound, Mail, CheckCircle2 } from "lucide-react";

export default function LoginPage() {
  const [tab, setTab] = useState<"login" | "signup">("login");

  // Login State
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Sign Up State
  const [displayName, setDisplayName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<"student" | "teacher">("student");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const router = useRouter();
  const supabase = createClient();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccessMsg("");

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });

    if (signInErr) {
      setError(
        signInErr.message === "Invalid login credentials"
          ? "อีเมลหรือรหัสผ่านไม่ถูกต้อง"
          : signInErr.message === "Email not confirmed"
          ? "บัญชีนี้ยังไม่ได้รับการยืนยันในระบบ กรุณาปิด 'Confirm email' ใน Supabase Authentication"
          : signInErr.message
      );
      setLoading(false);
      return;
    }

    router.push("/home");
    router.refresh();
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!displayName.trim()) {
      setError("กรุณากรอกชื่อ-นามสกุล");
      return;
    }
    if (signupPassword.length < 6) {
      setError("รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (signupPassword !== confirmPassword) {
      setError("รหัสผ่านยืนยันไม่ตรงกัน");
      return;
    }

    setLoading(true);
    const cleanEmail = signupEmail.trim().toLowerCase();

    const { data, error: signUpErr } = await supabase.auth.signUp({
      email: cleanEmail,
      password: signupPassword,
      options: {
        data: {
          display_name: displayName.trim(),
          role,
        },
      },
    });

    if (signUpErr) {
      setError(
        signUpErr.message?.toLowerCase().includes("rate limit")
          ? "ส่งคำขอสมัครถี่เกินกำหนด กรุณาปิด 'Confirm email' ใน Supabase Dashboard เพื่อสมัครได้ไม่จำกัด"
          : signUpErr.message || "ไม่สามารถสร้างบัญชีได้ กรุณาลองใหม่อีกครั้ง"
      );
      setLoading(false);
      return;
    }

    if (data?.session) {
      router.push("/home");
      router.refresh();
      return;
    }

    // หาก Supabase ยังไม่ได้คืน session ทันที ให้ลอง sign in ทันที (รองรับระบบที่เปิด auto-confirm trigger)
    const { error: autoLoginErr } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: signupPassword,
    });

    if (!autoLoginErr) {
      router.push("/home");
      router.refresh();
      return;
    }

    setLoading(false);
    setTab("login");
    setLoginEmail(cleanEmail);
    setSignupPassword("");
    setConfirmPassword("");
    setError("สร้างบัญชีแล้ว แต่ Supabase ยังเปิด Confirm email อยู่ กรุณาปิด 'Confirm email' ใน Supabase Dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Decorative Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-[300px] h-[300px] bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10 animate-fade-in">
        {/* Logo and Brand */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ระบบห้องเรียนออนไลน์</span>
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 p-0.5 shadow-lg shadow-indigo-500/25">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-indigo-400" />
              </div>
            </div>
            <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
              KLASS <span className="text-indigo-400">CLOUD</span>
            </h1>
          </div>
          <p className="text-slate-400 text-xs">
            ส่งงาน ตรวจการบ้าน ทำงานกลุ่ม และจัดการห้องเรียนครบวงจร
          </p>
        </div>

        {/* Auth Card */}
        <Card className="border border-slate-800 bg-slate-900/90 backdrop-blur-xl shadow-2xl rounded-3xl overflow-hidden">
          {/* Tab Selector */}
          <div className="grid grid-cols-2 p-1.5 bg-slate-950/60 border-b border-slate-800/80 m-4 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError("");
                setSuccessMsg("");
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                tab === "login"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              เข้าสู่ระบบ
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("signup");
                setError("");
                setSuccessMsg("");
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                tab === "signup"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              สร้างบัญชีใหม่
            </button>
          </div>

          <CardContent className="px-6 pb-6 pt-2">
            {error && (
              <div className="mb-4 p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            {tab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-xs text-slate-300 font-medium">
                    อีเมล
                  </Label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                      placeholder="name@gmail.com หรือ name@hotmail.com"
                      className="bg-slate-950 border-slate-800 text-white pl-10 rounded-xl text-xs h-10 focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-pwd" className="text-xs text-slate-300 font-medium">
                    รหัสผ่าน
                  </Label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      id="login-pwd"
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="bg-slate-950 border-slate-800 text-white pl-10 rounded-xl text-xs h-10 focus:border-indigo-500"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl h-10 text-xs shadow-lg shadow-indigo-600/25 transition-all mt-2"
                >
                  {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSignUp} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="signup-name" className="text-xs text-slate-300 font-medium">
                    ชื่อ - นามสกุล *
                  </Label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      id="signup-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      required
                      placeholder="เช่น สมชาย ใจดี"
                      className="bg-slate-950 border-slate-800 text-white pl-10 rounded-xl text-xs h-10 focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300 font-medium">บทบาทในระบบ *</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole("student")}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        role === "student"
                          ? "bg-indigo-600/20 border-indigo-500/60 text-white shadow-sm"
                          : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-xs text-indigo-300 mb-0.5">
                        <GraduationCap className="w-4 h-4 text-indigo-400" />
                        <span>นักเรียน</span>
                      </div>
                      <p className="text-[10px] text-slate-400">ส่งงาน เข้าร่วมกลุ่ม ตรวจสอบคะแนน</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole("teacher")}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        role === "teacher"
                          ? "bg-purple-600/20 border-purple-500/60 text-white shadow-sm"
                          : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-xs text-purple-300 mb-0.5">
                        <BookOpen className="w-4 h-4 text-purple-400" />
                        <span>ครูผู้สอน</span>
                      </div>
                      <p className="text-[10px] text-slate-400">สร้างวิชา สั่งงาน ตรวจการบ้าน</p>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-email" className="text-xs text-slate-300 font-medium">
                    อีเมล *
                  </Label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      id="signup-email"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                      placeholder="name@gmail.com หรือ name@hotmail.com"
                      className="bg-slate-950 border-slate-800 text-white pl-10 rounded-xl text-xs h-10 focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-pwd" className="text-xs text-slate-300 font-medium">
                      รหัสผ่าน *
                    </Label>
                    <Input
                      id="signup-pwd"
                      type="password"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                      placeholder="ขั้นต่ำ 6 ตัว"
                      className="bg-slate-950 border-slate-800 text-white rounded-xl text-xs h-10 focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="signup-confirm-pwd" className="text-xs text-slate-300 font-medium">
                      ยืนยันรหัสผ่าน *
                    </Label>
                    <Input
                      id="signup-confirm-pwd"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="bg-slate-950 border-slate-800 text-white rounded-xl text-xs h-10 focus:border-indigo-500"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl h-10 text-xs shadow-lg shadow-indigo-600/25 transition-all mt-2"
                >
                  {loading ? "กำลังสร้างบัญชี..." : "สร้างบัญชีและเริ่มใช้งาน"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-[11px] text-slate-500 font-mono">
          Klass Cloud LMS • Learning Management System
        </p>
      </div>
    </div>
  );
}

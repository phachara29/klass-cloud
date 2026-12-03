export default function AssignmentLoading() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-start">
      {/* Top Ambient Glow */}
      <div className="fixed top-0 left-0 right-0 h-[2.5px] z-[9999] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 animate-pulse" />

      {/* Nav Skeleton */}
      <div className="border-b border-slate-800/80 bg-slate-900/60 h-20 px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-36 h-8 rounded-xl bg-slate-800 animate-pulse" />
          <div className="h-4 w-px bg-slate-800" />
          <div className="w-40 h-5 rounded-md bg-slate-800 animate-pulse" />
        </div>
      </div>

      <main className="container mx-auto px-6 py-10 max-w-4xl space-y-8 animate-pulse">
        {/* Assignment Hero Card Skeleton */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-24 h-6 rounded-full bg-slate-800" />
                <div className="w-20 h-6 rounded-full bg-slate-800" />
              </div>
              <div className="w-72 h-8 rounded-xl bg-slate-800" />
            </div>
            <div className="w-32 h-14 rounded-2xl bg-slate-800" />
          </div>
          <div className="h-10 w-full rounded-xl bg-slate-950/80" />
          <div className="h-28 w-full rounded-2xl bg-slate-950/60" />
        </div>

        {/* Submission Box Skeleton */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="w-36 h-6 rounded-lg bg-slate-800" />
            <div className="w-28 h-4 rounded bg-slate-800/60" />
          </div>
          <div className="h-32 w-full rounded-2xl bg-slate-950/40" />
          <div className="h-12 w-full rounded-2xl bg-slate-800" />
        </div>
      </main>
    </div>
  );
}

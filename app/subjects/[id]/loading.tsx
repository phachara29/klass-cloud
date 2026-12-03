export default function SubjectLoading() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-start">
      {/* Top Ambient Glow */}
      <div className="fixed top-0 left-0 right-0 h-[2.5px] z-[9999] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 animate-pulse" />

      {/* Nav Skeleton */}
      <div className="border-b border-slate-800/80 bg-slate-900/60 h-20 px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-28 h-8 rounded-xl bg-slate-800 animate-pulse" />
          <div className="h-4 w-px bg-slate-800" />
          <div className="w-48 h-5 rounded-md bg-slate-800 animate-pulse" />
        </div>
        <div className="w-24 h-9 rounded-xl bg-slate-800 animate-pulse" />
      </div>

      <main className="container mx-auto px-6 py-10 max-w-6xl space-y-10 animate-pulse">
        {/* Subject Header Banner Skeleton */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 md:p-10 space-y-4">
          <div className="w-36 h-6 rounded-full bg-slate-800" />
          <div className="w-80 h-9 rounded-xl bg-slate-800" />
          <div className="w-96 max-w-full h-4 rounded-md bg-slate-800/60" />
          <div className="flex items-center gap-4 pt-2">
            <div className="w-40 h-8 rounded-lg bg-slate-800" />
          </div>
        </div>

        {/* Assignments List Skeleton */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="w-48 h-7 rounded-lg bg-slate-800" />
            <div className="w-28 h-8 rounded-xl bg-indigo-600/30" />
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="w-64 h-5 rounded-md bg-slate-800" />
                  <div className="w-96 max-w-full h-3 rounded-md bg-slate-800/50" />
                </div>
                <div className="w-32 h-6 rounded-lg bg-slate-800" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

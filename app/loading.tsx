export default function RootLoading() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-start">
      {/* Top Ambient Glow */}
      <div className="fixed top-0 left-0 right-0 h-[2.5px] z-[9999] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 animate-pulse" />

      {/* Nav Skeleton */}
      <div className="border-b border-slate-800/80 bg-slate-900/60 h-20 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-slate-800 animate-pulse" />
          <div className="space-y-1.5">
            <div className="w-24 h-5 rounded-md bg-slate-800 animate-pulse" />
            <div className="w-36 h-3 rounded-md bg-slate-800/80 animate-pulse" />
          </div>
        </div>
        <div className="w-32 h-9 rounded-full bg-slate-800 animate-pulse" />
      </div>

      <div className="container mx-auto px-6 py-10 max-w-7xl space-y-10">
        {/* Hero Banner Skeleton */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 md:p-10 space-y-4 animate-pulse">
          <div className="w-48 h-6 rounded-full bg-slate-800" />
          <div className="w-80 h-10 rounded-xl bg-slate-800" />
          <div className="w-96 max-w-full h-4 rounded-md bg-slate-800/60" />
          <div className="pt-2 flex items-center gap-3">
            <div className="w-36 h-10 rounded-xl bg-indigo-600/30" />
            <div className="w-28 h-4 rounded-md bg-slate-800/60" />
          </div>
        </div>

        {/* Cards Grid Skeleton */}
        <div className="space-y-4">
          <div className="w-40 h-7 rounded-lg bg-slate-800 animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 h-56 flex flex-col justify-between animate-pulse"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="w-12 h-12 rounded-xl bg-slate-800" />
                    <div className="w-20 h-6 rounded-lg bg-slate-800" />
                  </div>
                  <div className="w-3/4 h-5 rounded-md bg-slate-800" />
                  <div className="w-full h-3 rounded-md bg-slate-800/50" />
                </div>
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                  <div className="w-16 h-3 rounded bg-slate-800" />
                  <div className="w-24 h-4 rounded bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

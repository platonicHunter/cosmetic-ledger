export default function GlobalLoading() {
  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 animate-pulse">
      {/* Top Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-xl bg-[#1D2338]" />
          <div className="h-4 w-72 rounded-lg bg-[#171B2B]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-10 w-28 rounded-2xl bg-[#171B2B] border border-[#2C334D]" />
          <div className="h-10 w-32 rounded-2xl bg-rose-500/20 border border-rose-500/30" />
        </div>
      </div>

      {/* Summary Cards Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-4 space-y-3"
          >
            <div className="h-3.5 w-20 rounded-md bg-[#232940]" />
            <div className="h-6 w-28 rounded-lg bg-[#2C334D]" />
          </div>
        ))}
      </div>

      {/* Main Content / Table List Skeleton */}
      <div className="space-y-3">
        {[1, 2, 3].map((row) => (
          <div
            key={row}
            className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 flex items-center justify-between gap-4"
          >
            <div className="space-y-2.5 flex-1">
              <div className="h-5 w-44 rounded-lg bg-[#232940]" />
              <div className="h-3.5 w-64 rounded-md bg-[#1D2338]" />
            </div>
            <div className="h-9 w-24 rounded-xl bg-[#232940]" />
          </div>
        ))}
      </div>
    </div>
  );
}

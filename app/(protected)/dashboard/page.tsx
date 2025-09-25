export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Active Employees" value="24" trend="↑ 3%" />
        <StatCard title="Active Clients" value="81" trend="↑ 6%" />
        <StatCard title="Visits Today" value="142" trend="↓ 1%" />
      </div>
      <div className="rounded-2xl border border-black/10 dark:border-white/10 p-6 bg-white/60 dark:bg-black/30 backdrop-blur">
        <div className="text-sm text-black/60 dark:text-white/60">Coming soon</div>
        <div className="text-lg font-medium mt-1">Scheduling overview and performance insights</div>
      </div>
    </div>
  );
}

function StatCard({ title, value, trend }: { title: string; value: string; trend: string }) {
  return (
    <div className="rounded-2xl border border-black/10 dark:border-white/10 p-5 bg-white/60 dark:bg-black/30 backdrop-blur">
      <div className="text-sm text-black/60 dark:text-white/60">{title}</div>
      <div className="mt-2 text-3xl font-semibold">{value}</div>
      <div className="text-xs mt-1 text-black/60 dark:text-white/60">{trend} vs last week</div>
    </div>
  );
}





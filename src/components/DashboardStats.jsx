import { AlertTriangle, Clock, CheckCircle, TrendingUp } from 'lucide-react';

export default function DashboardStats({ reports }) {
  const total = reports.length;
  const critical = reports.filter(r => r.priority === 'critical' || r.priority === 'high').length;
  const pending = reports.filter(r => r.status === 'pending').length;
  const resolved = reports.filter(r => r.status === 'resolved').length;

  const stats = [
    { label: 'Total Reports', value: total, icon: TrendingUp, bg: 'bg-blue-50', iconColor: 'text-blue-600', border: 'border-blue-100' },
    { label: 'High/Critical', value: critical, icon: AlertTriangle, bg: 'bg-red-50', iconColor: 'text-red-600', border: 'border-red-100' },
    { label: 'Pending', value: pending, icon: Clock, bg: 'bg-amber-50', iconColor: 'text-amber-600', border: 'border-amber-100' },
    { label: 'Resolved', value: resolved, icon: CheckCircle, bg: 'bg-green-50', iconColor: 'text-green-600', border: 'border-green-100' },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className={`rounded-2xl border p-4 ${s.bg} ${s.border}`}>
          <div className="mb-2 flex items-center justify-between">
            <s.icon className={`h-5 w-5 ${s.iconColor}`} />
            <span className={`text-3xl font-bold ${s.iconColor}`}>{s.value}</span>
          </div>
          <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

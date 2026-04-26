import { useEffect, useState } from 'react';
import { ShieldCheck, Clock, HardDrive, TrendingDown } from 'lucide-react';
import { Card } from './ui/card';
import { dashboardService, savingsService, DashboardStats, SavingsData } from "../lib/api-services"
import { formatDistanceToNow } from 'date-fns';

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [savings, setSavings] = useState<SavingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      dashboardService.getStats(),
      savingsService.get()
    ])
      .then(([statsData, savingsData]) => {
        setStats(statsData);
        setSavings(savingsData);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load dashboard');
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 sm:space-y-8">
        <div className="text-center py-8 sm:py-12">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 sm:space-y-8">
        <div className="text-center py-8 sm:py-12">
          <p className="text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const lastBackupTime = stats.backups.lastBackupAt
    ? formatDistanceToNow(new Date(stats.backups.lastBackupAt), { addSuffix: true })
    : 'Never';

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Main Status */}
      <div className="text-center py-8 sm:py-12">
        <div className="flex justify-center mb-4">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-green-100 flex items-center justify-center">
            <ShieldCheck className="w-10 h-10 sm:w-12 sm:h-12 text-green-600" />
          </div>
        </div>
        <h1 className="text-green-600 mb-2">All your files are safe</h1>
        <div className="flex items-center justify-center gap-2 text-gray-600">
          <Clock className="w-4 h-4" />
          <span>Backed up {lastBackupTime}</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Storage Used */}
        <Card className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-shadow">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-gray-600 mb-2">Storage used</div>
              <div className="text-3xl sm:text-4xl">{stats.storage.usedGB} GB</div>
              <div className="text-gray-500 mt-1">of {stats.storage.limitGB} GB</div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center">
              <HardDrive className="w-6 h-6 text-blue-600" />
            </div>
          </div>
          <div className="mt-4 bg-gray-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-blue-500 h-full rounded-full"
              style={{ width: `${stats.storage.percentage}%` }}
            />
          </div>
        </Card>

        {/* Files Backed Up */}
        <Card className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-shadow">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-gray-600 mb-2">Files backed up</div>
              <div className="text-3xl sm:text-4xl">{stats.files.total.toLocaleString()}</div>
              <div className="text-gray-500 mt-1">All safe</div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-green-100 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </Card>

        {/* Money Saved */}
        <Card className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-shadow sm:col-span-2 lg:col-span-1">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-gray-600 mb-2">You're saving</div>
              <div className="text-3xl sm:text-4xl">
                ${savings?.savings.monthly || '0.00'}
              </div>
              <div className="text-gray-500 mt-1">per month</div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-purple-100 flex items-center justify-center">
              <TrendingDown className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <h2 className="mb-4">Recent backups</h2>
        {stats.recentBackups.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No backups yet</div>
        ) : (
          <div className="space-y-4">
            {stats.recentBackups.map((backup) => {
              const backupTime = backup.lastBackupAt
                ? formatDistanceToNow(new Date(backup.lastBackupAt), { addSuffix: true })
                : 'Never';

              return (
                <div
                  key={backup.id}
                  className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <div>{backup.folderName}</div>
                      <div className="text-gray-500">{backup.fileCount} files</div>
                    </div>
                  </div>
                  <div className="text-gray-500">{backupTime}</div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Quick Info */}
      <div className="text-center py-4">
        <p className="text-gray-600">Next backup scheduled automatically</p>
        <p className="text-gray-500 mt-1">Saving you money automatically</p>
      </div>
    </div>
  );
}

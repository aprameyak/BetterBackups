import { useEffect, useState } from 'react';
import { Folder, Clock, Download } from 'lucide-react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { backupsService, Backup } from '../../lib/api-services.js';
import { formatDistanceToNow } from 'date-fns';

interface FilesProps {
  onRestore: (file: Backup) => void;
}

export default function Files({ onRestore }: FilesProps) {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    backupsService
      .list({ limit: 50 })
      .then((result) => {
        setBackups(result.data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load backups');
        setLoading(false);
      });
  }, []);

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="text-center py-8">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="text-center py-8">
          <p className="text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1>Your backups</h1>
          <p className="text-gray-600 mt-1">All your files are safe and ready to restore</p>
        </div>
      </div>

      {backups.length === 0 ? (
        <Card className="p-12 rounded-3xl border-gray-200 text-center">
          <p className="text-gray-500">No backups yet. Complete onboarding to get started.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {backups.map((backup) => {
            const lastBackupTime = backup.lastBackupAt
              ? formatDistanceToNow(new Date(backup.lastBackupAt), { addSuffix: true })
              : 'Never';

            return (
              <Card
                key={backup.id}
                className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-all"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1">
                    <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <Folder className="w-6 h-6 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="mb-1">{backup.folderName}</div>
                      <div className="text-gray-500 flex items-center gap-4 flex-wrap">
                        <span>{backup.fileCount} files</span>
                        <span>•</span>
                        <span>{formatSize(backup.sizeBytes)}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {lastBackupTime}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    onClick={() => onRestore(backup)}
                    variant="outline"
                    className="rounded-full flex-shrink-0"
                    disabled={backup.status !== 'completed'}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Restore
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="text-center py-8">
        <p className="text-gray-500">We'll restore from the fastest available copy</p>
      </div>
    </div>
  );
}

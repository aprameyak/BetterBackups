import { useState } from 'react';
import { ArrowLeft, Download, Clock, Folder } from 'lucide-react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { backupsService, Backup } from '../../lib/api-services.js';
import { formatDistanceToNow } from 'date-fns';

interface RestoreProps {
  file: Backup;
  onBack: () => void;
}

export default function Restore({ file, onBack }: RestoreProps) {
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  const handleRestore = async () => {
    setRestoring(true);
    setError(null);
    setSuccess(false);

    try {
      await backupsService.restore(file.id);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to initiate restore');
    } finally {
      setRestoring(false);
    }
  };

  const lastBackupTime = file.lastBackupAt
    ? formatDistanceToNow(new Date(file.lastBackupAt), { addSuffix: true })
    : 'Never';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button
        variant="ghost"
        onClick={onBack}
        className="rounded-full mb-4"
        disabled={restoring}
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to files
      </Button>

      <Card className="p-8 rounded-3xl border-gray-200">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-2xl bg-blue-100 flex items-center justify-center">
            <Folder className="w-8 h-8 text-blue-600" />
          </div>
          <div>
            <h1>{file.folderName}</h1>
            <p className="text-gray-600">
              {file.fileCount} files • {formatSize(file.sizeBytes)}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl text-red-600">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-2xl text-green-600">
            Restore initiated successfully! Your files will be restored shortly.
          </div>
        )}

        <div className="bg-blue-50 rounded-2xl p-6 mb-6">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <div className="mb-1">Restore time: Instant</div>
              <div className="text-gray-600">
                We'll restore from the fastest available copy. Your files will be ready in moments.
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3 mb-6">
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <span className="text-gray-600">Last backed up</span>
            <span>{lastBackupTime}</span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <span className="text-gray-600">Total files</span>
            <span>{file.fileCount} files</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-gray-600">Total size</span>
            <span>{formatSize(file.sizeBytes)}</span>
          </div>
          <div className="flex items-center justify-between py-3 border-t border-gray-100">
            <span className="text-gray-600">Status</span>
            <span className={`px-3 py-1 rounded-full text-sm ${
              file.status === 'completed' ? 'bg-green-100 text-green-700' :
              file.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
              file.status === 'failed' ? 'bg-red-100 text-red-700' :
              'bg-gray-100 text-gray-700'
            }`}>
              {file.status}
            </span>
          </div>
        </div>

        <Button
          className="w-full rounded-full bg-blue-600 hover:bg-blue-700 py-6"
          onClick={handleRestore}
          disabled={restoring || file.status !== 'completed' || success}
        >
          <Download className="w-5 h-5 mr-2" />
          {restoring ? 'Initiating restore...' : success ? 'Restore initiated' : `Restore ${file.folderName}`}
        </Button>

        <p className="text-center text-gray-500 mt-4">
          Your files will be restored to their original location
        </p>
      </Card>
    </div>
  );
}


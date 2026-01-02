import { Folder, Clock, Download } from 'lucide-react';
import { Card } from './ui/card';
import { Button } from './ui/button';

interface FilesProps {
  onRestore: (file: any) => void;
}

export default function Files({ onRestore }: FilesProps) {
  const backups = [
    { name: 'Documents', lastBackup: '2 minutes ago', size: '4.2 GB', files: 847 },
    { name: 'Photos', lastBackup: '1 hour ago', size: '18.6 GB', files: 2134 },
    { name: 'Projects', lastBackup: '3 hours ago', size: '1.2 GB', files: 389 },
    { name: 'Music', lastBackup: '1 day ago', size: '3.8 GB', files: 456 },
    { name: 'Videos', lastBackup: '2 days ago', size: '12.1 GB', files: 89 }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1>Your backups</h1>
          <p className="text-gray-600 mt-1">All your files are safe and ready to restore</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {backups.map((backup, index) => (
          <Card key={index} className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-all">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 flex-1">
                <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <Folder className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="mb-1">{backup.name}</div>
                  <div className="text-gray-500 flex items-center gap-4 flex-wrap">
                    <span>{backup.files} files</span>
                    <span>•</span>
                    <span>{backup.size}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {backup.lastBackup}
                    </span>
                  </div>
                </div>
              </div>
              <Button
                onClick={() => onRestore(backup)}
                variant="outline"
                className="rounded-full flex-shrink-0"
              >
                <Download className="w-4 h-4 mr-2" />
                Restore
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <div className="text-center py-8">
        <p className="text-gray-500">We'll restore from the fastest available copy</p>
      </div>
    </div>
  );
}

import { ArrowLeft, Download, Clock, Folder } from 'lucide-react';
import { Card } from './ui/card';
import { Button } from './ui/button';

interface RestoreProps {
  file: any;
  onBack: () => void;
}

export default function Restore({ file, onBack }: RestoreProps) {
  if (!file) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button
        variant="ghost"
        onClick={onBack}
        className="rounded-full mb-4"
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
            <h1>{file.name}</h1>
            <p className="text-gray-600">{file.files} files • {file.size}</p>
          </div>
        </div>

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
            <span>{file.lastBackup}</span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <span className="text-gray-600">Total files</span>
            <span>{file.files} files</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-gray-600">Total size</span>
            <span>{file.size}</span>
          </div>
        </div>

        <Button className="w-full rounded-full bg-blue-600 hover:bg-blue-700 py-6">
          <Download className="w-5 h-5 mr-2" />
          Restore {file.name}
        </Button>

        <p className="text-center text-gray-500 mt-4">
          Your files will be restored to their original location
        </p>
      </Card>
    </div>
  );
}

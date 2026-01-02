import { ShieldCheck, Clock, HardDrive, TrendingDown } from 'lucide-react';
import { Card } from './ui/card';

export default function Dashboard() {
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
          <span>Backed up 2 minutes ago</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Storage Used */}
        <Card className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-shadow">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-gray-600 mb-2">Storage used</div>
              <div className="text-3xl sm:text-4xl">24.3 GB</div>
              <div className="text-gray-500 mt-1">of 100 GB</div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center">
              <HardDrive className="w-6 h-6 text-blue-600" />
            </div>
          </div>
          <div className="mt-4 bg-gray-100 rounded-full h-2 overflow-hidden">
            <div className="bg-blue-500 h-full rounded-full" style={{ width: '24%' }} />
          </div>
        </Card>

        {/* Files Backed Up */}
        <Card className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-shadow">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-gray-600 mb-2">Files backed up</div>
              <div className="text-3xl sm:text-4xl">1,247</div>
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
              <div className="text-3xl sm:text-4xl">$8.40</div>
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
        <div className="space-y-4">
          {[
            { folder: 'Documents', time: '2 minutes ago', files: 47 },
            { folder: 'Photos', time: '1 hour ago', files: 213 },
            { folder: 'Projects', time: '3 hours ago', files: 89 },
            { folder: 'Music', time: '1 day ago', files: 156 }
          ].map((item, index) => (
            <div key={index} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <div>{item.folder}</div>
                  <div className="text-gray-500">{item.files} files</div>
                </div>
              </div>
              <div className="text-gray-500">{item.time}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* Quick Info */}
      <div className="text-center py-4">
        <p className="text-gray-600">Next backup in 23 hours</p>
        <p className="text-gray-500 mt-1">Saving you money automatically</p>
      </div>
    </div>
  );
}

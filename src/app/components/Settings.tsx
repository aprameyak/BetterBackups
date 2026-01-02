import { Settings as SettingsIcon, Shield, Clock, HardDrive, ChevronRight } from 'lucide-react';
import { Card } from './ui/card';
import { Switch } from './ui/switch';
import { Button } from './ui/button';

export default function Settings() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1>Settings</h1>
        <p className="text-gray-600 mt-1">Manage your backup preferences</p>
      </div>

      {/* Backup Frequency */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center flex-shrink-0">
            <Clock className="w-6 h-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <h2>Backup frequency</h2>
            <p className="text-gray-600">How often we back up your files</p>
          </div>
        </div>

        <div className="space-y-3">
          {[
            { label: 'Daily', value: 'daily', active: true },
            { label: 'Weekly', value: 'weekly', active: false },
            { label: 'Real-time', value: 'realtime', active: false }
          ].map((option, index) => (
            <button
              key={index}
              className={`w-full p-4 rounded-2xl border-2 transition-all text-left ${
                option.active
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span>{option.label}</span>
                {option.active && (
                  <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-white" />
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Storage Limit */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <div className="flex items-start gap-4 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-100 flex items-center justify-center flex-shrink-0">
            <HardDrive className="w-6 h-6 text-purple-600" />
          </div>
          <div className="flex-1">
            <h2>Storage limit</h2>
            <p className="text-gray-600">Maximum storage to use</p>
          </div>
        </div>

        <div className="flex items-center justify-between py-4">
          <span>Current: 100 GB</span>
          <Button variant="outline" className="rounded-full">
            Change
          </Button>
        </div>

        <div className="mt-4 bg-gray-100 rounded-full h-2 overflow-hidden">
          <div className="bg-purple-500 h-full rounded-full" style={{ width: '24%' }} />
        </div>
        <p className="text-gray-500 mt-2">Using 24.3 GB of 100 GB</p>
      </Card>

      {/* Budget Preference */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-green-100 flex items-center justify-center flex-shrink-0">
            <SettingsIcon className="w-6 h-6 text-green-600" />
          </div>
          <div className="flex-1">
            <h2>Budget preference</h2>
            <p className="text-gray-600">Balance cost and speed</p>
          </div>
        </div>

        <div className="space-y-3">
          {[
            { label: 'Cheapest', desc: 'Lowest cost', active: false },
            { label: 'Balanced', desc: 'Good price with fast restore', active: true },
            { label: 'Fastest', desc: 'Instant restore', active: false }
          ].map((option, index) => (
            <button
              key={index}
              className={`w-full p-4 rounded-2xl border-2 transition-all text-left ${
                option.active
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div>{option.label}</div>
                  <div className="text-gray-500">{option.desc}</div>
                </div>
                {option.active && (
                  <div className="w-5 h-5 rounded-full bg-green-600 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-white" />
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Security */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <div className="flex items-start gap-4 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center flex-shrink-0">
            <Shield className="w-6 h-6 text-orange-600" />
          </div>
          <div className="flex-1">
            <h2>Security</h2>
            <p className="text-gray-600">Keep your files extra safe</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <div>
              <div>Extra protection</div>
              <div className="text-gray-500">Encrypt files before backup</div>
            </div>
            <Switch defaultChecked />
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <div>Two-factor authentication</div>
              <div className="text-gray-500">Add extra security</div>
            </div>
            <Switch />
          </div>
        </div>
      </Card>

      {/* Advanced */}
      <button className="w-full">
        <Card className="p-6 rounded-3xl border-gray-200 hover:shadow-lg transition-all">
          <div className="flex items-center justify-between">
            <div className="text-left">
              <div>More settings</div>
              <div className="text-gray-500">Advanced options</div>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400" />
          </div>
        </Card>
      </button>

      <div className="text-center py-4">
        <p className="text-gray-500">Changes are saved automatically</p>
      </div>
    </div>
  );
}

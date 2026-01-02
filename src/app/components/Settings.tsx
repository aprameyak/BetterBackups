import { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Shield, Clock, HardDrive, ChevronRight } from 'lucide-react';
import { Card } from './ui/card';
import { Switch } from './ui/switch';
import { Button } from './ui/button';
import { settingsService, UserSettings } from '../../lib/api-services.js';

export default function Settings() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    settingsService
      .get()
      .then((data) => {
        setSettings(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load settings');
        setLoading(false);
      });
  }, []);

  const updateSetting = async (updates: Partial<UserSettings>) => {
    if (!settings) return;

    setSaving(true);
    try {
      const updated = await settingsService.update(updates);
      setSettings(updated);
    } catch (err: any) {
      setError(err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleFrequencyChange = (frequency: 'daily' | 'weekly' | 'realtime') => {
    updateSetting({ frequency });
  };

  const handleBudgetChange = (budgetPreference: 'cheapest' | 'balanced' | 'fastest') => {
    updateSetting({ budgetPreference });
  };

  const handleEncryptionToggle = (enabled: boolean) => {
    updateSetting({ encryptionEnabled: enabled });
  };

  const handleTwoFactorToggle = (enabled: boolean) => {
    updateSetting({ twoFactorEnabled: enabled });
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center py-8">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center py-8">
          <p className="text-red-600">{error || 'Failed to load settings'}</p>
        </div>
      </div>
    );
  }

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
            { label: 'Daily', value: 'daily' as const },
            { label: 'Weekly', value: 'weekly' as const },
            { label: 'Real-time', value: 'realtime' as const }
          ].map((option) => (
            <button
              key={option.value}
              onClick={() => handleFrequencyChange(option.value)}
              disabled={saving}
              className={`w-full p-4 rounded-2xl border-2 transition-all text-left ${
                settings.frequency === option.value
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              } ${saving ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span>{option.label}</span>
                {settings.frequency === option.value && (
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
          <span>Current: {settings.storageLimitGB} GB</span>
          <Button variant="outline" className="rounded-full" disabled>
            Change
          </Button>
        </div>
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
            { label: 'Cheapest', desc: 'Lowest cost', value: 'cheapest' as const },
            { label: 'Balanced', desc: 'Good price with fast restore', value: 'balanced' as const },
            { label: 'Fastest', desc: 'Instant restore', value: 'fastest' as const }
          ].map((option) => (
            <button
              key={option.value}
              onClick={() => handleBudgetChange(option.value)}
              disabled={saving}
              className={`w-full p-4 rounded-2xl border-2 transition-all text-left ${
                settings.budgetPreference === option.value
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 hover:border-gray-300'
              } ${saving ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div>{option.label}</div>
                  <div className="text-gray-500">{option.desc}</div>
                </div>
                {settings.budgetPreference === option.value && (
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
            <Switch
              checked={settings.encryptionEnabled}
              onCheckedChange={handleEncryptionToggle}
              disabled={saving}
            />
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <div>Two-factor authentication</div>
              <div className="text-gray-500">Add extra security</div>
            </div>
            <Switch
              checked={settings.twoFactorEnabled}
              onCheckedChange={handleTwoFactorToggle}
              disabled={saving}
            />
          </div>
        </div>
      </Card>

      <div className="text-center py-4">
        <p className="text-gray-500">Changes are saved automatically</p>
      </div>
    </div>
  );
}


import { useEffect, useState } from 'react';
import { TrendingDown, DollarSign, HardDrive } from 'lucide-react';
import { Card } from './ui/card';
import { apiClient } from '../../lib/api.js';

interface SavingsData {
  current: {
    monthly: string;
    storageGB: string;
  };
  typical: {
    monthly: string;
  };
  savings: {
    monthly: string;
    total: string;
    percentage: number;
  };
}

export default function Savings() {
  const [savings, setSavings] = useState<SavingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<{ data: SavingsData }>('/savings')
      .then((response) => {
        setSavings(response.data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load savings');
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="text-center py-8">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error || !savings) {
    return (
      <div className="space-y-6">
        <div className="text-center py-8">
          <p className="text-red-600">{error || 'Failed to load savings'}</p>
        </div>
      </div>
    );
  }

  const monthlySavings = parseFloat(savings.savings.monthly);
  const totalSavings = parseFloat(savings.savings.total);
  const currentMonthly = parseFloat(savings.current.monthly);
  const typicalMonthly = parseFloat(savings.typical.monthly);

  return (
    <div className="space-y-6">
      <div>
        <h1>Your savings</h1>
        <p className="text-gray-600 mt-1">You're getting the best price automatically</p>
      </div>

      {/* Total Savings */}
      <Card className="p-8 rounded-3xl border-gray-200 bg-gradient-to-br from-purple-50 to-blue-50">
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-2xl bg-purple-100 flex items-center justify-center">
              <TrendingDown className="w-8 h-8 text-purple-600" />
            </div>
          </div>
          <div className="text-gray-600 mb-2">Total saved this year</div>
          <div className="text-5xl sm:text-6xl mb-2">${totalSavings.toFixed(2)}</div>
          <div className="text-gray-500">That's money back in your pocket</div>
        </div>
      </Card>

      {/* Current Plan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-6 rounded-3xl border-gray-200">
          <div className="text-gray-600 mb-2">You pay</div>
          <div className="text-4xl mb-1">${currentMonthly.toFixed(2)}</div>
          <div className="text-gray-500">per month</div>
        </Card>

        <Card className="p-6 rounded-3xl border-gray-200">
          <div className="text-gray-600 mb-2">Typical cloud backup</div>
          <div className="text-4xl mb-1">${typicalMonthly.toFixed(2)}</div>
          <div className="text-gray-500">per month</div>
        </Card>
      </div>

      {/* Comparison */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <h2 className="mb-6">How we compare</h2>
        
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600">Typical cloud backup</span>
              <span>${typicalMonthly.toFixed(2)}/mo</span>
            </div>
            <div className="bg-gray-100 rounded-full h-3 overflow-hidden">
              <div className="bg-gray-400 h-full rounded-full" style={{ width: '100%' }} />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600">Your plan</span>
              <span className="text-green-600">${currentMonthly.toFixed(2)}/mo</span>
            </div>
            <div className="bg-gray-100 rounded-full h-3 overflow-hidden">
              <div
                className="bg-green-500 h-full rounded-full"
                style={{ width: `${100 - savings.savings.percentage}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-green-50 rounded-2xl text-center">
          <div className="text-green-600">
            You're saving {savings.savings.percentage}% every month
          </div>
        </div>
      </Card>

      {/* Storage Details */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <h2 className="mb-6">What you're backing up</h2>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <HardDrive className="w-5 h-5 text-blue-600" />
              </div>
              <span>Total storage</span>
            </div>
            <span>{savings.current.storageGB} GB</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-green-600" />
              </div>
              <span>Cost per GB</span>
            </div>
            <span>
              ${(currentMonthly / parseFloat(savings.current.storageGB)).toFixed(2)}
            </span>
          </div>
        </div>
      </Card>

      <div className="text-center py-4">
        <p className="text-gray-600">We automatically find the best price for you</p>
      </div>
    </div>
  );
}

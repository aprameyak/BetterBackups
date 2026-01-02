import { TrendingDown, DollarSign, HardDrive } from 'lucide-react';
import { Card } from './ui/card';

export default function Savings() {
  const monthlyData = [
    { month: 'Jan', saved: 7.20, typical: 15.60 },
    { month: 'Feb', saved: 7.80, typical: 15.60 },
    { month: 'Mar', saved: 8.10, typical: 15.60 },
    { month: 'Apr', saved: 8.40, typical: 15.60 }
  ];

  const totalSaved = monthlyData.reduce((sum, item) => sum + (item.typical - item.saved), 0);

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
          <div className="text-5xl sm:text-6xl mb-2">${totalSaved.toFixed(2)}</div>
          <div className="text-gray-500">That's money back in your pocket</div>
        </div>
      </Card>

      {/* Current Plan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-6 rounded-3xl border-gray-200">
          <div className="text-gray-600 mb-2">You pay</div>
          <div className="text-4xl mb-1">$8.40</div>
          <div className="text-gray-500">per month</div>
        </Card>

        <Card className="p-6 rounded-3xl border-gray-200">
          <div className="text-gray-600 mb-2">Typical cloud backup</div>
          <div className="text-4xl mb-1">$15.60</div>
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
              <span>$15.60/mo</span>
            </div>
            <div className="bg-gray-100 rounded-full h-3 overflow-hidden">
              <div className="bg-gray-400 h-full rounded-full" style={{ width: '100%' }} />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600">Your plan</span>
              <span className="text-green-600">$8.40/mo</span>
            </div>
            <div className="bg-gray-100 rounded-full h-3 overflow-hidden">
              <div className="bg-green-500 h-full rounded-full" style={{ width: '54%' }} />
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-green-50 rounded-2xl text-center">
          <div className="text-green-600">You're saving 46% every month</div>
        </div>
      </Card>

      {/* Monthly Breakdown */}
      <Card className="p-6 rounded-3xl border-gray-200">
        <h2 className="mb-6">Monthly breakdown</h2>
        
        <div className="space-y-4">
          {monthlyData.map((data, index) => (
            <div key={index} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                  <DollarSign className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <div>{data.month}</div>
                  <div className="text-gray-500">Saved ${(data.typical - data.saved).toFixed(2)}</div>
                </div>
              </div>
              <div>
                <div className="text-right">${data.saved.toFixed(2)}</div>
                <div className="text-gray-500 text-right">paid</div>
              </div>
            </div>
          ))}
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
            <span>24.3 GB</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-green-600" />
              </div>
              <span>Cost per GB</span>
            </div>
            <span>$0.35</span>
          </div>
        </div>
      </Card>

      <div className="text-center py-4">
        <p className="text-gray-600">We automatically find the best price for you</p>
      </div>
    </div>
  );
}

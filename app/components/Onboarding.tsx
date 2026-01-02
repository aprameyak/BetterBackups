import { useState } from 'react';
import { FolderPlus, Clock, DollarSign, Check, Upload, X, Folder as FolderIcon } from 'lucide-react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { onboardingService } from "../lib/api-services"
import type { Folder } from "../lib/api-services"

interface OnboardingProps {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState(1);
  const [selectedFolders, setSelectedFolders] = useState<Folder[]>([]);
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'realtime'>('daily');
  const [budget, setBudget] = useState<'cheapest' | 'balanced' | 'fastest'>('balanced');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNext = async () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      // Complete onboarding
      setLoading(true);
      setError(null);
      
      try {
        await onboardingService.complete({
          folders: selectedFolders,
          frequency,
          budgetPreference: budget,
        });
        onComplete();
      } catch (err: any) {
        setError(err.message || 'Failed to complete onboarding');
        setLoading(false);
      }
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const newFolders: Folder[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      // Extract folder name from file path
      const pathParts = file.webkitRelativePath.split('/');
      const folderName = pathParts[0];
      
      // Check if folder already exists
      if (!selectedFolders.find(f => f.name === folderName) && 
          !newFolders.find(f => f.name === folderName)) {
        newFolders.push({
          name: folderName,
          path: file.webkitRelativePath,
          size: formatFileSize(file.size)
        });
      }
    }
    
    setSelectedFolders([...selectedFolders, ...newFolders]);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const items = e.dataTransfer.items;
    if (!items) return;

    const newFolders: Folder[] = [];
    
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file') {
        const entry = item.webkitGetAsEntry();
        if (entry && entry.isDirectory) {
          const folderName = entry.name;
          if (!selectedFolders.find(f => f.name === folderName)) {
            newFolders.push({
              name: folderName,
              path: entry.fullPath,
            });
          }
        }
      }
    }
    
    setSelectedFolders([...selectedFolders, ...newFolders]);
  };

  const removeFolder = (folderName: string) => {
    setSelectedFolders(selectedFolders.filter(f => f.name !== folderName));
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl p-8 sm:p-12 rounded-3xl border-gray-200 shadow-xl">
        {/* Progress */}
        <div className="flex items-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-2 flex-1 rounded-full transition-colors ${
                s <= step ? 'bg-blue-500' : 'bg-gray-200'
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl text-red-600">
            {error}
          </div>
        )}

        {/* Step 1: Choose Folders */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-blue-100 flex items-center justify-center">
                  <FolderPlus className="w-8 h-8 text-blue-600" />
                </div>
              </div>
              <h1 className="mb-2">What should we back up?</h1>
              <p className="text-gray-600">Drag folders here or click to browse</p>
            </div>

            {/* Drag and Drop Zone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-3xl p-8 transition-all ${
                isDragging
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 bg-gray-50 hover:border-blue-400'
              }`}
            >
              <div className="text-center">
                <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="mb-2">Drag and drop folders here</p>
                <p className="text-gray-500 mb-4">or</p>
                <label className="inline-block">
                  <input
                    type="file"
                    /* @ts-ignore */
                    webkitdirectory=""
                    directory=""
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <span className="inline-flex items-center px-6 py-3 rounded-full bg-blue-600 text-white hover:bg-blue-700 cursor-pointer transition-colors">
                    <FolderPlus className="w-4 h-4 mr-2" />
                    Browse folders
                  </span>
                </label>
              </div>
            </div>

            {/* Selected Folders */}
            {selectedFolders.length > 0 && (
              <div className="space-y-3">
                <div>Selected folders ({selectedFolders.length})</div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedFolders.map((folder, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-4 rounded-2xl bg-blue-50 border-2 border-blue-200"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                          <FolderIcon className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <div>{folder.name}</div>
                          {folder.size && <div className="text-gray-500">{folder.size}</div>}
                        </div>
                      </div>
                      <button
                        onClick={() => removeFolder(folder.name)}
                        className="w-8 h-8 rounded-full hover:bg-blue-200 flex items-center justify-center transition-colors"
                      >
                        <X className="w-4 h-4 text-gray-600" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Frequency */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center">
                  <Clock className="w-8 h-8 text-green-600" />
                </div>
              </div>
              <h1 className="mb-2">How often should we back up?</h1>
              <p className="text-gray-600">We'll back up your files automatically</p>
            </div>

            <div className="space-y-3">
              {[
                { value: 'daily', label: 'Daily', desc: 'Back up every day' },
                { value: 'weekly', label: 'Weekly', desc: 'Back up once a week' },
                { value: 'realtime', label: 'Real-time', desc: 'Back up as files change' }
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setFrequency(option.value as any)}
                  className={`w-full p-5 rounded-2xl border-2 transition-all text-left ${
                    frequency === option.value
                      ? 'border-green-500 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div>{option.label}</div>
                      <div className="text-gray-500">{option.desc}</div>
                    </div>
                    {frequency === option.value && (
                      <Check className="w-5 h-5 text-green-600" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Budget */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-purple-100 flex items-center justify-center">
                  <DollarSign className="w-8 h-8 text-purple-600" />
                </div>
              </div>
              <h1 className="mb-2">Choose your preference</h1>
              <p className="text-gray-600">We'll find the best storage for you</p>
            </div>

            <div className="space-y-3">
              {[
                { value: 'cheapest', label: 'Cheapest', desc: 'Lowest cost, may take longer to restore' },
                { value: 'balanced', label: 'Balanced', desc: 'Good price with fast restore' },
                { value: 'fastest', label: 'Fastest', desc: 'Instant restore, higher cost' }
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setBudget(option.value as any)}
                  className={`w-full p-5 rounded-2xl border-2 transition-all text-left ${
                    budget === option.value
                      ? 'border-purple-500 bg-purple-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div>{option.label}</div>
                      <div className="text-gray-500">{option.desc}</div>
                    </div>
                    {budget === option.value && (
                      <Check className="w-5 h-5 text-purple-600" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center gap-3 mt-8">
          {step > 1 && (
            <Button
              variant="outline"
              onClick={() => setStep(step - 1)}
              className="rounded-full px-6"
              disabled={loading}
            >
              Back
            </Button>
          )}
          <Button
            onClick={handleNext}
            className="flex-1 rounded-full bg-blue-600 hover:bg-blue-700"
            disabled={(step === 1 && selectedFolders.length === 0) || loading}
          >
            {loading ? 'Saving...' : step === 3 ? "Let's go!" : 'Continue'}
          </Button>
        </div>
      </Card>
    </div>
  );
}

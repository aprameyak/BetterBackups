'use client';

import { useState, useEffect } from 'react';
import { useAuth, useUser } from '@clerk/nextjs';
import { SignIn } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import Dashboard from '@/src/app/components/Dashboard';
import Onboarding from '@/src/app/components/Onboarding';
import Files from '@/src/app/components/Files';
import Restore from '@/src/app/components/Restore';
import Savings from '@/src/app/components/Savings';
import Settings from '@/src/app/components/Settings';
import Navigation from '@/src/app/components/Navigation';
import { apiClient } from '@/src/lib/api';
import { settingsService } from '@/src/lib/api-services';

export default function Home() {
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const [currentScreen, setCurrentScreen] = useState<string>('dashboard');
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean | null>(null);
  const [restoreFile, setRestoreFile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Configure API client with auth
  useEffect(() => {
    if (isSignedIn) {
      apiClient.setAuth(async () => {
        const token = await getToken();
        return token;
      });
    }
  }, [isSignedIn, getToken]);

  // Check onboarding status
  useEffect(() => {
    if (isSignedIn && user) {
      settingsService
        .get()
        .then((settings) => {
          setHasCompletedOnboarding(settings.onboardingCompleted);
          setLoading(false);
        })
        .catch((error) => {
          console.error('Failed to load settings:', error);
          setHasCompletedOnboarding(false);
          setLoading(false);
        });
    } else if (!isSignedIn) {
      setLoading(false);
    }
  }, [isSignedIn, user]);

  const handleCompleteOnboarding = () => {
    setHasCompletedOnboarding(true);
    setCurrentScreen('dashboard');
  };

  const handleRestoreFile = (file: any) => {
    setRestoreFile(file);
    setCurrentScreen('restore');
  };

  const handleBackFromRestore = () => {
    setRestoreFile(null);
    setCurrentScreen('files');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center mx-auto mb-4">
              <div className="w-8 h-8 rounded-full bg-white" />
            </div>
            <h1 className="text-2xl font-bold mb-2">BetterBackups</h1>
            <p className="text-gray-600">Sign in to manage your backups</p>
          </div>
          <SignIn />
        </div>
      </div>
    );
  }

  if (hasCompletedOnboarding === false) {
    return <Onboarding onComplete={handleCompleteOnboarding} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <Navigation currentScreen={currentScreen} onNavigate={setCurrentScreen} />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {currentScreen === 'dashboard' && <Dashboard />}
        {currentScreen === 'files' && <Files onRestore={handleRestoreFile} />}
        {currentScreen === 'restore' && <Restore file={restoreFile} onBack={handleBackFromRestore} />}
        {currentScreen === 'savings' && <Savings />}
        {currentScreen === 'settings' && <Settings />}
      </main>
    </div>
  );
}


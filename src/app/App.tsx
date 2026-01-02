import { useState } from 'react';
import Dashboard from './components/Dashboard';
import Onboarding from './components/Onboarding';
import Files from './components/Files';
import Restore from './components/Restore';
import Savings from './components/Savings';
import Settings from './components/Settings';
import Navigation from './components/Navigation';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<string>('dashboard');
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [restoreFile, setRestoreFile] = useState<any>(null);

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

  if (!hasCompletedOnboarding) {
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

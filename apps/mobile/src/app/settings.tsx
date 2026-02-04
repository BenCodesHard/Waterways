import React from 'react';
import SettingsScreen from '../screens/SettingsScreen';
import { useRouter } from 'expo-router';
import { ROUTES } from '../constants/routes';

export default function SettingsRoute() {
  const router = useRouter();

  const handleSignOut = () => {
    router.replace('/');
  };

  const handleNavigateToProjects = () => {
    router.push(ROUTES.projects);
  };

  const handleNavigateToWakeWordDebug = () => {
    router.push(ROUTES.wakewordDebug as any);
  };

  return (
    <SettingsScreen
      onSignOutSuccess={handleSignOut}
      onNavigateToProjects={handleNavigateToProjects}
      onNavigateToWakeWordDebug={handleNavigateToWakeWordDebug}
    />
  );
}

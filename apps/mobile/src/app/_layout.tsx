import React from 'react';
import { Slot } from 'expo-router';
import { DraftJourneysProvider } from '../hooks/useDraftJourneys';
import { MockWakeWordProvider } from '../wakeword';

export default function RootLayout() {
  return (
    <MockWakeWordProvider>
      <DraftJourneysProvider>
        <Slot />
      </DraftJourneysProvider>
    </MockWakeWordProvider>
  );
}

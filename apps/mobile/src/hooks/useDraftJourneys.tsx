import React, { createContext, useContext, useState, PropsWithChildren } from 'react';
import type { Observation } from '../components/ObservationCard';
import { getObservationsByTripId } from '../database/ObservationManager';
import { SyncStatus } from '../database/SyncStatus';
import { getTripById, getTripsBySyncStatus, getTripsByUserId, updateTripById } from '../database/TripManager';
import { syncTrip } from '../database/SyncManager';

export interface JourneyDraft {
  id: string;
  createdAt: number;
  status: SyncStatus;
  observations: Observation[];
  projectId: string | null;
}

interface DraftJourneysContextValue {
  drafts: JourneyDraft[];
  saveDraft: (draft: JourneyDraft) => void;
  submitDraft: (draft: JourneyDraft) => Promise<void>;
  loadPendingDrafts: () => Promise<void>;
  getDraftByTripId: (tripId: string) => Promise<JourneyDraft>;
  markObservationHasMedia: (observationId: string) => void;
}

async function mapTripDataToJourneyDraftInterface(tripId: string): Promise<JourneyDraft> {
  // Access the trip data
  const tripData = await getTripById(tripId);

  // Fetch observations for the trip
  const observationRows = await getObservationsByTripId(tripId);
  
  const draftObservations: Observation[] = observationRows.map((row) => ({
    id: row.id,
    time: new Date(row.created_at).toLocaleString(),
    location: `${row.latitude}, ${row.longitude}`,
    description: row.observation || 'Description not available',
    tags: row.category_id ? [row.category_id] : [],
    hasAudio: !!row.audio_media_id,
    hasMedia: !!row.local_media_id,
    status: row.sync_status as SyncStatus,
  }));

  return {
    id: tripId,
    createdAt: Date.now(),
    status: SyncStatus.DRAFTED,
    observations: draftObservations,
    projectId: null,
  };
}

const DraftJourneysContext = createContext<DraftJourneysContextValue | null>(null);

export const DraftJourneysProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const [drafts, setDrafts] = useState<JourneyDraft[]>([]);

  // Track which observation IDs have media attached
  const [mediaObservationIds, setMediaObservationIds] = useState<Set<string>>(new Set());

  const saveDraft = async (draft: JourneyDraft) => {
    // Add or update the draft in the list in memory
    setDrafts((prev) => {
      const index = prev.findIndex((j) => j.id === draft.id);
      if (index === -1) {
        return [...prev, draft];
      }
      const next = [...prev];
      next[index] = draft;
      return next;
    });

    // Update it to the database as well
    await updateTripById(draft.id, {
      sync_status: SyncStatus.DRAFTED,
    });
  };

  // Called from CameraCaptureScreen after a successful photo/video capture
  const markObservationHasMedia = (observationId: string) => {
    setMediaObservationIds((prev) => new Set(prev).add(observationId));
  };

  const getDraftByTripId = async (tripId: string): Promise<JourneyDraft> => {
    // First, check if we have an in-memory draft with edits
    const existingDraft = drafts.find((d) => d.id === tripId);
    if (existingDraft) {
      return existingDraft;
    }

    // If not, fetch the trip and observations from the database and map to the draft interface
    const draft = await mapTripDataToJourneyDraftInterface(tripId);

    return draft;
  };

  const submitDraft = async (draft: JourneyDraft) => {
    // Trigger the trip sync and then remove the draft
    await updateTripById(draft.id, {
      sync_status: SyncStatus.REVIEWED,
    });
    syncTrip(draft.id);

    // Remove the draft from the memory draft list
    setDrafts((prev) =>
      prev.filter((d) => d.id !== draft.id)
    );
  }

  const loadPendingDrafts = async () => {
    const draftedTrips = await getTripsBySyncStatus(SyncStatus.DRAFTED);

    // Update the drafts list with any pending drafts
    for (const trip of draftedTrips) {
      const alreadyInDrafts = drafts.some((d) => d.id === trip.id);
      if (!alreadyInDrafts) {
        const mappedDraft = await mapTripDataToJourneyDraftInterface(trip.id);
        if (mappedDraft) {
          setDrafts((prev) => [...prev, mappedDraft]);
        }
      }
    };
  };

  const value: DraftJourneysContextValue = {
    drafts,
    saveDraft,
    getDraftByTripId,
    markObservationHasMedia,
    submitDraft,
    loadPendingDrafts
  };

  return <DraftJourneysContext.Provider value={value}>{children}</DraftJourneysContext.Provider>;
};

export function useDraftJourneys(): DraftJourneysContextValue {
  const ctx = useContext(DraftJourneysContext);
  if (!ctx) {
    throw new Error('useDraftJourneys must be used within a DraftJourneysProvider');
  }
  return ctx;
}

import React, { createContext, useContext, useState, PropsWithChildren } from 'react';
import type { Observation } from '../components/ObservationCard';
import { getObservationsByTripId } from '../database/ObservationManager';

import {
  cancelDraftReminder,
  cancelDraftRemindersForTrips,
  scheduleDraftReminder,
} from '../services/DraftReminderService';

import { getMediaById } from '../database/MediaManager';
import { SyncStatus } from '../database/SyncStatus';
import { getTripsBySyncStatus, updateTripById } from '../database/TripManager';
import { syncTrip } from '../database/SyncManager';

export interface JourneyDraft {
  id: string;
  createdAt: number;
  status: SyncStatus;
  observations: Observation[];
  projectId: string | null;
}

interface MediaEntry {
  secondsElapsed: number;
  mediaType: 'photo' | 'video';
}

interface DraftJourneysContextValue {
  drafts: JourneyDraft[];
  saveDraft: (draft: JourneyDraft) => void;
  submitDraft: (draft: JourneyDraft) => Promise<void>;
  loadPendingDrafts: () => Promise<void>;
  getDraftByTripId: (tripId: string) => Promise<JourneyDraft>;
  markObservationHasMedia: (
    observationId: string,
    secondsElapsed: number,
    mediaType: 'photo' | 'video'
  ) => void;
}

async function mapTripDataToJourneyDraftInterface(tripId: string): Promise<JourneyDraft> {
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

  const [mediaObservationMap, setMediaObservationMap] = useState<Map<string, MediaEntry>>(
    new Map()
  );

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

    if (draft.status === SyncStatus.DRAFTED) {
      const createdAt = draft.createdAt > 0 ? draft.createdAt : Date.now();
      void scheduleDraftReminder(draft.id, createdAt).catch((error) => {
        console.warn('[DraftReminder] Failed to schedule reminder:', error);
      });
    } else {
      void cancelDraftReminder(draft.id).catch((error) => {
        console.warn('[DraftReminder] Failed to cancel reminder:', error);
      });
    }

    // Update it to the database as well
    await updateTripById(draft.id, {
      sync_status: SyncStatus.DRAFTED,
    });
    void cancelDraftReminder(draft.id).catch((error) => {
      console.warn('[DraftReminder] Failed to cancel reminder:', error);
    });
  };

  const clearDrafts = () => {
    const ids = drafts.map((journey) => journey.id);
    setDrafts([]);
    void cancelDraftRemindersForTrips(ids).catch((error) => {
      console.warn('[DraftReminder] Failed to cancel reminders:', error);
    });
  };

  const getDraftById = (id: string) => drafts.find((journey) => journey.id === id);

  const markObservationHasMedia = (
    observationId: string,
    secondsElapsed: number,
    mediaType: 'photo' | 'video'
  ) => {
    setMediaObservationMap((prev) =>
      new Map(prev).set(observationId, { secondsElapsed, mediaType })
    );
  };

  const getDraftByTripId = async (tripId: string): Promise<JourneyDraft> => {
    // Check for existing draft to preserve metadata (createdAt, projectId, status)
    const existingDraft = drafts.find((d) => d.id === tripId);

    // Always reload observations from database to get fresh transcriptions
    const rows = await getObservationsByTripId(tripId);

    const draftObservations: Observation[] = await Promise.all(
      rows.map(async (row) => {
        const entry = mediaObservationMap.get(row.id);

        // Fetch media file path from database if local_media_id exists
        let mediaFilePath: string | null = null;
        if (row.local_media_id) {
          const mediaRecord = await getMediaById(row.local_media_id);
          mediaFilePath = mediaRecord?.local_file_path ?? null;
        }

        // Check if this observation was manually edited in the existing draft
        const existingObs = existingDraft?.observations.find((o) => o.id === row.id);
        const wasManuallyEdited = existingObs?.manuallyEdited ?? false;

        return {
          id: row.id,
          time: new Date(row.created_at).toLocaleString(),
          location: `${row.latitude}, ${row.longitude}`,
          // Use database transcription, or keep manually edited description
          description:
            wasManuallyEdited && existingObs?.description
              ? existingObs.description
              : (row.observation ?? ''),
          tags: row.category_id ? [row.category_id] : [],
          hasAudio: !!row.audio_media_id,
          hasMedia: !!entry || !!row.local_media_id,
          mediaType: entry?.mediaType ?? null,
          mediaTimestamp: entry?.secondsElapsed ?? null,
          mediaFilePath: mediaFilePath,
          status: 'Offline',
          // Preserve manual edits
          category:
            wasManuallyEdited && existingObs?.category
              ? existingObs.category
              : (row.category_id ?? null),
          keyword: wasManuallyEdited && existingObs?.keyword ? existingObs.keyword : null,
          manuallyEdited: wasManuallyEdited,
        };
      })
    );

    const draft: JourneyDraft = {
      id: tripId,
      createdAt: existingDraft?.createdAt ?? Date.now(),
      status: existingDraft?.status ?? 'draft',
      observations: draftObservations,
      projectId: existingDraft?.projectId ?? null,
    };

    return draft;
  };

  const submitDraft = async (draft: JourneyDraft) => {
    // Trigger the trip sync and then remove the draft
    await updateTripById(draft.id, {
      sync_status: SyncStatus.REVIEWED,
    });
    syncTrip(draft.id);

    // Remove the draft from the memory draft list
    setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
  };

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
    }
  };

  const value: DraftJourneysContextValue = {
    drafts,
    saveDraft,
    getDraftByTripId,
    markObservationHasMedia,
    submitDraft,
    loadPendingDrafts,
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

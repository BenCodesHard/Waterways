// apps/web/src/api/observations.ts
import { supabase } from '../supabase/client';
import type { Observation } from '../types/observation';

// EWKB geography(POINT) comes back from Supabase as a hex string like:
// "0101000020E6100000BE9F1A2FDD6856C0A089B0E1E95D4540"
// This function parses that into { lat, lng }.
function parseEwkbPoint(
  ewkb: string | null | unknown
): { lat: number; lng: number } {
  if (!ewkb || typeof ewkb !== 'string') {
    return { lat: 0, lng: 0 };
  }

  try {
    const hex = ewkb.trim();
    if (hex.length < 2 + 8 + 16) {
      return { lat: 0, lng: 0 };
    }

    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
    }

    const view = new DataView(bytes.buffer);

    // Byte 0 is the endian flag: 1 = little endian, 0 = big endian
    const littleEndian = view.getUint8(0) === 1;

    // Next 4 bytes: type + flags (EWKB)
    const type = view.getUint32(1, littleEndian);

    // If the SRID flag (0x20000000) is set, there is a 4-byte SRID after the type
    const SRID_FLAG = 0x20000000;
    let offset = 1 + 4; // byte order + type
    const hasSrid = (type & SRID_FLAG) === SRID_FLAG;
    if (hasSrid) {
      offset += 4; // skip SRID
    }

    const x = view.getFloat64(offset, littleEndian); // longitude
    const y = view.getFloat64(offset + 8, littleEndian); // latitude

    return { lat: y, lng: x };
  } catch (err) {
    console.error('Failed to parse EWKB point:', ewkb, err);
    return { lat: 0, lng: 0 };
  }
}

// Shape of the row from Supabase for observations + joins
type ObservationRow = {
  id: string;
  location: string | null; // EWKB geography hex string
  user_id: string | null;
  trip_id: string | null;
  created_at: string;
  observation: string | null;
  category_id: number | null;

  trips: {
    id: string;
    start_time: string | null;
    start_location: string | null;
    project_id: string | null;
    projects: {
      id: string;
      name: string;
      description: string | null;
    } | null;
  } | null;

  observation_categories: {
    id: number;
    type: string;
  } | null;

  observation_media:
    | {
        media_url: string;
        media_type: 'image' | 'video' | null;
      }[]
    | null;

  users: {
    first_name: string | null;
    last_name: string | null;
    email: string;
  } | null;
};

/**
 * Fetch observations from Supabase and convert them
 * into the Observation shape used by the dashboard.
 */
export async function fetchObservations(): Promise<Observation[]> {
  const { data, error } = await supabase
    .from('observations')
    .select(
      `
      id,
      location,
      user_id,
      trip_id,
      created_at,
      observation,
      category_id,
      trips (
        id,
        start_time,
        start_location,
        project_id,
        projects (
          id,
          name,
          description
        )
      ),
      observation_categories (
        id,
        type
      ),
      observation_media (
        media_url,
        media_type
      ),
      users (
        first_name,
        last_name,
        email
      )
    `
    );

  if (error) {
    console.error('Error fetching observations:', error);
    return [];
  }

  return (data ?? []).map((row): Observation => {
    const r = row as unknown as ObservationRow;

    const { lat, lng } = parseEwkbPoint(r.location);

    const projectName = r.trips?.projects?.name ?? 'Untitled Project';

    const observerName = r.users
      ? `${r.users.first_name ?? ''} ${r.users.last_name ?? ''}`.trim() ||
        r.users.email
      : 'Unknown Observer';

        // Use the raw string for the date part so it matches Supabase exactly
    const createdRaw = r.created_at ?? '';

    // "2025-11-30T16:12:34.123456+00:00" -> "2025-11-30"
    const date = createdRaw ? createdRaw.slice(0, 10) : '';

    // For the time, we can still use a Date object (time-only display)
    let timestamp = '';
    if (createdRaw) {
      const created = new Date(createdRaw);
      timestamp = created.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }


    const photos =
      r.observation_media
        ?.filter((m) => m.media_type === 'image' || m.media_type === null)
        .map((m) => m.media_url) ?? [];

    const videos =
      r.observation_media
        ?.filter((m) => m.media_type === 'video')
        .map((m) => m.media_url) ?? [];

    return {
      id: r.id,
      projectName,
      journeyStartLocation: projectName || 'Trip start',
      location: {
        lat,
        lng,
        name: 'Observation location',
      },
      timestamp,
      date,
      observation: r.observation ?? '',
      observerName,
      userId: r.user_id ?? '',
      photos,
      videos,
      type: r.observation_categories?.type ?? '',
      keywords: [],
    };
  });
}

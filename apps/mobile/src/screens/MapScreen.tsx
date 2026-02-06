import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import type { Region } from 'react-native-maps';
import styles from '../styles/MapScreen.styles';
import { getLatestObservations } from '../database/ObservationManager';
import { getCurrentCoordinates } from '../services/LocationService';

type MapObservation = {
	id: string;
	latitude: number;
	longitude: number;
	description: string;
	createdAt: number;
	category: string | null;
};

const AUTO_REFRESH_MS = 15000;
const MAX_OBSERVATIONS = 200;
const FALLBACK_REGION: Region = {
	latitude: 0,
	longitude: 0,
	latitudeDelta: 60,
	longitudeDelta: 60,
};

function formatTime(timestamp: number | null) {
	if (!timestamp) return 'Never';
	return new Date(timestamp).toLocaleTimeString();
}

function buildRegionFromObservations(observations: MapObservation[]): Region | null {
	if (observations.length === 0) return null;

	let minLat = observations[0].latitude;
	let maxLat = observations[0].latitude;
	let minLng = observations[0].longitude;
	let maxLng = observations[0].longitude;

	for (const obs of observations) {
		minLat = Math.min(minLat, obs.latitude);
		maxLat = Math.max(maxLat, obs.latitude);
		minLng = Math.min(minLng, obs.longitude);
		maxLng = Math.max(maxLng, obs.longitude);
	}

	const latitudeDelta = Math.max(0.02, (maxLat - minLat) * 1.4);
	const longitudeDelta = Math.max(0.02, (maxLng - minLng) * 1.4);

	return {
		latitude: (minLat + maxLat) / 2,
		longitude: (minLng + maxLng) / 2,
		latitudeDelta,
		longitudeDelta,
	};
}

const MapScreen: React.FC = () => {
	const [observations, setObservations] = useState<MapObservation[]>([]);
	const [initialRegion, setInitialRegion] = useState<Region | null>(null);
	const [mapsReady, setMapsReady] = useState(false);
	const [mapsUnavailable, setMapsUnavailable] = useState(false);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [lastUpdated, setLastUpdated] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [mapsModule, setMapsModule] = useState<null | typeof import('react-native-maps')>(null);

	const isFetching = useRef(false);

	const loadObservations = useCallback(async (silent = false) => {
		if (isFetching.current) return;
		isFetching.current = true;

		if (!silent) {
			setLoading(true);
		}

		setError(null);

		try {
			const rows = await getLatestObservations(MAX_OBSERVATIONS);
			const mapped: MapObservation[] = rows
				.filter((row) => row.latitude != null && row.longitude != null)
				.map((row) => ({
					id: row.id,
					latitude: Number(row.latitude),
					longitude: Number(row.longitude),
					description: row.observation ?? 'Observation recorded',
					createdAt: row.created_at,
					category: row.category_id,
				}));

			setObservations(mapped);
			setLastUpdated(Date.now());

			if (!initialRegion) {
				const regionFromObs = buildRegionFromObservations(mapped);
				if (regionFromObs) {
					setInitialRegion(regionFromObs);
				} else {
					try {
						const coords = await getCurrentCoordinates();
						setInitialRegion({
							latitude: coords.latitude,
							longitude: coords.longitude,
							latitudeDelta: 0.04,
							longitudeDelta: 0.04,
						});
					} catch (locationError) {
						console.warn('[MapScreen] Falling back to default region', locationError);
						setInitialRegion(FALLBACK_REGION);
					}
				}
			}
		} catch (err) {
			console.error('[MapScreen] Failed to load observations', err);
			setError('Unable to load latest observations.');
		} finally {
			setLoading(false);
			setRefreshing(false);
			isFetching.current = false;
		}
	}, [initialRegion]);

	const handleRefresh = useCallback(async () => {
		setRefreshing(true);
		await loadObservations(true);
	}, [loadObservations]);

	useEffect(() => {
		loadObservations();
	}, [loadObservations]);

	useEffect(() => {
		if (Constants.appOwnership === 'expo') {
			setMapsUnavailable(true);
			return;
		}

		try {
			const module = require('react-native-maps') as typeof import('react-native-maps');
			setMapsModule(module);
			setMapsReady(true);
		} catch (moduleError) {
			console.warn('[MapScreen] Map module unavailable', moduleError);
			setMapsUnavailable(true);
		}
	}, []);

	useEffect(() => {
		const interval = setInterval(() => {
			loadObservations(true);
		}, AUTO_REFRESH_MS);

		return () => clearInterval(interval);
	}, [loadObservations]);

	useEffect(() => {
		const subscription = AppState.addEventListener('change', (state) => {
			if (state === 'active') {
				loadObservations(true);
			}
		});

		return () => subscription.remove();
	}, [loadObservations]);

	const subtitle = useMemo(() => {
		if (loading) return 'Loading latest observations...';
		return `${observations.length} observations on map`;
	}, [loading, observations.length]);

	const MapViewComponent = mapsModule ? (mapsModule as any).default ?? (mapsModule as any) : null;
	const MarkerComponent = mapsModule
		? (mapsModule as any).Marker ?? (MapViewComponent as any)?.Marker
		: null;

	return (
		<View style={styles.root}>
			<View style={styles.headerRow}>
				<View style={{ flex: 1, paddingRight: 12 }}>
					<Text style={styles.title}>Observation Map</Text>
					<Text style={styles.subtitle}>{subtitle}</Text>
					<Text style={styles.helperText}>Last updated: {formatTime(lastUpdated)}</Text>
					{error ? <Text style={styles.errorText}>{error}</Text> : null}
				</View>

				<Pressable
					accessibilityRole="button"
					onPress={handleRefresh}
					style={styles.refreshButton}
					disabled={refreshing}
				>
					<Text style={styles.refreshText}>{refreshing ? 'Refreshing...' : 'Refresh'}</Text>
				</Pressable>
			</View>

			<View style={styles.mapCard}>
				{mapsUnavailable ? (
					<View style={styles.mapUnavailable}>
						<Text style={styles.mapUnavailableText}>
							Maps require a dev build. Use a custom Expo client to view the live map.
						</Text>
					</View>
				) : !mapsReady || !initialRegion || !MapViewComponent || !MarkerComponent ? (
					<View style={styles.mapLoading}>
						<ActivityIndicator size="large" color="#38BDF8" />
					</View>
				) : (
					<MapViewComponent style={styles.map} initialRegion={initialRegion}>
						{observations.map((obs) => (
							<MarkerComponent
								key={obs.id}
								coordinate={{ latitude: obs.latitude, longitude: obs.longitude }}
								title={obs.category ?? 'Observation'}
								description={obs.description}
							/>
						))}
					</MapViewComponent>
				)}
			</View>

			<View style={styles.footer}>
				<Text style={styles.footerText}>Auto-refreshing every 15 seconds.</Text>
				<Text style={styles.footerText}>{observations.length} markers</Text>
			</View>
		</View>
	);
};

export default MapScreen;

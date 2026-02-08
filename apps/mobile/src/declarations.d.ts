declare module '*.png';
declare module '*.jpg';
declare module '*.jpeg';
declare module '*.svg';

declare module 'wake-word-engine' {
	export function useWakeWord(
		callback: (confidence: number) => void,
		enabled?: boolean
	): void;
}
declare module '*.png';
declare module '*.jpg';
declare module '*.jpeg';
declare module '*.svg';

/**
 * String matching utilities for wake word detection
 *
 * Provides fuzzy matching capabilities to improve wake word detection accuracy
 * by accounting for speech recognition errors, accents, and variations.
 */

/**
 * Calculate Levenshtein distance between two strings
 * Used to measure similarity when speech recognition makes minor errors
 *
 * @param str1 First string
 * @param str2 Second string
 * @returns Number of single-character edits required to transform str1 into str2
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;

  // Create matrix
  const matrix: number[][] = Array(len1 + 1)
    .fill(null)
    .map(() => Array(len2 + 1).fill(0));

  // Initialize first column and row
  for (let i = 0; i <= len1; i++) {
    matrix[i][0] = i;
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  // Fill matrix
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1, // deletion
        matrix[i][j - 1] + 1, // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return matrix[len1][len2];
}

/**
 * Calculate similarity score between two strings (0-1)
 * 1.0 = identical, 0.0 = completely different
 */
export function similarityScore(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const distance = levenshteinDistance(str1, str2);

  if (longer.length === 0) {
    return 1.0;
  }

  return (longer.length - distance) / longer.length;
}

/**
 * Normalize text for comparison
 * - Lowercase
 * - Remove extra whitespace
 * - Remove punctuation
 * - Trim
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '') // Remove punctuation
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

/**
 * Check if text contains wake word with fuzzy matching
 *
 * @param text Recognized speech text
 * @param wakeWord Target wake word
 * @param threshold Similarity threshold (0-1), default 0.85
 * @returns Object with match status and confidence
 */
export interface WakeWordMatch {
  isMatch: boolean;
  confidence: number;
  matchedText?: string;
  position?: number;
}

export function detectWakeWord(
  text: string,
  wakeWord: string,
  threshold: number = 0.85
): WakeWordMatch {
  const normalizedText = normalizeText(text);
  const normalizedWakeWord = normalizeText(wakeWord);

  // Exact match (highest confidence)
  if (normalizedText.includes(normalizedWakeWord)) {
    const position = normalizedText.indexOf(normalizedWakeWord);
    return {
      isMatch: true,
      confidence: 1.0,
      matchedText: normalizedWakeWord,
      position,
    };
  }

  // Fuzzy match - check all word windows
  const words = normalizedText.split(' ');
  const wakeWordLength = normalizedWakeWord.split(' ').length;

  let bestMatch: WakeWordMatch = {
    isMatch: false,
    confidence: 0,
  };

  // Sliding window to check all possible phrase positions
  for (let i = 0; i <= words.length - wakeWordLength; i++) {
    const window = words.slice(i, i + wakeWordLength).join(' ');
    const similarity = similarityScore(window, normalizedWakeWord);

    if (similarity > bestMatch.confidence) {
      bestMatch = {
        isMatch: similarity >= threshold,
        confidence: similarity,
        matchedText: window,
        position: i,
      };
    }
  }

  // Also check individual words for single-word wake words
  if (wakeWordLength === 1) {
    words.forEach((word, index) => {
      const similarity = similarityScore(word, normalizedWakeWord);
      if (similarity > bestMatch.confidence) {
        bestMatch = {
          isMatch: similarity >= threshold,
          confidence: similarity,
          matchedText: word,
          position: index,
        };
      }
    });
  }

  return bestMatch;
}

/**
 * Common wake word variations and phonetic similarities
 * Useful for detecting common misrecognitions
 */
export const WAKE_WORD_VARIATIONS: Record<string, string[]> = {
  'hey wade': ['hey wait', 'hey wade', 'a wade', 'hey way', 'hey waid', 'hey weighed'],
  alexa: ['alex', 'a lexa', 'alexis'],
  siri: ['seri', 'syria', 'serie'],
  'ok google': ['okay google', 'ok googol', 'okay googol'],
};

/**
 * Check if text matches any known variation of the wake word
 */
export function detectWakeWordWithVariations(
  text: string,
  wakeWord: string,
  threshold: number = 0.85
): WakeWordMatch {
  const _normalizedText = normalizeText(text);
  const _normalizedWakeWord = normalizeText(wakeWord);

  // Check primary wake word
  const primaryMatch = detectWakeWord(text, wakeWord, threshold);
  if (primaryMatch.isMatch) {
    return primaryMatch;
  }

  // Check known variations
  const variations = WAKE_WORD_VARIATIONS[_normalizedWakeWord] || [];
  for (const variation of variations) {
    const variationMatch = detectWakeWord(text, variation, threshold);
    if (variationMatch.isMatch) {
      return {
        ...variationMatch,
        confidence: variationMatch.confidence * 0.95, // Slightly lower confidence for variations
      };
    }
  }

  return primaryMatch;
}

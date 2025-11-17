import { detectWakeWordWithVariations } from '../../apps/mobile/src/utils/stringMatching';

describe('wake phrase multi-stage detection', () => {
  const PHRASE = 'hey wade start recording';

  it('detects the full wake phrase confidently', () => {
    const match = detectWakeWordWithVariations('hey wade start recording now', PHRASE, 0.9);

    expect(match.isMatch).toBe(true);
    expect(match.stage).toBe('full');
    expect(match.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it('detects prefix stage when only the lead-in is spoken', () => {
    const match = detectWakeWordWithVariations('hey wade can you hear me', PHRASE, 0.85);

    expect(match.stage).toBe('prefix');
    expect(match.isMatch).toBe(true);
    expect(match.segments?.prefix?.confidence ?? 0).toBeGreaterThan(0.8);
  });

  it('handles pronunciation variations for the full phrase', () => {
    const match = detectWakeWordWithVariations('hey wait start recording please', PHRASE, 0.85);

    expect(match.isMatch).toBe(true);
    expect(match.stage).toBe('full');
    expect(match.source).toBe('profile');
  });
});

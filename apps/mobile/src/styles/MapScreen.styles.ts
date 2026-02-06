import { StyleSheet } from 'react-native';

const TOKENS = {
  bg: '#020617',
  card: '#0F172A',
  cardBorder: '#1E293B',
  text: '#F9FAFB',
  mutedText: '#94A3B8',
  accent: '#38BDF8',
  marker: '#F97316',
  error: '#F87171',
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: TOKENS.bg,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: TOKENS.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: TOKENS.mutedText,
  },
  refreshButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TOKENS.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: TOKENS.card,
  },
  refreshText: {
    fontSize: 12,
    fontWeight: '600',
    color: TOKENS.text,
  },
  helperText: {
    fontSize: 11,
    color: TOKENS.mutedText,
    marginTop: 4,
  },
  errorText: {
    fontSize: 12,
    color: TOKENS.error,
    marginTop: 6,
  },
  mapCard: {
    flex: 1,
    backgroundColor: TOKENS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOKENS.cardBorder,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  mapLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapUnavailable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  mapUnavailableText: {
    fontSize: 12,
    color: TOKENS.mutedText,
    textAlign: 'center',
    lineHeight: 18,
  },
  footer: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerText: {
    fontSize: 11,
    color: TOKENS.mutedText,
  },
});

export default styles;

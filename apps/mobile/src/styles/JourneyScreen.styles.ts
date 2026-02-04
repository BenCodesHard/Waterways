import { StyleSheet } from 'react-native';
import { colors } from './colors';
import { typography } from './typography';
import { spacing } from './spacing';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.primaryDark,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  title: {
    ...typography.headingLg,
    color: colors.surface,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.xl,
  },
  primaryButton: {
    marginTop: spacing.md,
  },
  secondaryButton: {
    marginTop: spacing.md,
    // PrimaryButton itself has base styling; if you want a different look,
    // you can override colors here later.
  },
  wakeWordIndicator: {
    ...typography.body,
    color: '#38bdf8',
    backgroundColor: '#0f172a',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.md,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#1e3a5f',
  },
  recordingIndicator: {
    backgroundColor: '#7f1d1d',
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  recordingText: {
    ...typography.body,
    color: '#fecaca',
    textAlign: 'center',
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
});

export default styles;

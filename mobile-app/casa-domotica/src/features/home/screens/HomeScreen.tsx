import { StyleSheet, View } from 'react-native';
import { ThemedText } from '../../../shared/components/ThemedText';
import { tokens } from '../../../shared/theme/tokens';

/**
 * C08: Non-integrated home base screen.
 * Displays connection status clearly without claiming the house is connected.
 */
export function HomeScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <ThemedText variant="title">Casa Domótica</ThemedText>
        <ThemedText variant="body" color="secondary" style={styles.message}>
          La aplicación está en modo base. El backend no está conectado todavía.
        </ThemedText>
        <View style={styles.statusPill}>
          <ThemedText variant="caption" color="secondary">
            Estado: desconectado (C08)
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.colors.background,
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.xl,
  },
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.borderRadius.card,
    padding: tokens.spacing.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  message: {
    marginTop: tokens.spacing.md,
  },
  statusPill: {
    marginTop: tokens.spacing.md,
    alignSelf: 'flex-start',
    backgroundColor: tokens.colors.pendingBackground,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
    borderRadius: tokens.borderRadius.button,
  },
});

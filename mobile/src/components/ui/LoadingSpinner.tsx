import React from 'react';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Typography } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';

interface LoadingSpinnerProps {
  size?: 'small' | 'large';
  color?: string;
  fullScreen?: boolean;
  /** Announced to assistive tech; shown on screen for full-screen loads. */
  label?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'large',
  color,
  fullScreen = false,
  label,
}) => {
  const { colors } = useAppTheme();
  const spinnerColor = color || colors.accent;

  if (fullScreen) {
    return (
      <View
        style={[styles.fullScreen, { backgroundColor: colors.background }]}
        accessibilityRole="progressbar"
        accessibilityLabel={label ?? 'Loading'}
      >
        <ActivityIndicator size={size} color={spinnerColor} />
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          {label ?? 'Loading…'}
        </Text>
      </View>
    );
  }

  return (
    <ActivityIndicator
      size={size}
      color={spinnerColor}
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
    />
  );
};

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
  },
  label: {
    fontSize: Typography.fontSize.sm,
  },
});
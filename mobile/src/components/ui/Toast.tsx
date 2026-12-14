import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Typography } from '../../constants/typography';
import { Spacing, BorderRadius } from '../../constants/spacing';
import Animated, {
  SlideInDown,
  SlideOutUp,
} from 'react-native-reanimated';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AppIcon, AppIconName } from '../shared/AppIcon';

interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  visible: boolean;
  /** Milliseconds before auto-dismiss. Errors persist by default. */
  duration?: number;
  onHide?: () => void;
}

const TYPE_LABELS: Record<NonNullable<ToastProps['type']>, string> = {
  success: 'Success',
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
};

export const Toast: React.FC<ToastProps> = ({
  message,
  type = 'info',
  visible,
  duration,
  onHide,
}) => {
  const { colors } = useAppTheme();
  const resolvedDuration = duration ?? (type === 'error' ? 0 : 3000);

  useEffect(() => {
    if (visible && resolvedDuration > 0) {
      const timer = setTimeout(() => {
        onHide?.();
      }, resolvedDuration);
      return () => clearTimeout(timer);
    }
  }, [visible, resolvedDuration, onHide]);

  const tone = {
    success: { color: colors.successDark, background: colors.successLight, icon: 'check' as AppIconName },
    error: { color: colors.errorDark, background: colors.errorLight, icon: 'alert' as AppIconName },
    warning: { color: colors.warningDark, background: colors.warningLight, icon: 'alert' as AppIconName },
    info: { color: colors.infoDark, background: colors.infoLight, icon: 'notifications' as AppIconName },
  }[type];

  if (!visible) return null;

  return (
    <Animated.View
      entering={SlideInDown.duration(300).springify()}
      exiting={SlideOutUp.duration(200)}
      accessibilityRole="alert"
      accessibilityLiveRegion={type === 'error' ? 'assertive' : 'polite'}
      accessibilityLabel={`${TYPE_LABELS[type]}: ${message}`}
      style={[
        styles.container,
        {
          backgroundColor: colors.panel,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: tone.background }]}>
        <AppIcon name={tone.icon} size={18} color={tone.color} />
      </View>
      <Text style={[styles.message, { color: colors.textPrimary }]}>{message}</Text>
      {onHide ? (
        <Pressable
          onPress={onHide}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          hitSlop={4}
          style={({ pressed }) => [styles.dismiss, pressed && styles.dismissPressed]}
        >
          <AppIcon name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    left: Spacing.base,
    right: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.xs,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    zIndex: 1000,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flex: 1,
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.medium,
    lineHeight: 22,
  },
  dismiss: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissPressed: {
    opacity: 0.6,
  },
});
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { format } from 'date-fns';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { useAppTheme } from '../../hooks/useAppTheme';
import { Spacing } from '../../constants/spacing';
import { Typography } from '../../constants/typography';
import { Notification } from '../../types/api';

interface NotificationCardProps {
  notification: Notification;
  onPress?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}

function getBadgeVariant(type: Notification['type']): 'success' | 'warning' | 'error' | 'info' {
  switch (type) {
    case 'ERROR':
      return 'error';
    case 'WARNING':
      return 'warning';
    case 'SUCCESS':
      return 'success';
    default:
      return 'info';
  }
}

export const NotificationCard: React.FC<NotificationCardProps> = ({
  notification,
  onPress,
  onDelete,
  deleting = false,
}) => {
  const { colors } = useAppTheme();
  const message = notification.description ?? notification.message ?? '';

  return (
    <Card style={[styles.card, !notification.read ? { borderLeftWidth: 3, borderLeftColor: colors.accent } : null]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${notification.read ? '' : 'Unread '}${notification.title}`}
        accessibilityHint={onPress ? 'Marks this notification as read' : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={styles.content}
      >
        <View style={styles.header}>
          <Badge label={notification.type} variant={getBadgeVariant(notification.type)} size="sm" />
          <Text style={[styles.date, { color: colors.textTertiary }]}>
            {format(new Date(notification.createdAt), 'MMM d, h:mm a')}
          </Text>
        </View>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{notification.title}</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      </TouchableOpacity>

      {(!notification.read && onPress) || onDelete ? (
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          {!notification.read && onPress ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Mark ${notification.title} as read`}
              onPress={onPress}
              style={styles.action}
            >
              <Text style={[styles.actionText, { color: colors.accent }]}>Mark read</Text>
            </TouchableOpacity>
          ) : null}
          {onDelete ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Delete ${notification.title}`}
              accessibilityState={{ disabled: deleting, busy: deleting }}
              disabled={deleting}
              onPress={onDelete}
              style={styles.action}
            >
              <Text style={[styles.actionText, { color: deleting ? colors.textTertiary : colors.error }]}>
                {deleting ? 'Deleting…' : 'Delete'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.md,
    padding: 0,
    overflow: 'hidden',
  },
  content: {
    padding: Spacing.base,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  date: {
    fontSize: Typography.fontSize.xs,
  },
  title: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    marginBottom: Spacing.xs,
  },
  message: {
    fontSize: Typography.fontSize.sm,
    lineHeight: 20,
  },
  actions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  action: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 88,
    paddingHorizontal: Spacing.base,
  },
  actionText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
  },
});

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface RecentSessionCardProps {
  title: string;
  duration: string;
  date: string;
  onPress?: () => void;
}

export function RecentSessionCard({
  title,
  duration,
  date,
  onPress,
}: RecentSessionCardProps) {
  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>
          {duration} • {date}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2C2C2E',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 4,
  },
  subtitle: {
    color: '#8E8E93',
    fontSize: 13,
  },
});

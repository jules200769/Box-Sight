import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type SessionType = 'training' | 'sparring' | 'shadow';

interface SessionListItemProps {
  type: SessionType;
  title: string;
  duration: string;
  time: string;
  onPress?: () => void;
  onLongPress?: () => void;
}

const sessionConfig: Record<
  SessionType,
  { icon: keyof typeof MaterialCommunityIcons.glyphMap; color: string }
> = {
  training: { icon: 'dumbbell', color: '#FF3B30' },
  sparring: { icon: 'boxing-glove', color: '#007AFF' },
  shadow: { icon: 'ghost', color: '#AF52DE' },
};

export function SessionListItem({
  type,
  title,
  duration,
  time,
  onPress,
  onLongPress,
}: SessionListItemProps) {
  const config = sessionConfig[type];

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
    >
      <View style={[styles.iconContainer, { backgroundColor: config.color }]}>
        <MaterialCommunityIcons name={config.icon} size={20} color="#FFFFFF" />
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>
          {duration} • {time}
        </Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color="#3A3A3C" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 2,
  },
  subtitle: {
    color: '#8E8E93',
    fontSize: 13,
  },
});

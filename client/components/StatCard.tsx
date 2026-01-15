import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface StatCardProps {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  iconColor: string;
  label: string;
  value: string | number;
}

export function StatCard({ icon, iconColor, label, value }: StatCardProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <MaterialCommunityIcons name={icon} size={16} color={iconColor} />
      </View>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 12,
    minWidth: 80,
    flex: 1,
  },
  iconContainer: {
    marginBottom: 4,
  },
  label: {
    color: '#8E8E93',
    fontSize: 11,
    marginBottom: 2,
  },
  value: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '600',
  },
});

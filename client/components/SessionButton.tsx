import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  ImageSourcePropType,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

interface SessionButtonProps {
  title?: string;
  subtitle?: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  backgroundColor?: string;
  iconBackgroundColor?: string;
  badge?: string;
  backgroundImage?: ImageSourcePropType;
  onPress?: () => void;
}

export function SessionButton({
  title,
  subtitle,
  icon,
  backgroundColor,
  iconBackgroundColor,
  badge,
  backgroundImage,
  onPress,
}: SessionButtonProps) {
  // Check if we have any content to show
  const hasContent = title || subtitle || icon;

  const content = hasContent ? (
    <>
      <View style={styles.leftContent}>
        {icon && (
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: iconBackgroundColor || 'rgba(255,255,255,0.2)' },
            ]}
          >
            <MaterialCommunityIcons name={icon} size={24} color="#FFFFFF" />
            {badge && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            )}
          </View>
        )}
        {(title || subtitle) && (
          <View style={styles.textContainer}>
            {title && <Text style={styles.title}>{title}</Text>}
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
        )}
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color="#FFFFFF" />
    </>
  ) : null;

  // When background image is provided, use ImageBackground
  if (backgroundImage) {
    return (
      <TouchableOpacity
        style={styles.touchable}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <ImageBackground
          source={backgroundImage}
          style={[styles.container, !hasContent && styles.imageOnlyContainer]}
          imageStyle={styles.imageStyle}
          resizeMode="cover"
        >
          {hasContent ? (
            <LinearGradient
              colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.7)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.gradient}
            >
              {content}
            </LinearGradient>
          ) : (
            <View style={styles.imageOnlyGradient} />
          )}
        </ImageBackground>
      </TouchableOpacity>
    );
  }

  // Fallback to solid color background
  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: backgroundColor || '#1C1C1E' }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  touchable: {
    marginBottom: 12,
    marginHorizontal: -3,
    borderRadius: 16,
    overflow: 'hidden',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    marginHorizontal: -3,
    overflow: 'hidden',
  },
  imageOnlyContainer: {
    padding: 0,
    height: 120,
  },
  imageStyle: {
    borderRadius: 16,
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  imageOnlyGradient: {
    flex: 1,
  },
  leftContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  badge: {
    position: 'absolute',
    top: -4,
    left: -4,
    backgroundColor: '#FFD700',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeText: {
    color: '#000000',
    fontSize: 10,
    fontWeight: '700',
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 2,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
  },
});

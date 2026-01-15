import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '@/constants/theme';
import { ThemedText } from '@/components/ThemedText';

interface VideoPlayerProps {
  uri: string | null;
  style?: object;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const VIDEO_HEIGHT = (SCREEN_WIDTH - Spacing.lg * 2) * (9 / 16);

export function VideoPlayer({ uri, style }: VideoPlayerProps) {
  const [error, setError] = useState(false);

  // Create video player with the uri
  const player = useVideoPlayer(uri ?? '', (player) => {
    player.loop = false;
  });

  // Listen for errors
  useEffect(() => {
    if (!uri) return;

    const subscription = player.addListener('statusChange', (status) => {
      if (status.error) {
        setError(true);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [player, uri]);

  // No video placeholder
  if (!uri) {
    return (
      <View style={[styles.container, styles.placeholder, style]}>
        <MaterialCommunityIcons
          name="video-off-outline"
          size={48}
          color={Colors.dark.textSecondary}
        />
        <ThemedText style={styles.placeholderText}>
          No video recorded
        </ThemedText>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View style={[styles.container, styles.placeholder, style]}>
        <MaterialCommunityIcons
          name="alert-circle-outline"
          size={48}
          color={Colors.dark.danger}
        />
        <ThemedText style={styles.placeholderText}>
          Failed to load video
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls
        allowsFullscreen
        allowsPictureInPicture
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: VIDEO_HEIGHT,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    backgroundColor: Colors.dark.backgroundDefault,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.md,
    fontSize: 15,
  },
});

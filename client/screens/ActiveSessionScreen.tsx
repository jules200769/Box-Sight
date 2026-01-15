import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useCreateSession } from '../lib/hooks/useSessions';
import type { SessionType } from '../lib/api';

const sessionConfig: Record<
  SessionType,
  { title: string; color: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }
> = {
  training: { title: 'Training Session', color: '#FF3B30', icon: 'dumbbell' },
  sparring: { title: 'Sparring Session', color: '#007AFF', icon: 'boxing-glove' },
  shadow: { title: 'Shadow Boxing', color: '#AF52DE', icon: 'ghost' },
};

export function ActiveSessionScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const sessionType: SessionType = route.params?.type ?? 'training';
  const config = sessionConfig[sessionType];

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] = useMicrophonePermissions();
  const [isRecording, setIsRecording] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const videoUriRef = useRef<string | null>(null);

  const createSession = useCreateSession();

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startRecording = async () => {
    setIsRecording(true);
    startTimeRef.current = Date.now();
    
    // Start timer
    timerRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);

    // Start video recording
    if (cameraRef.current) {
      try {
        // recordAsync returns a promise that resolves when stopRecording is called
        const video = await cameraRef.current.recordAsync();
        if (video?.uri) {
          videoUriRef.current = video.uri;
        }
      } catch (error) {
        console.error('Video recording failed:', error);
      }
    }
  };

  const stopRecording = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    setIsSaving(true);
    
    // Stop video recording - this will cause recordAsync() to resolve
    if (cameraRef.current) {
      cameraRef.current.stopRecording();
    }
    
    setIsRecording(false);

    // Wait a moment for the video URI to be set
    await new Promise(resolve => setTimeout(resolve, 500));

    // Save session to database with video URI
    try {
      await createSession.mutateAsync({
        type: sessionType,
        duration: elapsedTime,
        videoUri: videoUriRef.current ?? undefined,
      });

      const hasVideo = !!videoUriRef.current;
      Alert.alert(
        'Session Saved!',
        `Your ${config.title.toLowerCase()} has been saved.\nDuration: ${formatTime(elapsedTime)}${hasVideo ? '\nVideo recorded successfully!' : ''}`,
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save session. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (isRecording) {
      Alert.alert(
        'Cancel Session?',
        'Your recording will be lost.',
        [
          { text: 'Keep Recording', style: 'cancel' },
          {
            text: 'Cancel Session',
            style: 'destructive',
            onPress: () => {
              if (timerRef.current) {
                clearInterval(timerRef.current);
              }
              // Stop video recording without saving
              if (cameraRef.current) {
                cameraRef.current.stopRecording();
              }
              navigation.goBack();
            },
          },
        ]
      );
    } else {
      navigation.goBack();
    }
  };

  // Request both permissions
  const requestAllPermissions = async () => {
    await requestCameraPermission();
    await requestMicrophonePermission();
  };

  // Permission handling
  if (!cameraPermission || !microphonePermission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color="#FF3B30" />
      </View>
    );
  }

  if (!cameraPermission.granted || !microphonePermission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.permissionContainer}>
          <MaterialCommunityIcons name="camera-off" size={64} color="#8E8E93" />
          <Text style={styles.permissionTitle}>Permissions Needed</Text>
          <Text style={styles.permissionText}>
            BoxR needs camera and microphone access to record your training sessions.
          </Text>
          <TouchableOpacity
            style={[styles.permissionButton, { backgroundColor: config.color }]}
            onPress={requestAllPermissions}
          >
            <Text style={styles.permissionButtonText}>Enable Permissions</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backButton} onPress={handleCancel}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Camera View - no children allowed */}
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing="back"
        mode="video"
      />

      {/* Header Overlay - positioned absolutely on top of camera */}
      <SafeAreaView style={styles.overlay} edges={['top']} pointerEvents="box-none">
        <View style={styles.header}>
          <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
            <MaterialCommunityIcons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={[styles.sessionBadge, { backgroundColor: config.color }]}>
            <MaterialCommunityIcons
              name={config.icon}
              size={16}
              color="#FFFFFF"
            />
            <Text style={styles.sessionBadgeText}>{config.title}</Text>
          </View>

          <View style={styles.placeholder} />
        </View>

        {/* Timer */}
        <View style={styles.timerContainer}>
          {isRecording && <View style={styles.recordingDot} />}
          <Text style={styles.timer}>{formatTime(elapsedTime)}</Text>
        </View>
      </SafeAreaView>

      {/* Bottom Controls - positioned absolutely on top of camera */}
      <SafeAreaView style={styles.bottomOverlay} edges={['bottom']} pointerEvents="box-none">
        <View style={styles.controls}>
          {!isRecording ? (
            <TouchableOpacity
              style={[styles.startButton, { backgroundColor: config.color }]}
              onPress={startRecording}
            >
              <MaterialCommunityIcons
                name="record-circle"
                size={32}
                color="#FFFFFF"
              />
              <Text style={styles.startButtonText}>Start Recording</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.stopButton}
              onPress={stopRecording}
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={styles.stopButtonText}>Saving...</Text>
                </>
              ) : (
                <>
                  <View style={styles.stopIcon} />
                  <Text style={styles.stopButtonText}>Stop & Save</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {!isRecording && (
          <Text style={styles.hint}>
            Position your phone to capture your full body
          </Text>
        )}
      </SafeAreaView>
    </View>
  );
}

import { ActivityIndicator } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  cancelButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  sessionBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  placeholder: {
    width: 44,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    gap: 8,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF3B30',
  },
  timer: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: 20,
  },
  controls: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,59,48,0.9)',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    gap: 12,
  },
  stopIcon: {
    width: 24,
    height: 24,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  stopButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  hint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 16,
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  permissionTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    marginTop: 24,
    marginBottom: 12,
  },
  permissionText: {
    color: '#8E8E93',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 32,
  },
  permissionButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  backButton: {
    marginTop: 16,
    paddingVertical: 12,
  },
  backButtonText: {
    color: '#007AFF',
    fontSize: 15,
  },
});

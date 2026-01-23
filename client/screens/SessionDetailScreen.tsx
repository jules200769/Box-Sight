import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Card } from '@/components/Card';
import { VideoPlayer } from '@/components/VideoPlayer';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/theme';
import { api, SessionType, AnalysisResult } from '@/lib/api';
import { useSession } from '@/lib/hooks/useSessions';
import type { Session } from '@/lib/hooks/useSessions';

type RootStackParamList = {
  SessionDetail: { sessionId: string };
};

type SessionDetailRouteProp = RouteProp<RootStackParamList, 'SessionDetail'>;

// Session type configuration
const sessionConfig: Record<
  SessionType,
  { icon: keyof typeof MaterialCommunityIcons.glyphMap; color: string; name: string }
> = {
  training: { icon: 'dumbbell', color: '#FF3B30', name: 'Training' },
  sparring: { icon: 'boxing-glove', color: '#007AFF', name: 'Sparring' },
  shadow: { icon: 'ghost', color: '#AF52DE', name: 'Shadow Boxing' },
};

// Generate mock analysis data based on session
function generateMockAnalysis(session: Session) {
  const type = session.type;

  const stats = {
    punchesThrown: 0,
    defensiveMoves: 0,
    footworkScore: 0,
    timing: 0,
  };

  const techniques = [
    { name: 'Jab', count: 0, quality: '-' },
    { name: 'Cross', count: 0, quality: '-' },
    { name: 'Hook', count: 0, quality: '-' },
    { name: 'Uppercut', count: 0, quality: '-' },
  ];

  return {
    summary: session.feedback || 'Analyse nog niet uitgevoerd. Klik op "Analyze Video with AI" om je sessie te analyseren.',
    userStyle: {
      stance: '',
      strengths: [],
      weaknesses: [],
      overallRating: 0,
    },
    stats,
    techniques,
    recommendations: [],
  };
}

export function SessionDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute<SessionDetailRouteProp>();
  const { sessionId } = route.params;
  const queryClient = useQueryClient();

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState('');

  const {
    data: session,
    isLoading,
    error,
  } = useSession(sessionId);

  // Fetch existing analysis
  const { data: existingAnalysis, isLoading: isLoadingAnalysis } = useQuery({
    queryKey: ['sessionAnalysis', sessionId],
    queryFn: () => api.getSessionAnalysis(sessionId),
    enabled: !!session,
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getQualityColor = (quality: string) => {
    switch (quality.toLowerCase()) {
      case 'excellent':
        return Colors.dark.success;
      case 'good':
        return Colors.dark.primary;
      case 'needs work':
        return Colors.dark.warning;
      default:
        return Colors.dark.textSecondary;
    }
  };

  const handleShare = async () => {
    if (!session) return;

    const config = sessionConfig[session.type];
    const shareText = `🥊 boxR ${config.name} Session
📅 ${formatDate(session.createdAt)}
⏱️ Duration: ${formatDuration(session.duration)}
${session.score ? `⭐ Score: ${session.score}/10` : ''}

Train hard, fight easy! 💪`;

    const isAvailable = await Sharing.isAvailableAsync();
    if (isAvailable) {
      // Since expo-sharing needs a file, we'll use Alert for now
      Alert.alert('Share Session', shareText, [
        { text: 'Copy', onPress: () => {} },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else {
      Alert.alert('Sharing not available', 'Sharing is not available on this device.');
    }
  };

  const handleAnalyzeVideo = async () => {
    if (!session || !session.videoUri) {
      Alert.alert('No Video', 'This session does not have a video to analyze.');
      return;
    }

    setIsAnalyzing(true);
    setAnalyzeProgress('Uploading video...');

    try {
      // Step 1: Upload video to Supabase Storage
      setAnalyzeProgress('Uploading video to cloud...');
      const videoUrl = await api.uploadVideoToStorage(session.videoUri);

      // Step 2: Send to analysis API
      setAnalyzeProgress('Analyzing video with AI...');
      await api.analyzeSession(sessionId, videoUrl);

      // Step 3: Refresh data
      setAnalyzeProgress('Finalizing...');
      await queryClient.invalidateQueries({ queryKey: ['sessionAnalysis', sessionId] });
      await queryClient.invalidateQueries({ queryKey: ['session', sessionId] });

      Alert.alert('Analysis Complete', 'Your video has been analyzed successfully!');
    } catch (err) {
      console.error('Analysis error:', err);
      Alert.alert(
        'Analysis Failed',
        err instanceof Error ? err.message : 'Failed to analyze video. Please try again.'
      );
    } finally {
      setIsAnalyzing(false);
      setAnalyzeProgress('');
    }
  };

  if (isLoading || isLoadingAnalysis) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.dark.primary} />
          <ThemedText style={styles.loadingText}>
            {isLoadingAnalysis ? 'Loading analysis...' : 'Loading session...'}
          </ThemedText>
        </View>
      </ThemedView>
    );
  }

  if (error || !session) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.centered}>
          <MaterialCommunityIcons
            name="alert-circle"
            size={48}
            color={Colors.dark.textSecondary}
          />
          <ThemedText style={styles.errorText}>Session not found</ThemedText>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <ThemedText style={styles.backButtonText}>Go Back</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  const config = sessionConfig[session.type];
  // Use real analysis if available, otherwise fall back to mock
  const analysis = existingAnalysis || generateMockAnalysis(session);
  const hasRealAnalysis = !!existingAnalysis;

  return (
    <ThemedView style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="chevron-left" size={28} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <View style={[styles.typeBadge, { backgroundColor: config.color }]}>
            <MaterialCommunityIcons name={config.icon} size={16} color="#FFFFFF" />
            <ThemedText style={styles.typeBadgeText}>{config.name}</ThemedText>
          </View>
        </View>
        <TouchableOpacity style={styles.headerButton} onPress={handleShare}>
          <MaterialCommunityIcons name="share-variant" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Session Header Info */}
        <View style={styles.sessionHeader}>
          <ThemedText style={styles.sessionDate}>
            {formatDate(session.createdAt)}
          </ThemedText>
          <View style={styles.sessionMeta}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={14}
              color={Colors.dark.textSecondary}
            />
            <ThemedText style={styles.sessionTime}>
              {formatTime(session.createdAt)}
            </ThemedText>
          </View>
        </View>

        {/* Video Section */}
        <View style={styles.videoSection}>
          <VideoPlayer uri={session.videoUri} />
        </View>

        {/* Analyze Video Button */}
        {session.videoUri && (
          <TouchableOpacity
            style={[
              styles.analyzeButton,
              { backgroundColor: hasRealAnalysis ? Colors.dark.backgroundSecondary : config.color },
              isAnalyzing && styles.analyzeButtonDisabled,
            ]}
            onPress={handleAnalyzeVideo}
            disabled={isAnalyzing}
          >
            {isAnalyzing ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <ThemedText style={styles.analyzeButtonText}>
                  {analyzeProgress || 'Analyzing...'}
                </ThemedText>
              </>
            ) : (
              <>
                <MaterialCommunityIcons
                  name={hasRealAnalysis ? 'refresh' : 'brain'}
                  size={20}
                  color="#FFFFFF"
                />
                <ThemedText style={styles.analyzeButtonText}>
                  {hasRealAnalysis ? 'Re-analyze Video' : 'Analyze Video with AI'}
                </ThemedText>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Analysis Status Badge */}
        {hasRealAnalysis && (
          <View style={styles.analysisBadge}>
            <MaterialCommunityIcons
              name="check-circle"
              size={14}
              color={Colors.dark.success}
            />
            <ThemedText style={styles.analysisBadgeText}>
              AI Analysis Complete
            </ThemedText>
          </View>
        )}

        {/* Quick Stats */}
        <View style={styles.quickStats}>
          <View style={styles.quickStatItem}>
            <MaterialCommunityIcons
              name="timer-outline"
              size={24}
              color={config.color}
            />
            <ThemedText style={styles.quickStatValue}>
              {formatDuration(session.duration)}
            </ThemedText>
            <ThemedText style={styles.quickStatLabel}>Duration</ThemedText>
          </View>
          {session.score && (
            <View style={styles.quickStatItem}>
              <MaterialCommunityIcons
                name="star"
                size={24}
                color={Colors.dark.warning}
              />
              <ThemedText style={styles.quickStatValue}>
                {session.score}/10
              </ThemedText>
              <ThemedText style={styles.quickStatLabel}>Score</ThemedText>
            </View>
          )}
        </View>

        {/* Summary Card */}
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={20}
              color={Colors.dark.primary}
            />
            <ThemedText style={styles.cardTitle}>Summary</ThemedText>
          </View>
          <ThemedText style={styles.summaryText}>{analysis.summary}</ThemedText>
        </Card>

        {/* Performance Stats */}
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons
              name="chart-line"
              size={20}
              color={Colors.dark.primary}
            />
            <ThemedText style={styles.cardTitle}>Performance Stats</ThemedText>
          </View>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>
                {analysis.stats.punchesThrown}
              </ThemedText>
              <ThemedText style={styles.statLabel}>Punches</ThemedText>
            </View>
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>
                {analysis.stats.defensiveMoves}
              </ThemedText>
              <ThemedText style={styles.statLabel}>Defense</ThemedText>
            </View>
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>
                {analysis.stats.footworkScore}/10
              </ThemedText>
              <ThemedText style={styles.statLabel}>Footwork</ThemedText>
            </View>
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>
                {analysis.stats.timing}/10
              </ThemedText>
              <ThemedText style={styles.statLabel}>Timing</ThemedText>
            </View>
          </View>
        </Card>

        {/* Technique Breakdown */}
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons
              name="boxing-glove"
              size={20}
              color={Colors.dark.primary}
            />
            <ThemedText style={styles.cardTitle}>Technique Breakdown</ThemedText>
          </View>
          {analysis.techniques.map((technique, index) => (
            <View key={index} style={styles.techniqueRow}>
              <View style={styles.techniqueInfo}>
                <ThemedText style={styles.techniqueName}>
                  {technique.name}
                </ThemedText>
                <ThemedText style={styles.techniqueCount}>
                  {technique.count}x
                </ThemedText>
              </View>
              <View
                style={[
                  styles.qualityBadge,
                  { backgroundColor: getQualityColor(technique.quality) + '20' },
                ]}
              >
                <ThemedText
                  style={[
                    styles.qualityText,
                    { color: getQualityColor(technique.quality) },
                  ]}
                >
                  {technique.quality}
                </ThemedText>
              </View>
            </View>
          ))}
        </Card>

        {/* Fighting Style */}
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons
              name="account"
              size={20}
              color={Colors.dark.primary}
            />
            <ThemedText style={styles.cardTitle}>Your Fighting Style</ThemedText>
          </View>
          <View style={styles.stanceRow}>
            <ThemedText style={styles.stanceLabel}>Stance:</ThemedText>
            <ThemedText style={styles.stanceValue}>
              {analysis.userStyle.stance}
            </ThemedText>
          </View>
          <View style={styles.ratingRow}>
            <ThemedText style={styles.ratingLabel}>Overall Rating:</ThemedText>
            <View style={styles.ratingBadge}>
              <ThemedText style={styles.ratingValue}>
                {analysis.userStyle.overallRating}/10
              </ThemedText>
            </View>
          </View>

          <ThemedText style={styles.sectionLabel}>Strengths</ThemedText>
          {analysis.userStyle.strengths.map((strength, index) => (
            <View key={index} style={styles.listItem}>
              <MaterialCommunityIcons
                name="check-circle"
                size={16}
                color={Colors.dark.success}
              />
              <ThemedText style={styles.listText}>{strength}</ThemedText>
            </View>
          ))}

          <ThemedText style={[styles.sectionLabel, { marginTop: Spacing.lg }]}>
            Areas to Improve
          </ThemedText>
          {analysis.userStyle.weaknesses.map((weakness, index) => (
            <View key={index} style={styles.listItem}>
              <MaterialCommunityIcons
                name="alert-circle"
                size={16}
                color={Colors.dark.warning}
              />
              <ThemedText style={styles.listText}>{weakness}</ThemedText>
            </View>
          ))}
        </Card>

        {/* Coach Recommendations */}
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons
              name="school"
              size={20}
              color={Colors.dark.primary}
            />
            <ThemedText style={styles.cardTitle}>Coach Recommendations</ThemedText>
          </View>
          {analysis.recommendations.map((tip, index) => (
            <View key={index} style={styles.tipItem}>
              <View style={styles.tipNumber}>
                <ThemedText style={styles.tipNumberText}>{index + 1}</ThemedText>
              </View>
              <ThemedText style={styles.tipText}>{tip}</ThemedText>
            </View>
          ))}
        </Card>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...Typography.callout,
    color: Colors.dark.textSecondary,
    marginTop: Spacing.md,
  },
  errorText: {
    ...Typography.body,
    color: Colors.dark.textSecondary,
    marginTop: Spacing.md,
  },
  backButton: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.primary,
    borderRadius: BorderRadius.sm,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  typeBadgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  sessionHeader: {
    marginBottom: Spacing.lg,
  },
  sessionDate: {
    ...Typography.title2,
    color: Colors.dark.text,
    marginBottom: Spacing.xs,
  },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  sessionTime: {
    ...Typography.callout,
    color: Colors.dark.textSecondary,
  },
  videoSection: {
    marginBottom: Spacing.md,
  },
  analyzeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  analyzeButtonDisabled: {
    opacity: 0.7,
  },
  analyzeButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  analysisBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  analysisBadgeText: {
    ...Typography.caption,
    color: Colors.dark.success,
  },
  quickStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.sm,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  quickStatItem: {
    alignItems: 'center',
  },
  quickStatValue: {
    ...Typography.title2,
    color: Colors.dark.text,
    marginTop: Spacing.xs,
  },
  quickStatLabel: {
    ...Typography.caption,
    color: Colors.dark.textSecondary,
  },
  card: {
    marginBottom: Spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  cardTitle: {
    ...Typography.title3,
    color: Colors.dark.text,
    marginLeft: Spacing.sm,
  },
  summaryText: {
    ...Typography.body,
    color: Colors.dark.textSecondary,
    lineHeight: 24,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statItem: {
    width: '50%',
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.dark.text,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
  },
  techniqueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.backgroundSecondary,
  },
  techniqueInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  techniqueName: {
    ...Typography.body,
    color: Colors.dark.text,
  },
  techniqueCount: {
    ...Typography.callout,
    color: Colors.dark.textSecondary,
  },
  qualityBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  qualityText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  stanceRow: {
    flexDirection: 'row',
    marginBottom: Spacing.sm,
  },
  stanceLabel: {
    ...Typography.callout,
    color: Colors.dark.textSecondary,
  },
  stanceValue: {
    ...Typography.callout,
    color: Colors.dark.text,
    fontWeight: '600',
    marginLeft: Spacing.xs,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  ratingLabel: {
    ...Typography.callout,
    color: Colors.dark.textSecondary,
  },
  ratingBadge: {
    backgroundColor: Colors.dark.primary + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    marginLeft: Spacing.sm,
  },
  ratingValue: {
    ...Typography.callout,
    color: Colors.dark.primary,
    fontWeight: '700',
  },
  sectionLabel: {
    ...Typography.caption,
    color: Colors.dark.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.sm,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  listText: {
    ...Typography.body,
    color: Colors.dark.text,
    flex: 1,
  },
  tipItem: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  tipNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.dark.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    marginTop: 2,
  },
  tipNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tipText: {
    ...Typography.body,
    color: Colors.dark.text,
    flex: 1,
    lineHeight: 22,
  },
});

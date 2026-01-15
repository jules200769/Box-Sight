import React from 'react';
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
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Card } from '@/components/Card';
import { VideoPlayer } from '@/components/VideoPlayer';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/theme';
import { api, Session, SessionType } from '@/lib/api';

type RootStackParamList = {
  SessionDetail: { sessionId: number };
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
  const baseScore = session.score ?? 7;
  const type = session.type;

  // Seeded random based on session id for consistency
  const seed = session.id;
  const random = (min: number, max: number) => {
    const x = Math.sin(seed * 9999) * 10000;
    return Math.floor((x - Math.floor(x)) * (max - min + 1)) + min;
  };

  const stats = {
    punchesThrown: random(45, 120),
    defensiveMoves: random(20, 60),
    footworkScore: Math.min(10, Math.max(1, baseScore + random(-2, 2))),
    timing: Math.min(10, Math.max(1, baseScore + random(-1, 2))),
  };

  const techniques = [
    { name: 'Jab', count: random(15, 40), quality: baseScore >= 7 ? 'Good' : 'Needs Work' },
    { name: 'Cross', count: random(10, 25), quality: baseScore >= 8 ? 'Excellent' : 'Good' },
    { name: 'Hook', count: random(8, 20), quality: baseScore >= 6 ? 'Good' : 'Needs Work' },
    { name: 'Uppercut', count: random(5, 15), quality: baseScore >= 7 ? 'Good' : 'Needs Work' },
  ];

  const strengthsByType: Record<SessionType, string[]> = {
    training: ['Consistent jab technique', 'Good stamina throughout session', 'Strong defensive positioning'],
    sparring: ['Quick reaction time', 'Effective counter-punching', 'Good distance management'],
    shadow: ['Fluid movement patterns', 'Excellent combination flow', 'Strong visualization'],
  };

  const weaknessesByType: Record<SessionType, string[]> = {
    training: ['Guard drops after combinations', 'Footwork needs more variety', 'Power punches lack rotation'],
    sparring: ['Telegraphing right hand', 'Vulnerable to body shots', 'Head movement inconsistent'],
    shadow: ['Combinations could be longer', 'Defense integration needs work', 'Pace drops mid-session'],
  };

  const recommendationsByType: Record<SessionType, string[]> = {
    training: [
      'Focus on keeping your guard high after throwing combinations',
      'Practice lateral movement drills for better footwork',
      'Work on hip rotation for more powerful crosses',
    ],
    sparring: [
      'Set up your power shots with feints to avoid telegraphing',
      'Incorporate more body work to open up head shots',
      'Practice slip-counter combinations for defense',
    ],
    shadow: [
      'Extend your combinations to 5-6 punches for better flow',
      'Add defensive movements between offensive bursts',
      'Maintain intensity throughout the full session',
    ],
  };

  return {
    summary: session.feedback || `Strong ${sessionConfig[type].name.toLowerCase()} session with good overall performance. ${baseScore >= 7 ? 'Technique was solid with room for minor improvements.' : 'Focus on the fundamentals and keep training consistently.'}`,
    userStyle: {
      stance: 'Orthodox',
      strengths: strengthsByType[type].slice(0, baseScore >= 7 ? 3 : 2),
      weaknesses: weaknessesByType[type].slice(0, baseScore >= 7 ? 2 : 3),
      overallRating: baseScore,
    },
    stats,
    techniques,
    recommendations: recommendationsByType[type],
  };
}

export function SessionDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute<SessionDetailRouteProp>();
  const { sessionId } = route.params;

  const {
    data: session,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => api.getSession(sessionId),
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

  if (isLoading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.dark.primary} />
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
  const analysis = generateMockAnalysis(session);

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
    marginBottom: Spacing.lg,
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

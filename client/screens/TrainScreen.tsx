import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { StatCard } from '../components/StatCard';
import { SessionButton } from '../components/SessionButton';
import { RecentSessionCard } from '../components/RecentSessionCard';
import { useStats } from '../lib/hooks/useStats';
import { useRecentSessions } from '../lib/hooks/useSessions';
import type { SessionType } from '../lib/api';

export function TrainScreen() {
  const navigation = useNavigation<any>();
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: recentSessions, isLoading: sessionsLoading } = useRecentSessions(3);

  const handleStartSession = (type: SessionType) => {
    navigation.navigate('ActiveSession', { type });
  };

  const handleSeeAllSessions = () => {
    navigation.navigate('History');
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB');
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    return `${minutes} min`;
  };

  const getSessionTitle = (type: SessionType, dateString: string) => {
    const typeNames = {
      training: 'Training Session',
      sparring: 'Sparring Session',
      shadow: 'Shadow Boxing',
    };
    return `${typeNames[type]} - ${formatDate(dateString)}`;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Text style={styles.headerLabel}>BOXING COACH AI</Text>
        <Text style={styles.headerTitle}>Ready to Train?</Text>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <StatCard
            icon="fire"
            iconColor="#FF9500"
            label="Sessions"
            value={statsLoading ? '...' : String(stats?.totalSessions ?? 0)}
          />
          <View style={styles.statSpacer} />
          <StatCard
            icon="clock-outline"
            iconColor="#8E8E93"
            label="Minutes"
            value={statsLoading ? '...' : String(stats?.totalMinutes ?? 0)}
          />
          <View style={styles.statSpacer} />
          <StatCard
            icon="chart-line"
            iconColor="#34C759"
            label="Avg Score"
            value={
              statsLoading
                ? '...'
                : stats?.avgScore
                  ? String(stats.avgScore)
                  : '--'
            }
          />
        </View>

        {/* Start a Session */}
        <Text style={styles.sectionTitle}>Start a Session</Text>

        <SessionButton
          title="Training Session"
          subtitle="Bag work, pad work, drills"
          icon="dumbbell"
          backgroundColor="#FF3B30"
          iconBackgroundColor="rgba(255,255,255,0.2)"
          onPress={() => handleStartSession('training')}
        />

        <SessionButton
          title="Sparring Session"
          subtitle="Analyze you vs opponent"
          icon="boxing-glove"
          backgroundColor="#007AFF"
          iconBackgroundColor="rgba(255,255,255,0.2)"
          onPress={() => handleStartSession('sparring')}
        />

        <SessionButton
          title="Shadow Boxing"
          subtitle="Movement and technique"
          icon="ghost"
          backgroundColor="#AF52DE"
          iconBackgroundColor="rgba(255,255,255,0.2)"
          onPress={() => handleStartSession('shadow')}
        />

        {/* Recent Sessions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Sessions</Text>
          <TouchableOpacity onPress={handleSeeAllSessions}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.recentSessionsList}>
          {sessionsLoading ? (
            <ActivityIndicator color="#FF3B30" style={styles.loader} />
          ) : recentSessions && recentSessions.length > 0 ? (
            recentSessions.map((session) => (
              <RecentSessionCard
                key={session.id}
                title={getSessionTitle(session.type, session.createdAt)}
                duration={formatDuration(session.duration)}
                date={formatDate(session.createdAt)}
              />
            ))
          ) : (
            <Text style={styles.emptyText}>
              No sessions yet. Start your first training!
            </Text>
          )}
        </View>

        {/* Pro Tips */}
        <Text style={styles.sectionTitle}>Pro Tips</Text>

        <View style={styles.proTipsCard}>
          <Text style={styles.proTipsTitle}>Recording Tips</Text>
          <Text style={styles.proTipsText}>For best analysis results:</Text>
          <Text style={styles.proTipsBullet}>• Ensure good lighting</Text>
          <Text style={styles.proTipsBullet}>• Keep full body in frame</Text>
          <Text style={styles.proTipsBullet}>• Use a stable position or tripod</Text>
          <Text style={styles.proTipsBullet}>
            • Record from the side for best technique analysis
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  headerLabel: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 1,
    marginTop: 8,
    marginBottom: 4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 28,
  },
  statSpacer: {
    width: 10,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8,
  },
  seeAll: {
    color: '#007AFF',
    fontSize: 15,
  },
  recentSessionsList: {
    marginBottom: 24,
  },
  loader: {
    paddingVertical: 20,
  },
  emptyText: {
    color: '#8E8E93',
    fontSize: 15,
    textAlign: 'center',
    paddingVertical: 20,
  },
  proTipsCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  proTipsTitle: {
    color: '#FFD60A',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
  },
  proTipsText: {
    color: '#8E8E93',
    fontSize: 13,
    marginBottom: 8,
  },
  proTipsBullet: {
    color: '#8E8E93',
    fontSize: 13,
    lineHeight: 20,
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ProgressCard } from '../components/ProgressCard';
import { SessionListItem } from '../components/SessionListItem';
import { TabFocusTransition } from '../components/TabFocusTransition';
import { AnimatedItem } from '../components/AnimatedItem';
import { useSessions, useDeleteSession } from '../lib/hooks/useSessions';
import { useStats } from '../lib/hooks/useStats';
import type { Session, SessionType } from '../lib/api';
import type { RootStackParamList } from '../App';

type HistoryNavigationProp = NativeStackNavigationProp<RootStackParamList>;

export function HistoryScreen() {
  const navigation = useNavigation<HistoryNavigationProp>();
  const { data: sessions, isLoading: sessionsLoading } = useSessions();
  const { data: stats, isLoading: statsLoading } = useStats();
  const deleteSession = useDeleteSession();

  const handleSessionPress = (sessionId: string) => {
    navigation.navigate('SessionDetail', { sessionId });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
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
    const minutes = Math.floor(seconds / 60);
    return `${minutes} min`;
  };

  const getSessionTitle = (type: SessionType, dateString: string) => {
    const typeNames = {
      training: 'Training Session',
      sparring: 'Sparring Session',
      shadow: 'Shadow Boxing',
    };
    const date = new Date(dateString);
    const shortDate = date.toLocaleDateString('en-GB');
    return `${typeNames[type]} - ${shortDate}`;
  };

  const handleDeleteSession = (session: Session) => {
    Alert.alert(
      'Delete Session',
      'Are you sure you want to delete this session?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteSession.mutate(session.id),
        },
      ]
    );
  };

  // Group sessions by date
  const groupedSessions = React.useMemo(() => {
    if (!sessions) return {};

    return sessions.reduce(
      (groups, session) => {
        const dateKey = formatDate(session.createdAt);
        if (!groups[dateKey]) {
          groups[dateKey] = [];
        }
        groups[dateKey].push(session);
        return groups;
      },
      {} as Record<string, Session[]>
    );
  }, [sessions]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" />
      <TabFocusTransition>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
        {/* Header */}
        <Text style={styles.headerLabel}>YOUR PROGRESS</Text>
        <Text style={styles.headerTitle}>Session History</Text>

        {/* Progress Cards */}
        <View style={styles.progressRow}>
          <AnimatedItem index={0} style={{ flex: 1 }}>
            <ProgressCard
              icon="file-document-outline"
              iconColor="#007AFF"
              label="Total"
              value={
                statsLoading
                  ? '...'
                  : `${stats?.totalSessions ?? 0} sessions`
              }
            />
          </AnimatedItem>
          <View style={styles.progressSpacer} />
          <AnimatedItem index={1} style={{ flex: 1 }}>
            <ProgressCard
              icon="clock-outline"
              iconColor="#8E8E93"
              label="Time"
              value={
                statsLoading ? '...' : `${stats?.totalMinutes ?? 0} min`
              }
            />
          </AnimatedItem>
        </View>

        {/* Sessions grouped by date */}
        {sessionsLoading ? (
          <ActivityIndicator color="#FF3B30" style={styles.loader} />
        ) : sessions && sessions.length > 0 ? (
          (() => {
            let sessionIndex = 2; // Start after progress cards
            return Object.entries(groupedSessions).map(([date, dateSessions]) => (
              <View key={date}>
                <Text style={styles.dateHeader}>{date}</Text>
                {dateSessions.map((session) => {
                  const currentIndex = sessionIndex++;
                  return (
                    <AnimatedItem key={session.id} index={currentIndex}>
                      <SessionListItem
                        type={session.type}
                        title={getSessionTitle(session.type, session.createdAt)}
                        duration={formatDuration(session.duration)}
                        time={formatTime(session.createdAt)}
                        onPress={() => handleSessionPress(session.id)}
                        onLongPress={() => handleDeleteSession(session)}
                      />
                    </AnimatedItem>
                  );
                })}
              </View>
            ));
          })()
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No sessions yet</Text>
            <Text style={styles.emptySubtext}>
              Start your first training session to see your history here.
            </Text>
          </View>
        )}

        {/* Footer hint */}
        {sessions && sessions.length > 0 && (
          <Text style={styles.footerHint}>Tap to view details • Long press to delete</Text>
        )}
      </ScrollView>
      </TabFocusTransition>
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
  progressRow: {
    flexDirection: 'row',
    marginBottom: 28,
  },
  progressSpacer: {
    width: 10,
  },
  dateHeader: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 12,
    marginTop: 8,
  },
  loader: {
    paddingVertical: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtext: {
    color: '#8E8E93',
    fontSize: 15,
    textAlign: 'center',
  },
  footerHint: {
    color: '#3A3A3C',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 24,
  },
});

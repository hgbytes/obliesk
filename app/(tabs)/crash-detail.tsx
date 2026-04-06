import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import {
  fetchCrashById,
  fetchReplays,
  updateCrashStatus,
  type CrashEvent,
  type Replay,
} from '@/services/backend';

type Tab = 'trace' | 'scene' | 'context' | 'replay';

export default function CrashDetailScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<Tab>('trace');
  const [crash, setCrash] = useState<CrashEvent | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!id) return;
    const loadCrash = async () => {
      try {
        const [crashData, replayList] = await Promise.all([
          fetchCrashById(id),
          fetchReplays(),
        ]);
        setCrash(crashData);
        setReplay(replayList.find((r) => r.crashId === id) ?? null);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load crash detail');
      }
    };
    loadCrash();
  }, [id]);

  if (!crash) {
    return (
      <View style={[styles.container, { backgroundColor: c.background }]}>
        <Text style={{ color: c.text, padding: 16 }}>{error ?? 'Loading crash...'}</Text>
      </View>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'trace', label: 'Trace' },
    { key: 'scene', label: 'Scene' },
    { key: 'context', label: 'Context' },
    { key: 'replay', label: 'Replay' },
  ];

  const statusColor = (status: string) => {
    if (status === 'new') return c.red;
    if (status === 'seen') return c.yellow;
    return c.green;
  };

  const platformPercent = 100 / crash.platforms.length;

  const onUpdateStatus = async (nextStatus: 'resolved' | 'ignored') => {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    try {
      await updateCrashStatus(crash.id, nextStatus);
      setCrash({ ...crash, status: nextStatus });
      Alert.alert('Updated', `Crash marked as ${nextStatus}.`);
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : 'Unable to update crash status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const onShareCrash = async () => {
    try {
      await Share.share({
        message: `${crash.errorName}\n${crash.errorMessage}\nScene: ${crash.scenePath}\nNode: ${crash.nodePath}`,
      });
    } catch {
      Alert.alert('Share failed', 'Unable to open share sheet.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <ScrollView style={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={[styles.dot, { backgroundColor: statusColor(crash.status) }]} />
            <Text style={[styles.errorName, { color: c.text }]}>{crash.errorName}</Text>
          </View>
          <Text style={[styles.errorMessage, { color: c.textSecondary }]}>
            {crash.errorMessage}
          </Text>
          <View style={styles.timestamps}>
            <Text style={[styles.tsLabel, { color: c.textSecondary }]}>
              First: {crash.firstSeen}
            </Text>
            <Text style={[styles.tsLabel, { color: c.textSecondary }]}>
              Last: {crash.lastSeen}
            </Text>
          </View>
        </View>

        {/* Affected Users + Platform */}
        <View style={[styles.usersSection, { borderColor: c.border }]}>
          <Text style={[styles.usersCount, { color: c.text }]}>
            {crash.userCount} affected users
          </Text>
          <View style={styles.platformBar}>
            {crash.platforms.map((p) => (
              <View
                key={p}
                style={[
                  styles.platformSegment,
                  {
                    width: `${platformPercent}%` as any,
                    backgroundColor: c.text,
                    opacity: 0.15 + crash.platforms.indexOf(p) * 0.2,
                  },
                ]}
              >
                <Text style={[styles.platformSegLabel, { color: c.text }]}>
                  {p.toUpperCase()}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Tab Bar */}
        <View style={[styles.tabBar, { borderBottomColor: c.border }]}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tab,
                activeTab === tab.key && { borderBottomColor: c.text, borderBottomWidth: 2 },
              ]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === tab.key ? c.text : c.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        <View style={styles.tabContent}>
          {activeTab === 'trace' && (
            <View style={[styles.codeBlock, { backgroundColor: c.surface, borderColor: c.border }]}>
              {crash.stackTrace.map((line, i) => (
                <Text key={i} style={[styles.codeLine, { color: c.text }]}>
                  {line}
                </Text>
              ))}
            </View>
          )}

          {activeTab === 'scene' && (
            <View style={[styles.codeBlock, { backgroundColor: c.surface, borderColor: c.border }]}>
              {crash.sceneTree.map((line, i) => (
                <Text
                  key={i}
                  style={[
                    styles.codeLine,
                    { color: line.includes('CRASH') ? c.red : c.text },
                  ]}
                >
                  {line}
                </Text>
              ))}
            </View>
          )}

          {activeTab === 'context' && (
            <View style={styles.contextList}>
              <View style={[styles.contextItem, { borderColor: c.border }]}>
                <Text style={[styles.contextLabel, { color: c.textSecondary }]}>Level</Text>
                <Text style={[styles.contextValue, { color: c.text }]}>{crash.context.level}</Text>
              </View>
              <View style={[styles.contextItem, { borderColor: c.border }]}>
                <Text style={[styles.contextLabel, { color: c.textSecondary }]}>Game State</Text>
                <Text style={[styles.contextValue, { color: c.text }]}>
                  {crash.context.gameState}
                </Text>
              </View>
              <View style={[styles.contextItem, { borderColor: c.border }]}>
                <Text style={[styles.contextLabel, { color: c.textSecondary }]}>Signals Fired</Text>
                <Text style={[styles.contextValue, { color: c.text }]}>
                  {crash.context.signalsFired.join(' → ')}
                </Text>
              </View>
              <View style={[styles.contextItem, { borderColor: c.border }]}>
                <Text style={[styles.contextLabel, { color: c.textSecondary }]}>Physics</Text>
                <Text style={[styles.contextValue, { color: c.text }]}>
                  {crash.context.physicsState}
                </Text>
              </View>
            </View>
          )}

          {activeTab === 'replay' && (
            <View style={styles.replayTab}>
              {replay ? (
                <TouchableOpacity
                  style={[styles.watchBtn, { borderColor: c.border }]}
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/replay-viewer',
                      params: { id: replay.id },
                    })
                  }
                >
                  <Text style={[styles.watchBtnText, { color: c.text }]}>
                    🎬 Watch Replay ({replay.duration})
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text style={[styles.noReplay, { color: c.textSecondary }]}>
                  No replay available for this crash.
                </Text>
              )}
            </View>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={[styles.actionBar, { backgroundColor: c.surface, borderTopColor: c.border }]}>
        <TouchableOpacity
          style={[styles.actionBtn, { borderColor: c.green }]}
          onPress={() => onUpdateStatus('resolved')}
          disabled={isUpdatingStatus}
        >
          <Text style={[styles.actionText, { color: c.green }]}>
            {isUpdatingStatus ? 'Updating...' : 'Resolve'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { borderColor: c.textSecondary }]}
          onPress={() => onUpdateStatus('ignored')}
          disabled={isUpdatingStatus}
        >
          <Text style={[styles.actionText, { color: c.textSecondary }]}>Ignore</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { borderColor: c.text }]}
          onPress={onShareCrash}
        >
          <Text style={[styles.actionText, { color: c.text }]}>Share</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flex: 1,
    padding: 16,
  },
  header: {
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  errorName: {
    fontSize: 20,
    fontWeight: '700',
  },
  errorMessage: {
    fontSize: 14,
    marginLeft: 18,
    marginBottom: 8,
  },
  timestamps: {
    flexDirection: 'row',
    gap: 16,
    marginLeft: 18,
  },
  tsLabel: {
    fontSize: 12,
  },
  usersSection: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
  },
  usersCount: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  platformBar: {
    flexDirection: 'row',
    height: 24,
    borderRadius: 4,
    overflow: 'hidden',
  },
  platformSegment: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  platformSegLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tabContent: {
    minHeight: 200,
  },
  codeBlock: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  codeLine: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 20,
  },
  contextList: {
    gap: 8,
  },
  contextItem: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  contextLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  contextValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  replayTab: {
    alignItems: 'center',
    paddingTop: 24,
  },
  watchBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  watchBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  noReplay: {
    fontSize: 14,
  },
  actionBar: {
    flexDirection: 'row',
    padding: 12,
    gap: 10,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

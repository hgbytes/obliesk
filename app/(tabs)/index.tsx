import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  fetchCrashes,
  fetchOverview,
  fetchProjects,
  type CrashEvent,
  type Project,
  type TrendPoint,
} from '@/services/backend';

export default function HomeScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [crashes, setCrashes] = useState<CrashEvent[]>([]);
  const [trendData, setTrendData] = useState<TrendPoint[]>([]);
  const [activeSessions, setActiveSessions] = useState(0);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadProjects = async () => {
      try {
        setLoading(true);
        const projectList = await fetchProjects();
        setProjects(projectList);
        if (projectList.length > 0) {
          setSelectedProject(projectList[0]);
        }
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load projects');
      } finally {
        setLoading(false);
      }
    };

    loadProjects();
  }, []);

  useEffect(() => {
    if (!selectedProject) return;

    const loadProjectData = async () => {
      try {
        const [projectCrashes, overview] = await Promise.all([
          fetchCrashes(selectedProject.id),
          fetchOverview(selectedProject.id),
        ]);
        setCrashes(projectCrashes);
        setTrendData(overview.trend);
        setActiveSessions(overview.activeSessions);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load dashboard data');
      }
    };

    loadProjectData();
  }, [selectedProject]);

  const crashesToday = crashes.filter((cr) => cr.status === 'new').length;
  const affectedUsers = crashes.reduce((sum, cr) => sum + cr.userCount, 0);
  const statusColor = (status: string) => {
    if (status === 'new') return c.red;
    if (status === 'seen') return c.yellow;
    return c.green;
  };

  const maxCount = Math.max(...trendData.map((d) => d.count), 1);

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.background }]}>
      {/* Project Selector */}
      <TouchableOpacity
        style={[styles.projectSelector, { borderColor: c.border }]}
        onPress={() => setShowPicker(!showPicker)}
      >
        <Text style={[styles.projectName, { color: c.text }]}>
          {selectedProject?.name ?? 'Select project'}
        </Text>
        <IconSymbol name="chevron.down" size={16} color={c.textSecondary} />
      </TouchableOpacity>

      {showPicker && (
        <View style={[styles.dropdown, { backgroundColor: c.surface, borderColor: c.border }]}>
          {projects.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.dropdownItem, { borderBottomColor: c.border }]}
              onPress={() => {
                setSelectedProject(p);
                setShowPicker(false);
              }}
            >
              <Text style={[styles.dropdownText, { color: c.text }]}>{p.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {loading && <Text style={[styles.statusText, { color: c.textSecondary }]}>Loading dashboard...</Text>}
      {!!error && <Text style={[styles.errorText, { color: c.red }]}>{error}</Text>}

      {/* Metric Cards */}
      <View style={styles.metricsRow}>
        <View style={[styles.metricCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.metricValue, { color: c.red }]}>{crashesToday}</Text>
          <Text style={[styles.metricLabel, { color: c.textSecondary }]}>Crashes Today</Text>
        </View>
        <View style={[styles.metricCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.metricValue, { color: c.text }]}>{affectedUsers}</Text>
          <Text style={[styles.metricLabel, { color: c.textSecondary }]}>Affected Users</Text>
        </View>
        <View style={[styles.metricCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.metricValue, { color: c.text }]}>{activeSessions}</Text>
          <Text style={[styles.metricLabel, { color: c.textSecondary }]}>Active Sessions</Text>
        </View>
      </View>

      {/* 7-Day Trend Chart */}
      <View style={[styles.section, { borderColor: c.border }]}>
        <Text style={[styles.sectionTitle, { color: c.text }]}>7-Day Crash Trend</Text>
        <View style={styles.chart}>
          {trendData.map((d, i) => (
            <View key={i} style={styles.chartBar}>
              <View
                style={[
                  styles.bar,
                  {
                    height: (d.count / maxCount) * 100,
                    backgroundColor: c.text,
                  },
                ]}
              />
              <Text style={[styles.chartLabel, { color: c.textSecondary }]}>{d.day}</Text>
              <Text style={[styles.chartValue, { color: c.textSecondary }]}>{d.count}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Recent Crashes */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: c.text }]}>Recent Crashes</Text>
        {crashes.slice(0, 4).map((crash) => (
          <TouchableOpacity
            key={crash.id}
            style={[styles.crashCard, { borderColor: c.border, backgroundColor: c.surface }]}
            onPress={() =>
              router.push({ pathname: '/(tabs)/crash-detail', params: { id: crash.id } })
            }
          >
            <View style={styles.crashCardHeader}>
              <View style={[styles.statusDot, { backgroundColor: statusColor(crash.status) }]} />
              <Text style={[styles.crashName, { color: c.text }]} numberOfLines={1}>
                {crash.errorName}
              </Text>
              {crash.hasReplay && <Text style={styles.replayBadge}>🎬</Text>}
            </View>
            <Text style={[styles.crashPath, { color: c.textSecondary }]} numberOfLines={1}>
              {crash.nodePath}
            </Text>
            <View style={styles.crashMeta}>
              <Text style={[styles.crashTime, { color: c.textSecondary }]}>{crash.timeAgo}</Text>
              <Text style={[styles.crashUsers, { color: c.textSecondary }]}>
                {crash.userCount} users
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  projectSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  projectName: {
    fontSize: 16,
    fontWeight: '600',
  },
  dropdown: {
    borderWidth: 1,
    borderRadius: 8,
    marginTop: -8,
    marginBottom: 16,
    overflow: 'hidden',
  },
  dropdownItem: {
    padding: 12,
    borderBottomWidth: 1,
  },
  dropdownText: {
    fontSize: 15,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  metricLabel: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 12,
  },
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
    paddingTop: 20,
  },
  chartBar: {
    alignItems: 'center',
    flex: 1,
  },
  bar: {
    width: 20,
    borderRadius: 4,
    minHeight: 4,
  },
  chartLabel: {
    fontSize: 11,
    marginTop: 6,
  },
  chartValue: {
    fontSize: 10,
    marginTop: 2,
  },
  statusText: {
    fontSize: 12,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 12,
    marginBottom: 8,
  },
  crashCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  crashCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  crashName: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  replayBadge: {
    fontSize: 14,
  },
  crashPath: {
    fontSize: 12,
    fontFamily: 'monospace',
    marginBottom: 6,
    marginLeft: 16,
  },
  crashMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginLeft: 16,
  },
  crashTime: {
    fontSize: 12,
  },
  crashUsers: {
    fontSize: 12,
  },
});

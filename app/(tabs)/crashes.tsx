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
import { fetchCrashes, fetchProjects, type CrashEvent, type Project } from '@/services/backend';

type Filter = 'all' | 'new' | 'resolved' | 'ignored';
type Sort = 'recent' | 'users' | 'first';

const PLATFORM_LABELS: Record<string, string> = {
  win: 'W',
  mac: 'M',
  linux: 'L',
  android: 'A',
  ios: 'i',
};

export default function CrashesScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [crashes, setCrashes] = useState<CrashEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');

  useEffect(() => {
    const loadProjects = async () => {
      try {
        const projectList = await fetchProjects();
        setProjects(projectList);
        if (projectList.length > 0) {
          setSelectedProjectId(projectList[0].id);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load projects');
      }
    };
    loadProjects();
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;
    const loadCrashes = async () => {
      try {
        const data = await fetchCrashes(selectedProjectId);
        setCrashes(data);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load crashes');
      }
    };
    loadCrashes();
  }, [selectedProjectId]);

  const filtered = crashes.filter((crash) => {
    if (filter === 'all') return true;
    if (filter === 'new') return crash.status === 'new' || crash.status === 'seen';
    return crash.status === filter;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'users') return b.userCount - a.userCount;
    if (sort === 'first') return a.firstSeen.localeCompare(b.firstSeen);
    return a.lastSeen.localeCompare(b.lastSeen) * -1;
  });

  const statusColor = (status: string) => {
    if (status === 'new') return c.red;
    if (status === 'seen') return c.yellow;
    return c.green;
  };

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'new', label: 'New' },
    { key: 'resolved', label: 'Resolved' },
    { key: 'ignored', label: 'Ignored' },
  ];

  const sorts: { key: Sort; label: string }[] = [
    { key: 'recent', label: 'Recent' },
    { key: 'users', label: 'Most Users' },
    { key: 'first', label: 'First Seen' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      {/* Filter Bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterBar}>
        {projects.map((project) => (
          <TouchableOpacity
            key={project.id}
            style={[
              styles.filterChip,
              {
                backgroundColor: selectedProjectId === project.id ? c.text : c.surface,
                borderColor: c.border,
              },
            ]}
            onPress={() => setSelectedProjectId(project.id)}
          >
            <Text
              style={[
                styles.filterText,
                { color: selectedProjectId === project.id ? c.background : c.textSecondary },
              ]}
            >
              {project.name}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={styles.filterSep} />
        {filters.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[
              styles.filterChip,
              {
                backgroundColor: filter === f.key ? c.text : c.surface,
                borderColor: c.border,
              },
            ]}
            onPress={() => setFilter(f.key)}
          >
            <Text
              style={[
                styles.filterText,
                { color: filter === f.key ? c.background : c.textSecondary },
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={styles.filterSep} />
        {sorts.map((s) => (
          <TouchableOpacity
            key={s.key}
            style={[
              styles.filterChip,
              {
                backgroundColor: sort === s.key ? c.text : c.surface,
                borderColor: c.border,
              },
            ]}
            onPress={() => setSort(s.key)}
          >
            <Text
              style={[
                styles.filterText,
                { color: sort === s.key ? c.background : c.textSecondary },
              ]}
            >
              {s.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Crash List */}
      <ScrollView style={styles.list}>
        {!!error && <Text style={[styles.errorText, { color: c.red }]}>{error}</Text>}
        {sorted.map((crash) => (
          <TouchableOpacity
            key={crash.id}
            style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}
            onPress={() =>
              router.push({ pathname: '/(tabs)/crash-detail', params: { id: crash.id } })
            }
          >
            <View style={styles.cardHeader}>
              <View style={[styles.dot, { backgroundColor: statusColor(crash.status) }]} />
              <Text style={[styles.errorTitle, { color: c.text }]} numberOfLines={1}>
                {crash.errorName}
              </Text>
            </View>
            <Text style={[styles.scenePath, { color: c.textSecondary }]} numberOfLines={1}>
              {crash.scenePath}
            </Text>
            <Text style={[styles.nodePath, { color: c.textSecondary }]} numberOfLines={1}>
              {crash.nodePath}
            </Text>
            <View style={styles.cardFooter}>
              <View style={styles.platforms}>
                {crash.platforms.map((p) => (
                  <View
                    key={p}
                    style={[styles.platformBadge, { borderColor: c.border }]}
                  >
                    <Text style={[styles.platformText, { color: c.textSecondary }]}>
                      {PLATFORM_LABELS[p]}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={[styles.meta, { color: c.textSecondary }]}>
                {crash.userCount} users · {crash.timeAgo}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
        {!error && sorted.length === 0 && (
          <Text style={[styles.emptyText, { color: c.textSecondary }]}>No crashes found.</Text>
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxHeight: 52,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '500',
  },
  filterSep: {
    width: 1,
    marginRight: 8,
  },
  list: {
    flex: 1,
    paddingHorizontal: 16,
  },
  card: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  scenePath: {
    fontSize: 12,
    fontFamily: 'monospace',
    marginLeft: 16,
    marginBottom: 2,
  },
  nodePath: {
    fontSize: 12,
    fontFamily: 'monospace',
    marginLeft: 16,
    marginBottom: 8,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginLeft: 16,
  },
  platforms: {
    flexDirection: 'row',
    gap: 4,
  },
  platformBadge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  platformText: {
    fontSize: 11,
    fontWeight: '500',
  },
  meta: {
    fontSize: 12,
  },
  errorText: {
    fontSize: 12,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 13,
    marginTop: 16,
  },
});

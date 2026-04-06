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
import { fetchReplays, type Replay } from '@/services/backend';

export default function ReplayScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const router = useRouter();
  const [replays, setReplays] = useState<Replay[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadReplays = async () => {
      try {
        const data = await fetchReplays();
        setReplays(data);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load replays');
      }
    };
    loadReplays();
  }, []);

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.background }]}>
      {!!error && <Text style={[styles.errorText, { color: c.red }]}>{error}</Text>}
      {replays.map((replay) => (
        <TouchableOpacity
          key={replay.id}
          style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}
          onPress={() =>
            router.push({ pathname: '/(tabs)/replay-viewer', params: { id: replay.id } })
          }
        >
          {/* Thumbnail placeholder */}
          <View style={[styles.thumbnail, { backgroundColor: c.border }]}>
            <Text style={styles.playIcon}>🎬</Text>
          </View>
          <View style={styles.info}>
            <Text style={[styles.gameName, { color: c.textSecondary }]}>{replay.gameName}</Text>
            <Text style={[styles.crashTitle, { color: c.text }]} numberOfLines={1}>
              {replay.crashTitle}
            </Text>
            <View style={styles.metaRow}>
              <Text style={[styles.date, { color: c.textSecondary }]}>{replay.date}</Text>
              <Text style={[styles.duration, { color: c.textSecondary }]}>{replay.duration}</Text>
            </View>
          </View>
        </TouchableOpacity>
      ))}
      {!error && replays.length === 0 && (
        <Text style={[styles.emptyText, { color: c.textSecondary }]}>No replays found.</Text>
      )}
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  card: {
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  thumbnail: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIcon: {
    fontSize: 28,
  },
  info: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  gameName: {
    fontSize: 11,
    marginBottom: 2,
  },
  crashTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 12,
  },
  date: {
    fontSize: 12,
  },
  duration: {
    fontSize: 12,
  },
  errorText: {
    fontSize: 12,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 13,
    marginTop: 8,
  },
});

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { fetchReplayById, type Replay } from '@/services/backend';

const MARKER_COLORS: Record<string, string> = {
  scene: '#1976D2',
  signal: '#F9A825',
  input: '#FFFFFF',
  crash: '#D32F2F',
};

export default function ReplayViewerScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const { id } = useLocalSearchParams<{ id: string }>();
  const [speed, setSpeed] = useState<number>(1);
  const [showInputLog, setShowInputLog] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const loadReplay = async () => {
      try {
        const data = await fetchReplayById(id);
        setReplay(data);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load replay');
      }
    };
    loadReplay();
  }, [id]);

  if (!replay) {
    return (
      <View style={[styles.container, { backgroundColor: c.background }]}>
        <Text style={{ color: c.text, padding: 16 }}>{error ?? 'Loading replay...'}</Text>
      </View>
    );
  }

  const maxTime = replay.markers[replay.markers.length - 1]?.time ?? 30;

  const onShareReplay = async () => {
    try {
      await Share.share({
        message: `${replay.gameName} replay\n${replay.crashTitle}\nDuration: ${replay.duration}`,
      });
    } catch {
      Alert.alert('Share failed', 'Unable to open share sheet.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      {/* Scene Reconstruction View (placeholder) */}
      <View style={[styles.sceneView, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.sceneContent}>
          <Text style={[styles.scenePlaceholder, { color: c.textSecondary }]}>
            Scene Reconstruction
          </Text>
          <Text style={[styles.sceneGame, { color: c.text }]}>{replay.gameName}</Text>
          <Text style={[styles.sceneCrash, { color: c.red }]}>{replay.crashTitle}</Text>
        </View>

        {/* Input log overlay */}
        {showInputLog && (
          <View style={[styles.inputOverlay, { backgroundColor: 'rgba(0,0,0,0.8)' }]}>
            <ScrollView>
              {replay.markers
                .filter((m) => m.type === 'input')
                .map((m, i) => (
                  <Text key={i} style={styles.inputLine}>
                    [{m.time}s] {m.label}
                  </Text>
                ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Timeline Section */}
      <View style={[styles.timeline, { backgroundColor: c.surface, borderTopColor: c.border }]}>
        {/* Time display */}
        <Text style={[styles.timeDisplay, { color: c.text }]}>
          {currentTime}s / {maxTime}s
        </Text>

        {/* Scrubber track */}
        <View style={[styles.scrubberTrack, { backgroundColor: c.border }]}>
          {/* Progress */}
          <View
            style={[
              styles.scrubberProgress,
              {
                width: `${(currentTime / maxTime) * 100}%` as any,
                backgroundColor: c.text,
              },
            ]}
          />
          {/* Markers */}
          {replay.markers.map((marker, i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.marker,
                {
                  left: `${(marker.time / maxTime) * 100}%` as any,
                  backgroundColor:
                    MARKER_COLORS[marker.type] ?? c.text,
                },
              ]}
              onPress={() => setCurrentTime(marker.time)}
            />
          ))}
        </View>

        {/* Marker Legend */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#1976D2' }]} />
            <Text style={[styles.legendText, { color: c.textSecondary }]}>Scene</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#F9A825' }]} />
            <Text style={[styles.legendText, { color: c.textSecondary }]}>Signal</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: c.text }]} />
            <Text style={[styles.legendText, { color: c.textSecondary }]}>Input</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#D32F2F' }]} />
            <Text style={[styles.legendText, { color: c.textSecondary }]}>Crash</Text>
          </View>
        </View>

        {/* Event list */}
        <ScrollView style={styles.eventList} horizontal={false}>
          {replay.markers.map((m, i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.eventItem,
                {
                  borderLeftColor: MARKER_COLORS[m.type] ?? c.text,
                  backgroundColor: currentTime === m.time ? c.border : 'transparent',
                },
              ]}
              onPress={() => setCurrentTime(m.time)}
            >
              <Text style={[styles.eventTime, { color: c.textSecondary }]}>{m.time}s</Text>
              <Text
                style={[
                  styles.eventLabel,
                  { color: m.type === 'crash' ? c.red : c.text },
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Controls */}
        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.controlBtn, { borderColor: c.border }]}
            onPress={() => setShowInputLog(!showInputLog)}
          >
            <Text style={[styles.controlText, { color: c.text }]}>
              {showInputLog ? 'Hide Log' : 'Input Log'}
            </Text>
          </TouchableOpacity>

          <View style={styles.speedControls}>
            {[0.5, 1, 2].map((s) => (
              <TouchableOpacity
                key={s}
                style={[
                  styles.speedBtn,
                  {
                    backgroundColor: speed === s ? c.text : 'transparent',
                    borderColor: c.border,
                  },
                ]}
                onPress={() => setSpeed(s)}
              >
                <Text
                  style={[
                    styles.speedText,
                    { color: speed === s ? c.background : c.textSecondary },
                  ]}
                >
                  {s}x
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.controlBtn, { borderColor: c.border }]}
            onPress={onShareReplay}
          >
            <Text style={[styles.controlText, { color: c.text }]}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sceneView: {
    flex: 7,
    borderBottomWidth: 1,
    position: 'relative',
  },
  sceneContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scenePlaceholder: {
    fontSize: 12,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  sceneGame: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  sceneCrash: {
    fontSize: 14,
  },
  inputOverlay: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 200,
    padding: 12,
  },
  inputLine: {
    color: '#FFFFFF',
    fontFamily: 'monospace',
    fontSize: 11,
    marginBottom: 4,
  },
  timeline: {
    flex: 3,
    borderTopWidth: 1,
    padding: 12,
  },
  timeDisplay: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'center',
  },
  scrubberTrack: {
    height: 6,
    borderRadius: 3,
    marginBottom: 8,
    position: 'relative',
  },
  scrubberProgress: {
    height: 6,
    borderRadius: 3,
    position: 'absolute',
    left: 0,
    top: 0,
  },
  marker: {
    position: 'absolute',
    top: -4,
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
  },
  eventList: {
    flex: 1,
    marginBottom: 8,
  },
  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 3,
    paddingLeft: 10,
    paddingVertical: 4,
    marginBottom: 2,
    borderRadius: 2,
  },
  eventTime: {
    fontSize: 11,
    fontFamily: 'monospace',
    width: 32,
  },
  eventLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  controlBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  controlText: {
    fontSize: 13,
    fontWeight: '500',
  },
  speedControls: {
    flexDirection: 'row',
    gap: 4,
  },
  speedBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  speedText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

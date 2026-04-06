import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  fetchAlertEvents,
  fetchAlertRules,
  type AlertEvent,
  type AlertRule,
} from '@/services/backend';

const CHANNEL_ICONS: Record<string, string> = {
  push: '📱',
  email: '📧',
  discord: '💬',
};

export default function AlertsScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [showNewRule, setShowNewRule] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadAlerts = async () => {
      try {
        const [eventsData, rulesData] = await Promise.all([
          fetchAlertEvents(),
          fetchAlertRules(),
        ]);
        setEvents(eventsData);
        setRules(rulesData);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load alerts');
      }
    };
    loadAlerts();
  }, []);

  const toggleRule = (id: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.background }]}>
      {/* Active Alerts Feed */}
      <Text style={[styles.sectionTitle, { color: c.text }]}>Recent Alerts</Text>
      {!!error && <Text style={[styles.errorText, { color: c.red }]}>{error}</Text>}
      {events.map((event) => (
        <View
          key={event.id}
          style={[styles.alertCard, { borderColor: c.border, backgroundColor: c.surface }]}
        >
          <View style={[styles.alertDot, { backgroundColor: c.red }]} />
          <View style={styles.alertContent}>
            <Text style={[styles.alertMessage, { color: c.text }]}>{event.message}</Text>
            <Text style={[styles.alertTime, { color: c.textSecondary }]}>{event.timeAgo}</Text>
          </View>
        </View>
      ))}

      {/* My Alert Rules */}
      <View style={styles.rulesHeader}>
        <Text style={[styles.sectionTitle, { color: c.text }]}>My Alert Rules</Text>
        <TouchableOpacity onPress={() => setShowNewRule(!showNewRule)}>
          <IconSymbol name="plus.circle.fill" size={24} color={c.text} />
        </TouchableOpacity>
      </View>

      {showNewRule && (
        <View style={[styles.newRuleForm, { borderColor: c.border, backgroundColor: c.surface }]}>
          <Text style={[styles.formLabel, { color: c.textSecondary }]}>
            New Rule (Demo)
          </Text>
          <Text style={[styles.formHint, { color: c.textSecondary }]}>
            Trigger: crash count / new crash / platform{'\n'}
            Channel: Push / Email / Discord webhook{'\n'}
            Per-project or global
          </Text>
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: c.text }]}
            onPress={() => {
              setRules((prev) => [
                ...prev,
                {
                  id: `ar${Date.now()}`,
                  condition: 'New crash detected',
                  channel: 'push',
                  enabled: true,
                  projectId: null,
                },
              ]);
              setShowNewRule(false);
            }}
          >
            <Text style={[styles.addBtnText, { color: c.background }]}>Add Rule</Text>
          </TouchableOpacity>
        </View>
      )}

      {rules.map((rule) => (
        <View
          key={rule.id}
          style={[styles.ruleCard, { borderColor: c.border, backgroundColor: c.surface }]}
        >
          <View style={styles.ruleContent}>
            <Text style={[styles.ruleCondition, { color: c.text }]}>{rule.condition}</Text>
            <Text style={[styles.ruleChannel, { color: c.textSecondary }]}>
              {CHANNEL_ICONS[rule.channel]} {rule.channel.charAt(0).toUpperCase() + rule.channel.slice(1)}
              {rule.projectId ? '' : ' · Global'}
            </Text>
          </View>
          <Switch
            value={rule.enabled}
            onValueChange={() => toggleRule(rule.id)}
            trackColor={{ false: c.border, true: c.text }}
            thumbColor={c.background}
          />
        </View>
      ))}

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 12,
  },
  alertCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  alertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
  },
  alertContent: {
    flex: 1,
  },
  alertMessage: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  alertTime: {
    fontSize: 12,
  },
  rulesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 12,
  },
  newRuleForm: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  formHint: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  addBtn: {
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  ruleCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  ruleContent: {
    flex: 1,
  },
  ruleCondition: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  ruleChannel: {
    fontSize: 12,
  },
  errorText: {
    fontSize: 12,
    marginBottom: 8,
  },
});

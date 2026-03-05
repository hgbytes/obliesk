import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { projects, teamMembers } from '@/data/mock';
import { IconSymbol } from '@/components/ui/icon-symbol';

export default function SettingsScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const [selectedProject, setSelectedProject] = useState(projects[0]);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(false);

  const sdkSnippet = `# Add to your GDExtension project
[dependencies]
obliesk_sdk = { git = "https://github.com/obliesk/sdk.git" }

# In your main scene
var obliesk = Obliesk.new()
obliesk.init("YOUR_PROJECT_KEY")
add_child(obliesk)`;

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.background }]}>
      {/* Project Switcher */}
      <Text style={[styles.sectionTitle, { color: c.text }]}>Project</Text>
      <TouchableOpacity
        style={[styles.selector, { borderColor: c.border }]}
        onPress={() => setShowProjectPicker(!showProjectPicker)}
      >
        <Text style={[styles.selectorText, { color: c.text }]}>{selectedProject.name}</Text>
        <IconSymbol name="chevron.down" size={16} color={c.textSecondary} />
      </TouchableOpacity>

      {showProjectPicker && (
        <View style={[styles.dropdown, { backgroundColor: c.surface, borderColor: c.border }]}>
          {projects.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.dropdownItem, { borderBottomColor: c.border }]}
              onPress={() => {
                setSelectedProject(p);
                setShowProjectPicker(false);
              }}
            >
              <Text style={[styles.dropdownText, { color: c.text }]}>{p.name}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.dropdownItem}
            onPress={() => Alert.alert('Add Project', 'Coming soon.')}
          >
            <Text style={[styles.dropdownText, { color: c.textSecondary }]}>+ Add New Project</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Team Members */}
      <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>Team</Text>
      {teamMembers.map((member) => (
        <View
          key={member.id}
          style={[styles.memberCard, { borderColor: c.border, backgroundColor: c.surface }]}
        >
          <View style={[styles.avatar, { backgroundColor: c.border }]}>
            <Text style={[styles.avatarText, { color: c.text }]}>
              {member.name.charAt(0)}
            </Text>
          </View>
          <View style={styles.memberInfo}>
            <Text style={[styles.memberName, { color: c.text }]}>{member.name}</Text>
            <Text style={[styles.memberEmail, { color: c.textSecondary }]}>{member.email}</Text>
          </View>
          <View style={[styles.roleBadge, { borderColor: c.border }]}>
            <Text style={[styles.roleText, { color: c.textSecondary }]}>{member.role}</Text>
          </View>
        </View>
      ))}
      <TouchableOpacity
        style={[styles.inviteBtn, { borderColor: c.border }]}
        onPress={() => Alert.alert('Invite', 'Coming soon.')}
      >
        <Text style={[styles.inviteBtnText, { color: c.text }]}>+ Invite by Email</Text>
      </TouchableOpacity>

      {/* SDK Setup */}
      <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>SDK Setup</Text>
      <View style={[styles.codeBlock, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.codeText, { color: c.text }]}>{sdkSnippet}</Text>
      </View>
      <TouchableOpacity
        style={[styles.copyBtn, { borderColor: c.border }]}
        onPress={() => Alert.alert('Copied!', 'SDK snippet copied to clipboard.')}
      >
        <Text style={[styles.copyBtnText, { color: c.text }]}>Copy Snippet</Text>
      </TouchableOpacity>

      {/* Notification Preferences */}
      <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>Notifications</Text>
      <View style={[styles.prefRow, { borderColor: c.border }]}>
        <Text style={[styles.prefLabel, { color: c.text }]}>Push Notifications</Text>
        <Switch
          value={pushEnabled}
          onValueChange={setPushEnabled}
          trackColor={{ false: c.border, true: c.text }}
          thumbColor={c.background}
        />
      </View>
      <View style={[styles.prefRow, { borderColor: c.border }]}>
        <Text style={[styles.prefLabel, { color: c.text }]}>Email Notifications</Text>
        <Switch
          value={emailEnabled}
          onValueChange={setEmailEnabled}
          trackColor={{ false: c.border, true: c.text }}
          thumbColor={c.background}
        />
      </View>

      {/* Plan & Billing */}
      <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>Plan & Billing</Text>
      <View style={styles.planRow}>
        {['Free', 'Indie', 'Studio'].map((plan) => (
          <View
            key={plan}
            style={[
              styles.planCard,
              {
                borderColor: plan === 'Free' ? c.text : c.border,
                backgroundColor: c.surface,
              },
            ]}
          >
            <Text style={[styles.planName, { color: c.text }]}>{plan}</Text>
            <Text style={[styles.planPrice, { color: c.textSecondary }]}>
              {plan === 'Free' ? '$0' : plan === 'Indie' ? '$19' : '$79'}
              <Text style={styles.planPeriod}>/mo</Text>
            </Text>
            {plan === 'Free' && (
              <Text style={[styles.currentPlan, { color: c.green }]}>Current</Text>
            )}
          </View>
        ))}
      </View>

      {/* Docs */}
      <TouchableOpacity
        style={[styles.linkRow, { borderColor: c.border }]}
        onPress={() => Alert.alert('Docs', 'Opening documentation...')}
      >
        <IconSymbol name="doc.text.fill" size={18} color={c.textSecondary} />
        <Text style={[styles.linkText, { color: c.text }]}>Documentation & Support</Text>
        <IconSymbol name="chevron.right" size={16} color={c.textSecondary} />
      </TouchableOpacity>

      <View style={{ height: 40 }} />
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
  selector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  selectorText: {
    fontSize: 15,
    fontWeight: '500',
  },
  dropdown: {
    borderWidth: 1,
    borderRadius: 8,
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownItem: {
    padding: 12,
    borderBottomWidth: 1,
  },
  dropdownText: {
    fontSize: 15,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '600',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '600',
  },
  memberEmail: {
    fontSize: 12,
  },
  roleBadge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '500',
  },
  inviteBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderStyle: 'dashed',
    marginBottom: 4,
  },
  inviteBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  codeBlock: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  copyBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  copyBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  prefLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  planRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  planCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  planName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  planPrice: {
    fontSize: 20,
    fontWeight: '700',
  },
  planPeriod: {
    fontSize: 12,
    fontWeight: '400',
  },
  currentPlan: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  linkText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
});

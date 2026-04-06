import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Switch,
  Alert,
  Linking,
  type LayoutChangeEvent,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/auth-context';
import {
  createProject,
  createTeamMember,
  deleteTeamMember,
  fetchProjects,
  fetchTeamMembers,
  updateTeamMember,
  type Project,
  type TeamMember,
} from '@/services/backend';

export default function SettingsScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const scrollRef = useRef<ScrollView>(null);
  const { logout } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<TeamMember['role']>('member');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [sectionOffsets, setSectionOffsets] = useState<Record<string, number>>({});

  const onSectionLayout = (key: string) => (event: LayoutChangeEvent) => {
    const y = event.nativeEvent.layout.y;
    setSectionOffsets((prev) => (prev[key] === y ? prev : { ...prev, [key]: y }));
  };

  useEffect(() => {
    if (!section || typeof section !== 'string') return;
    const y = sectionOffsets[section];
    if (typeof y !== 'number') return;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    });
  }, [section, sectionOffsets]);

  const loadProjects = useCallback(async () => {
    const data = await fetchProjects();
    setProjects(data);
    if (!selectedProject && data.length > 0) {
      setSelectedProject(data[0]);
    }
  }, [selectedProject]);

  const loadTeamMembers = useCallback(async (projectId: string) => {
    const members = await fetchTeamMembers(projectId);
    setTeamMembers(members);
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        await loadProjects();
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load projects');
      }
    };
    init();
  }, [loadProjects]);

  useEffect(() => {
    if (!selectedProject) return;
    const initTeam = async () => {
      try {
        await loadTeamMembers(selectedProject.id);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load team members');
      }
    };
    initTeam();
  }, [loadTeamMembers, selectedProject]);

  const onAddProject = async () => {
    const projectName = `Demo Project ${new Date().toLocaleTimeString()}`;
    setIsWorking(true);
    try {
      const created = await createProject(projectName);
      await loadProjects();
      setSelectedProject(created);
      setShowProjectPicker(false);
      Alert.alert('Project Added', `${projectName} created.`);
    } catch (e) {
      Alert.alert('Add Project Failed', e instanceof Error ? e.message : 'Could not create project');
    } finally {
      setIsWorking(false);
    }
  };

  const resetMemberForm = () => {
    setEditingMemberId(null);
    setMemberName('');
    setMemberEmail('');
    setMemberRole('member');
  };

  const onInviteMember = async () => {
    if (!selectedProject) {
      Alert.alert('Select Project', 'Choose a project before inviting members.');
      return;
    }

    let normalizedName = memberName.trim();
    let normalizedEmail = memberEmail.trim().toLowerCase();
    if (!normalizedName || !normalizedEmail) {
      const suffix = Math.floor(Math.random() * 10000);
      normalizedName = `Demo Member ${suffix}`;
      normalizedEmail = `demo+${suffix}@obliesk.dev`;
    }

    setIsWorking(true);
    try {
      await createTeamMember(selectedProject.id, normalizedName, normalizedEmail, memberRole);
      await loadTeamMembers(selectedProject.id);
      resetMemberForm();
      Alert.alert('Member Added', `${normalizedName} added to the team.`);
    } catch (e) {
      Alert.alert('Invite Failed', e instanceof Error ? e.message : 'Could not invite member');
    } finally {
      setIsWorking(false);
    }
  };

  const onEditMember = (member: TeamMember) => {
    if (!selectedProject) return;
    if (member.id.startsWith('u')) {
      Alert.alert('Mock Member', 'Add a real member first, then edit it.');
      return;
    }
    setEditingMemberId(member.id);
    setMemberName(member.name);
    setMemberEmail(member.email);
    setMemberRole(member.role);
  };

  const onSaveMember = async () => {
    if (!selectedProject || !editingMemberId) {
      return;
    }

    const normalizedName = memberName.trim();
    const normalizedEmail = memberEmail.trim().toLowerCase();
    if (!normalizedName || !normalizedEmail) {
      Alert.alert('Missing Details', 'Name and email are required.');
      return;
    }

    setIsWorking(true);
    try {
      await updateTeamMember(editingMemberId, {
        name: normalizedName,
        email: normalizedEmail,
        role: memberRole,
      });
      await loadTeamMembers(selectedProject.id);
      resetMemberForm();
      Alert.alert('Member Updated', `${normalizedName} has been updated.`);
    } catch (e) {
      Alert.alert('Update Failed', e instanceof Error ? e.message : 'Could not update member');
    } finally {
      setIsWorking(false);
    }
  };

  const onDeleteMember = async (member: TeamMember) => {
    if (!selectedProject) return;
    if (member.id.startsWith('u')) {
      Alert.alert('Mock Member', 'Mock members cannot be removed from Firestore.');
      return;
    }

    Alert.alert('Remove Member', `Remove ${member.name} from this project?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setIsWorking(true);
          try {
            await deleteTeamMember(member.id);
            await loadTeamMembers(selectedProject.id);
            if (editingMemberId === member.id) {
              resetMemberForm();
            }
          } catch (e) {
            Alert.alert('Remove Failed', e instanceof Error ? e.message : 'Could not remove member');
          } finally {
            setIsWorking(false);
          }
        },
      },
    ]);
  };

  const onCopySnippet = async () => {
    try {
      await Clipboard.setStringAsync(sdkSnippet);
      Alert.alert('Copied', 'SDK snippet copied to clipboard.');
    } catch {
      Alert.alert('Copy Failed', 'Unable to copy snippet to clipboard.');
    }
  };

  const onOpenDocs = async () => {
    const url = 'https://firebase.google.com/docs/firestore';
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        Alert.alert('Unavailable', 'Unable to open documentation link.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unavailable', 'Unable to open documentation link.');
    }
  };

  const onLogout = async () => {
    try {
      await logout();
    } catch (e) {
      Alert.alert('Logout Failed', e instanceof Error ? e.message : 'Unable to log out.');
    }
  };

  const sdkSnippet = `# Add to your GDExtension project
[dependencies]
obliesk_sdk = { git = "https://github.com/obliesk/sdk.git" }

# In your main scene
var obliesk = Obliesk.new()
obliesk.init("YOUR_PROJECT_KEY")
add_child(obliesk)`;

  return (
    <ScrollView
      ref={scrollRef}
      style={[styles.container, { backgroundColor: c.background }]}
    >
      {/* Project Switcher */}
      <View onLayout={onSectionLayout('project')}>
        <Text style={[styles.sectionTitle, { color: c.text }]}>Project</Text>
      </View>
      <TouchableOpacity
        style={[styles.selector, { borderColor: c.border }]}
        onPress={() => setShowProjectPicker(!showProjectPicker)}
      >
        <Text style={[styles.selectorText, { color: c.text }]}>
          {selectedProject?.name ?? 'Select project'}
        </Text>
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
            onPress={onAddProject}
            disabled={isWorking}
          >
            <Text style={[styles.dropdownText, { color: c.textSecondary }]}>+ Add New Project</Text>
          </TouchableOpacity>
        </View>
      )}

      {!!error && <Text style={[styles.errorText, { color: c.red }]}>{error}</Text>}

      {/* Team Members */}
      <View onLayout={onSectionLayout('team')}>
        <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>Team</Text>
      </View>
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
          <TouchableOpacity
            style={[styles.memberActionBtn, { borderColor: c.border }]}
            onPress={() => onEditMember(member)}
            disabled={isWorking}
          >
            <Text style={[styles.memberActionText, { color: c.text }]}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.memberActionBtn, { borderColor: c.red }]}
            onPress={() => onDeleteMember(member)}
            disabled={isWorking}
          >
            <Text style={[styles.memberActionText, { color: c.red }]}>Remove</Text>
          </TouchableOpacity>
        </View>
      ))}

      <View style={[styles.memberForm, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Text style={[styles.memberFormTitle, { color: c.text }]}>
          {editingMemberId ? 'Edit Team Member' : 'Add Team Member'}
        </Text>

        <TextInput
          value={memberName}
          onChangeText={setMemberName}
          placeholder="Member name"
          placeholderTextColor={c.textSecondary}
          style={[styles.memberInput, { borderColor: c.border, color: c.text, backgroundColor: c.background }]}
        />
        <TextInput
          value={memberEmail}
          onChangeText={setMemberEmail}
          placeholder="Member email"
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor={c.textSecondary}
          style={[styles.memberInput, { borderColor: c.border, color: c.text, backgroundColor: c.background }]}
        />

        <View style={styles.rolePickerRow}>
          {(['owner', 'admin', 'member'] as TeamMember['role'][]).map((role) => {
            const active = memberRole === role;
            return (
              <TouchableOpacity
                key={role}
                style={[
                  styles.roleOption,
                  {
                    borderColor: active ? c.text : c.border,
                    backgroundColor: active ? c.background : c.surface,
                  },
                ]}
                onPress={() => setMemberRole(role)}
                disabled={isWorking}
              >
                <Text style={[styles.roleOptionText, { color: c.text }]}>{role}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.memberActionsRow}>
          <TouchableOpacity
            style={[styles.memberPrimaryBtn, { borderColor: c.border }]}
            onPress={editingMemberId ? onSaveMember : onInviteMember}
            disabled={isWorking}
          >
            <Text style={[styles.memberPrimaryText, { color: c.text }]}>
              {isWorking ? 'Working...' : editingMemberId ? 'Save Member' : 'Add Member'}
            </Text>
          </TouchableOpacity>

          {editingMemberId && (
            <TouchableOpacity
              style={[styles.memberSecondaryBtn, { borderColor: c.border }]}
              onPress={resetMemberForm}
              disabled={isWorking}
            >
              <Text style={[styles.memberSecondaryText, { color: c.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <TouchableOpacity
        style={[styles.inviteBtn, { borderColor: c.border }]}
        onPress={onInviteMember}
        disabled={isWorking}
      >
        <Text style={[styles.inviteBtnText, { color: c.text }]}>
          {isWorking ? 'Working...' : '+ Quick Add Demo Member'}
        </Text>
      </TouchableOpacity>

      {/* SDK Setup */}
      <View onLayout={onSectionLayout('sdk')}>
        <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>SDK Setup</Text>
      </View>
      <View style={[styles.codeBlock, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.codeText, { color: c.text }]}>{sdkSnippet}</Text>
      </View>
      <TouchableOpacity
        style={[styles.copyBtn, { borderColor: c.border }]}
        onPress={onCopySnippet}
      >
        <Text style={[styles.copyBtnText, { color: c.text }]}>Copy Snippet</Text>
      </TouchableOpacity>

      {/* Notification Preferences */}
      <View onLayout={onSectionLayout('notifications')}>
        <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>Notifications</Text>
      </View>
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
      <View onLayout={onSectionLayout('billing')}>
        <Text style={[styles.sectionTitle, { color: c.text, marginTop: 24 }]}>Plan & Billing</Text>
      </View>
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
        onPress={onOpenDocs}
      >
        <IconSymbol name="doc.text.fill" size={18} color={c.textSecondary} />
        <Text style={[styles.linkText, { color: c.text }]}>Documentation & Support</Text>
        <IconSymbol name="chevron.right" size={16} color={c.textSecondary} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.logoutBtn, { borderColor: c.red }]}
        onPress={onLogout}
      >
        <Text style={[styles.logoutText, { color: c.red }]}>Log Out</Text>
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
  memberActionBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  memberActionText: {
    fontSize: 11,
    fontWeight: '600',
  },
  memberForm: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    marginBottom: 8,
    gap: 10,
  },
  memberFormTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  memberInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 14,
  },
  rolePickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  roleOption: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  roleOptionText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  memberActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  memberPrimaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  memberPrimaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  memberSecondaryBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  memberSecondaryText: {
    fontSize: 14,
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
  errorText: {
    fontSize: 12,
    marginTop: 8,
    marginBottom: 8,
  },
  logoutBtn: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

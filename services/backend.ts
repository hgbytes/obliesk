import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithCredential,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firebaseAuth, firebaseDb } from '@/services/firebase';
import {
  projects as mockProjects,
  crashes as mockCrashes,
  replays as mockReplays,
  alertRules as mockAlertRules,
  alertEvents as mockAlertEvents,
  teamMembers as mockTeamMembers,
  trendData as mockTrendData,
} from '@/data/mock';

export type CrashStatus = 'new' | 'seen' | 'resolved' | 'ignored';

export interface Project {
  id: string;
  name: string;
}

export interface CrashEvent {
  id: string;
  errorName: string;
  errorMessage: string;
  nodePath: string;
  scenePath: string;
  timeAgo: string;
  firstSeen: string;
  lastSeen: string;
  userCount: number;
  hasReplay: boolean;
  status: CrashStatus;
  platforms: ('win' | 'mac' | 'linux' | 'android' | 'ios')[];
  stackTrace: string[];
  sceneTree: string[];
  context: {
    level: string;
    gameState: string;
    signalsFired: string[];
    physicsState: string;
  };
}

export interface Replay {
  id: string;
  crashId: string;
  gameName: string;
  crashTitle: string;
  date: string;
  duration: string;
  markers: { time: number; type: 'scene' | 'signal' | 'input' | 'crash'; label: string }[];
}

export interface AlertRule {
  id: string;
  condition: string;
  channel: 'push' | 'email' | 'discord';
  enabled: boolean;
  projectId: string | null;
}

export interface AlertEvent {
  id: string;
  ruleId: string;
  message: string;
  timeAgo: string;
  crashId: string;
}

export interface TeamMember {
  id: string;
  projectId?: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'member';
}

export interface TrendPoint {
  day: string;
  count: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
}

export interface AuthResult {
  token: string;
  user: AuthUser;
}

let _authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  _authToken = token;
}

function mapAuthUser(user: User): AuthUser {
  return {
    id: user.uid,
    email: user.email ?? '',
    name: user.displayName ?? undefined,
  };
}

function toDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (value instanceof Timestamp) return value.toDate();
  if (typeof value?.toDate === 'function') return value.toDate();
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function toTimeAgo(value: any): string {
  const date = toDate(value);
  if (!date) return 'now';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.max(Math.floor(diffMs / 60000), 0);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}

function toShortDate(value: any): string {
  const date = toDate(value);
  if (!date) return '';
  return date.toISOString().slice(0, 10);
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validateEmail(email: string): boolean {
  return /\S+@\S+\.\S+/.test(email);
}

function validateTeamRole(role: TeamMember['role']): TeamMember['role'] {
  if (role === 'owner' || role === 'admin' || role === 'member') {
    return role;
  }
  return 'member';
}

function mapCrash(docId: string, input: any): CrashEvent {
  const stackTrace = asArray<any>(input?.stackTrace ?? input?.stack_trace).map((frame) => {
    if (typeof frame === 'string') return frame;
    return `at ${frame?.function ?? 'unknown'} - ${frame?.file ?? '<unknown>'}:${frame?.line ?? 0}`;
  });

  const sceneTree = asArray<any>(input?.sceneTree ?? input?.scene_tree).map((node) => {
    if (typeof node === 'string') return node;
    return `${node?.name ?? 'Node'} (${node?.type ?? 'Unknown'})`;
  });

  return {
    id: docId,
    errorName: String(input?.errorName ?? input?.error?.name ?? 'UnknownError'),
    errorMessage: String(input?.errorMessage ?? input?.error?.message ?? ''),
    nodePath: String(input?.nodePath ?? input?.error?.node_path ?? ''),
    scenePath: String(input?.scenePath ?? input?.error?.scene_path ?? ''),
    timeAgo: toTimeAgo(input?.lastSeen ?? input?.timestamp),
    firstSeen: toShortDate(input?.firstSeen ?? input?.first_seen ?? input?.timestamp),
    lastSeen: toShortDate(input?.lastSeen ?? input?.last_seen ?? input?.timestamp),
    userCount: Number(input?.userCount ?? input?.user_count ?? 0),
    hasReplay: Boolean(input?.hasReplay ?? input?.has_replay),
    status: (input?.status ?? 'new') as CrashStatus,
    platforms: asArray<any>(input?.platforms).map((p) => String(p).toLowerCase()) as (
      | 'win'
      | 'mac'
      | 'linux'
      | 'android'
      | 'ios'
    )[],
    stackTrace,
    sceneTree,
    context: {
      level: String(input?.context?.level ?? ''),
      gameState: String(input?.context?.gameState ?? input?.context?.game_state ?? ''),
      signalsFired: asArray<string>(input?.context?.signalsFired ?? input?.context?.signals_fired),
      physicsState: String(input?.context?.physicsState ?? input?.context?.physics_state ?? ''),
    },
  };
}

function mapReplay(docId: string, input: any): Replay {
  const markers = asArray<any>(input?.markers ?? input?.frames).map((marker) => ({
    time: Number(marker?.time ?? marker?.time_ms ?? 0),
    type: (marker?.type ?? 'scene') as 'scene' | 'signal' | 'input' | 'crash',
    label: String(marker?.label ?? marker?.data?.label ?? marker?.data?.action ?? marker?.type ?? 'event'),
  }));

  const max = Math.max(...markers.map((m) => m.time), 0);
  const mins = Math.floor(max / 60);
  const secs = max % 60;

  return {
    id: docId,
    crashId: String(input?.crashId ?? input?.crash_id ?? ''),
    gameName: String(input?.gameName ?? input?.game_name ?? 'Unknown Game'),
    crashTitle: String(input?.crashTitle ?? input?.crash_title ?? 'Crash Replay'),
    date: toShortDate(input?.date ?? input?.timestamp),
    duration: `${mins}:${String(secs).padStart(2, '0')}`,
    markers,
  };
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
  const token = await credential.user.getIdToken();
  _authToken = token;
  return {
    token,
    user: mapAuthUser(credential.user),
  };
}

export async function register(name: string, email: string, password: string): Promise<AuthResult> {
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
  await updateProfile(credential.user, { displayName: name });
  const token = await credential.user.getIdToken();
  _authToken = token;

  await setDoc(doc(firebaseDb, 'users', credential.user.uid), {
    uid: credential.user.uid,
    email,
    name,
    createdAt: Timestamp.now(),
  });

  return {
    token,
    user: {
      id: credential.user.uid,
      email,
      name,
    },
  };
}

export async function logout(): Promise<void> {
  _authToken = null;
  await signOut(firebaseAuth);
}

export async function loginWithGoogleIdToken(idToken: string): Promise<AuthResult> {
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(firebaseAuth, credential);
  const token = await result.user.getIdToken();
  _authToken = token;

  await setDoc(
    doc(firebaseDb, 'users', result.user.uid),
    {
      uid: result.user.uid,
      email: result.user.email ?? '',
      name: result.user.displayName ?? '',
      createdAt: Timestamp.now(),
    },
    { merge: true },
  );

  return {
    token,
    user: mapAuthUser(result.user),
  };
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(firebaseAuth, email);
}

export async function fetchProjects(): Promise<Project[]> {
  const snapshot = await getDocs(query(collection(firebaseDb, 'projects'), orderBy('name', 'asc')));
  const realData = snapshot.docs.map((item) => ({
    id: item.id,
    name: String(item.data()?.name ?? 'Untitled Project'),
  }));
  // Fall back to mock data if no real data exists
  return realData.length > 0 ? realData : mockProjects;
}

export async function fetchOverview(projectId: string): Promise<{ trend: TrendPoint[]; activeSessions: number }> {
  const crashSnapshot = await getDocs(
    query(collection(firebaseDb, 'crashes'), where('projectId', '==', projectId)),
  );

  if (crashSnapshot.empty) {
    // Return mock trend data if no crashes exist
    return {
      trend: mockTrendData,
      activeSessions: 5,
    };
  }

  const points = new Map<string, number>();
  for (const crash of crashSnapshot.docs) {
    const data = crash.data();
    const day = toShortDate(data.lastSeen ?? data.timestamp);
    if (!day) continue;
    points.set(day, (points.get(day) ?? 0) + 1);
  }

  const trend = [...points.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([day, count]) => ({ day: day.slice(5), count }));

  return {
    trend,
    activeSessions: 0,
  };
}

export async function fetchCrashes(projectId: string): Promise<CrashEvent[]> {
  const snapshot = await getDocs(
    query(
      collection(firebaseDb, 'crashes'),
      where('projectId', '==', projectId),
      orderBy('lastSeen', 'desc'),
    ),
  );
  const realData = snapshot.docs.map((item) => mapCrash(item.id, item.data()));
  // Fall back to mock data if no real crashes exist
  return realData.length > 0 ? realData : mockCrashes;
}

export async function fetchCrashById(crashId: string): Promise<CrashEvent> {
  const snapshot = await getDoc(doc(firebaseDb, 'crashes', crashId));
  if (!snapshot.exists()) {
    // Fall back to mock data if crash not found in Firestore
    const mockCrash = mockCrashes.find(c => c.id === crashId);
    if (mockCrash) return mockCrash;
    throw new Error('Crash not found');
  }
  return mapCrash(snapshot.id, snapshot.data());
}

export async function fetchReplays(): Promise<Replay[]> {
  const snapshot = await getDocs(query(collection(firebaseDb, 'replays'), orderBy('date', 'desc')));
  const realData = snapshot.docs.map((item) => mapReplay(item.id, item.data()));
  // Fall back to mock data if no real replays exist
  return realData.length > 0 ? realData : mockReplays;
}

export async function fetchReplayById(replayId: string): Promise<Replay> {
  const snapshot = await getDoc(doc(firebaseDb, 'replays', replayId));
  if (!snapshot.exists()) {
    // Fall back to mock data if replay not found in Firestore
    const mockReplay = mockReplays.find(r => r.id === replayId);
    if (mockReplay) return mockReplay;
    throw new Error('Replay not found');
  }
  return mapReplay(snapshot.id, snapshot.data());
}

export async function fetchAlertRules(): Promise<AlertRule[]> {
  const snapshot = await getDocs(query(collection(firebaseDb, 'alertRules'), orderBy('condition', 'asc')));
  const realData = snapshot.docs.map((item) => {
    const data = item.data();
    return {
      id: item.id,
      condition: String(data.condition ?? ''),
      channel: (data.channel ?? 'push') as 'push' | 'email' | 'discord',
      enabled: Boolean(data.enabled),
      projectId: data.projectId == null ? null : String(data.projectId),
    };
  });
  // Fall back to mock data if no real rules exist
  return realData.length > 0 ? realData : mockAlertRules;
}

export async function fetchAlertEvents(): Promise<AlertEvent[]> {
  const snapshot = await getDocs(query(collection(firebaseDb, 'alertEvents'), orderBy('createdAt', 'desc')));
  const realData = snapshot.docs.map((item) => {
    const data = item.data();
    return {
      id: item.id,
      ruleId: String(data.ruleId ?? ''),
      message: String(data.message ?? ''),
      timeAgo: toTimeAgo(data.createdAt),
      crashId: String(data.crashId ?? ''),
    };
  });
  // Fall back to mock data if no real events exist
  return realData.length > 0 ? realData : mockAlertEvents;
}

export async function fetchTeamMembers(projectId: string): Promise<TeamMember[]> {
  const normalizedProjectId = projectId.trim();
  if (!normalizedProjectId) {
    throw new Error('Project is required to load team members.');
  }

  const snapshot = await getDocs(
    query(collection(firebaseDb, 'teamMembers'), where('projectId', '==', normalizedProjectId), orderBy('name', 'asc')),
  );
  return snapshot.docs.map((item) => {
    const data = item.data();
    return {
      id: item.id,
      projectId: String(data.projectId ?? normalizedProjectId),
      name: String(data.name ?? ''),
      email: normalizeEmail(String(data.email ?? '')),
      role: validateTeamRole((data.role ?? 'member') as TeamMember['role']),
    };
  });
}

export async function createProject(name: string): Promise<Project> {
  const ref = await addDoc(collection(firebaseDb, 'projects'), {
    name,
    createdAt: Timestamp.now(),
  });
  return { id: ref.id, name };
}

export async function updateCrashStatus(crashId: string, status: CrashStatus): Promise<void> {
  await updateDoc(doc(firebaseDb, 'crashes', crashId), {
    status,
    updatedAt: Timestamp.now(),
  });
}

export async function createTeamMember(
  projectId: string,
  name: string,
  email: string,
  role: TeamMember['role'] = 'member',
): Promise<TeamMember> {
  const normalizedProjectId = projectId.trim();
  const normalizedName = name.trim();
  const normalizedEmail = normalizeEmail(email);
  const normalizedRole = validateTeamRole(role);

  if (!normalizedProjectId) {
    throw new Error('Project is required to add a team member.');
  }
  if (!normalizedName) {
    throw new Error('Member name is required.');
  }
  if (!validateEmail(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const existingSnapshot = await getDocs(
    query(collection(firebaseDb, 'teamMembers'), where('projectId', '==', normalizedProjectId)),
  );
  const duplicate = existingSnapshot.docs.some((item) => normalizeEmail(String(item.data()?.email ?? '')) === normalizedEmail);
  if (duplicate) {
    throw new Error('This email is already in the team for this project.');
  }

  const ref = await addDoc(collection(firebaseDb, 'teamMembers'), {
    projectId: normalizedProjectId,
    name: normalizedName,
    email: normalizedEmail,
    role: normalizedRole,
    createdAt: Timestamp.now(),
    createdBy: firebaseAuth.currentUser?.uid ?? null,
  });

  return {
    id: ref.id,
    projectId: normalizedProjectId,
    name: normalizedName,
    email: normalizedEmail,
    role: normalizedRole,
  };
}

export async function updateTeamMember(
  memberId: string,
  updates: { name: string; email: string; role: TeamMember['role'] },
): Promise<void> {
  const normalizedMemberId = memberId.trim();
  const normalizedName = updates.name.trim();
  const normalizedEmail = normalizeEmail(updates.email);
  const normalizedRole = validateTeamRole(updates.role);

  if (!normalizedMemberId) {
    throw new Error('Member is required to update.');
  }
  if (!normalizedName) {
    throw new Error('Member name is required.');
  }
  if (!validateEmail(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const memberRef = doc(firebaseDb, 'teamMembers', normalizedMemberId);
  const current = await getDoc(memberRef);
  if (!current.exists()) {
    throw new Error('Team member not found.');
  }

  const projectId = String(current.data()?.projectId ?? '').trim();
  if (!projectId) {
    throw new Error('Team member has no project association.');
  }

  const projectMembersSnapshot = await getDocs(
    query(collection(firebaseDb, 'teamMembers'), where('projectId', '==', projectId)),
  );
  const duplicate = projectMembersSnapshot.docs.some(
    (item) => item.id !== normalizedMemberId && normalizeEmail(String(item.data()?.email ?? '')) === normalizedEmail,
  );
  if (duplicate) {
    throw new Error('Another member with this email already exists in this project.');
  }

  await updateDoc(memberRef, {
    name: normalizedName,
    email: normalizedEmail,
    role: normalizedRole,
    updatedAt: Timestamp.now(),
  });
}

export async function deleteTeamMember(memberId: string): Promise<void> {
  const normalizedMemberId = memberId.trim();
  if (!normalizedMemberId) {
    throw new Error('Member is required to remove.');
  }

  const memberRef = doc(firebaseDb, 'teamMembers', normalizedMemberId);
  const current = await getDoc(memberRef);
  if (!current.exists()) {
    throw new Error('Team member not found.');
  }

  await deleteDoc(memberRef);
}

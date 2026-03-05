// Mock data for the Obliesk app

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
  status: 'new' | 'seen' | 'resolved' | 'ignored';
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
  projectId: string | null; // null = global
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
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'member';
}

export const projects: Project[] = [
  { id: '1', name: 'Dungeon Crawler RPG' },
  { id: '2', name: 'Space Shooter' },
  { id: '3', name: 'Puzzle Platformer' },
];

export const crashes: CrashEvent[] = [
  {
    id: 'c1',
    errorName: 'NullReferenceException',
    errorMessage: 'Attempted to call method on null instance',
    nodePath: 'World/Player/Weapon/Sprite2D',
    scenePath: 'res://scenes/player.tscn',
    timeAgo: '2m ago',
    firstSeen: '2026-03-01',
    lastSeen: '2026-03-04',
    userCount: 142,
    hasReplay: true,
    status: 'new',
    platforms: ['win', 'linux'],
    stackTrace: [
      'at Player._process() - res://scripts/player.gd:45',
      'at Weapon.fire() - res://scripts/weapon.gd:23',
      'at Sprite2D.update_frame() - res://scripts/sprite_ext.gd:12',
      'at SceneTree._process() - <built-in>',
    ],
    sceneTree: [
      'World',
      '  ├─ Player (CharacterBody2D)',
      '  │  ├─ CollisionShape2D',
      '  │  ├─ Weapon (Node2D)',
      '  │  │  ├─ Sprite2D ← CRASH',
      '  │  │  └─ AudioStreamPlayer2D',
      '  │  └─ Camera2D',
      '  ├─ TileMap',
      '  └─ UI (CanvasLayer)',
    ],
    context: {
      level: 'Level 3 - Dark Caverns',
      gameState: 'combat',
      signalsFired: ['weapon_equipped', 'enemy_spotted', 'attack_pressed'],
      physicsState: 'velocity: (230, -45), on_floor: true',
    },
  },
  {
    id: 'c2',
    errorName: 'IndexOutOfBounds',
    errorMessage: 'Array index 5 out of bounds (size: 3)',
    nodePath: 'World/EnemyManager/Spawner',
    scenePath: 'res://scenes/enemy_manager.tscn',
    timeAgo: '15m ago',
    firstSeen: '2026-03-02',
    lastSeen: '2026-03-04',
    userCount: 89,
    hasReplay: true,
    status: 'new',
    platforms: ['win', 'mac', 'linux'],
    stackTrace: [
      'at EnemyManager.spawn_wave() - res://scripts/enemy_manager.gd:78',
      'at Spawner.get_spawn_point() - res://scripts/spawner.gd:34',
      'at Array.get() - <built-in>',
    ],
    sceneTree: [
      'World',
      '  ├─ EnemyManager (Node2D)',
      '  │  ├─ Spawner ← CRASH',
      '  │  └─ EnemyPool',
      '  ├─ Player',
      '  └─ TileMap',
    ],
    context: {
      level: 'Level 5 - Volcano',
      gameState: 'wave_spawning',
      signalsFired: ['wave_started', 'spawn_timer_timeout'],
      physicsState: 'N/A',
    },
  },
  {
    id: 'c3',
    errorName: 'StackOverflow',
    errorMessage: 'Stack overflow in recursive function',
    nodePath: 'World/AI/PathFinder',
    scenePath: 'res://scenes/ai_controller.tscn',
    timeAgo: '1h ago',
    firstSeen: '2026-02-28',
    lastSeen: '2026-03-04',
    userCount: 34,
    hasReplay: false,
    status: 'seen',
    platforms: ['win', 'mac', 'android'],
    stackTrace: [
      'at PathFinder.find_path() - res://scripts/pathfinder.gd:120',
      'at PathFinder.find_path() - res://scripts/pathfinder.gd:120 (recursive)',
      '... 998 more frames ...',
    ],
    sceneTree: [
      'World',
      '  ├─ AI (Node2D)',
      '  │  ├─ PathFinder ← CRASH',
      '  │  └─ BehaviorTree',
      '  └─ NavigationRegion2D',
    ],
    context: {
      level: 'Level 2 - Forest',
      gameState: 'exploring',
      signalsFired: ['enemy_patrol_started', 'path_requested'],
      physicsState: 'N/A',
    },
  },
  {
    id: 'c4',
    errorName: 'InvalidResource',
    errorMessage: "Resource 'res://sprites/missing.png' not found",
    nodePath: 'UI/Inventory/ItemSlot',
    scenePath: 'res://scenes/inventory.tscn',
    timeAgo: '3h ago',
    firstSeen: '2026-03-03',
    lastSeen: '2026-03-04',
    userCount: 12,
    hasReplay: true,
    status: 'seen',
    platforms: ['android', 'ios'],
    stackTrace: [
      'at ItemSlot._ready() - res://scripts/item_slot.gd:8',
      'at ResourceLoader.load() - <built-in>',
    ],
    sceneTree: [
      'UI (CanvasLayer)',
      '  ├─ Inventory (Control)',
      '  │  ├─ ItemSlot ← CRASH',
      '  │  ├─ ItemSlot',
      '  │  └─ ItemSlot',
      '  └─ HUD',
    ],
    context: {
      level: 'Level 1 - Village',
      gameState: 'inventory_open',
      signalsFired: ['inventory_opened', 'item_selected'],
      physicsState: 'paused',
    },
  },
  {
    id: 'c5',
    errorName: 'SignalNotFound',
    errorMessage: "Signal 'on_death' not found on node",
    nodePath: 'World/Boss/HealthBar',
    scenePath: 'res://scenes/boss.tscn',
    timeAgo: '1d ago',
    firstSeen: '2026-02-20',
    lastSeen: '2026-03-03',
    userCount: 7,
    hasReplay: false,
    status: 'resolved',
    platforms: ['win'],
    stackTrace: [
      'at Boss._ready() - res://scripts/boss.gd:15',
      'at HealthBar.connect_signals() - res://scripts/health_bar.gd:9',
    ],
    sceneTree: [
      'World',
      '  ├─ Boss (CharacterBody2D)',
      '  │  ├─ HealthBar ← CRASH',
      '  │  ├─ AnimationPlayer',
      '  │  └─ CollisionShape2D',
    ],
    context: {
      level: 'Level 10 - Throne Room',
      gameState: 'boss_encounter',
      signalsFired: ['boss_room_entered'],
      physicsState: 'velocity: (0, 0), on_floor: true',
    },
  },
];

export const replays: Replay[] = [
  {
    id: 'r1',
    crashId: 'c1',
    gameName: 'Dungeon Crawler RPG',
    crashTitle: 'NullReferenceException in Sprite2D',
    date: '2026-03-04',
    duration: '0:32',
    markers: [
      { time: 0, type: 'scene', label: 'Level loaded' },
      { time: 5, type: 'input', label: 'Move right' },
      { time: 12, type: 'signal', label: 'weapon_equipped' },
      { time: 18, type: 'input', label: 'Attack pressed' },
      { time: 22, type: 'signal', label: 'enemy_spotted' },
      { time: 28, type: 'input', label: 'Attack pressed' },
      { time: 30, type: 'crash', label: 'CRASH' },
    ],
  },
  {
    id: 'r2',
    crashId: 'c2',
    gameName: 'Dungeon Crawler RPG',
    crashTitle: 'IndexOutOfBounds in Spawner',
    date: '2026-03-04',
    duration: '1:15',
    markers: [
      { time: 0, type: 'scene', label: 'Level loaded' },
      { time: 15, type: 'signal', label: 'wave_started' },
      { time: 30, type: 'input', label: 'Move left' },
      { time: 45, type: 'signal', label: 'spawn_timer_timeout' },
      { time: 60, type: 'signal', label: 'spawn_timer_timeout' },
      { time: 72, type: 'crash', label: 'CRASH' },
    ],
  },
  {
    id: 'r3',
    crashId: 'c4',
    gameName: 'Dungeon Crawler RPG',
    crashTitle: 'InvalidResource in ItemSlot',
    date: '2026-03-03',
    duration: '0:18',
    markers: [
      { time: 0, type: 'scene', label: 'Village loaded' },
      { time: 8, type: 'input', label: 'Open inventory' },
      { time: 10, type: 'signal', label: 'inventory_opened' },
      { time: 14, type: 'signal', label: 'item_selected' },
      { time: 16, type: 'crash', label: 'CRASH' },
    ],
  },
];

export const alertRules: AlertRule[] = [
  { id: 'ar1', condition: 'Crash count > 10 users', channel: 'discord', enabled: true, projectId: '1' },
  { id: 'ar2', condition: 'New crash detected', channel: 'push', enabled: true, projectId: null },
  { id: 'ar3', condition: 'Crash on Android platform', channel: 'email', enabled: false, projectId: '1' },
];

export const alertEvents: AlertEvent[] = [
  { id: 'ae1', ruleId: 'ar1', message: 'NullReferenceException hit 142 users', timeAgo: '5m ago', crashId: 'c1' },
  { id: 'ae2', ruleId: 'ar2', message: 'New crash: IndexOutOfBounds in Spawner', timeAgo: '20m ago', crashId: 'c2' },
  { id: 'ae3', ruleId: 'ar2', message: 'New crash: StackOverflow in PathFinder', timeAgo: '1h ago', crashId: 'c3' },
];

export const teamMembers: TeamMember[] = [
  { id: 'u1', name: 'Alex Chen', email: 'alex@studio.dev', role: 'owner' },
  { id: 'u2', name: 'Sam Rivera', email: 'sam@studio.dev', role: 'admin' },
  { id: 'u3', name: 'Jordan Lee', email: 'jordan@studio.dev', role: 'member' },
];

export const trendData = [
  { day: 'Mon', count: 12 },
  { day: 'Tue', count: 19 },
  { day: 'Wed', count: 8 },
  { day: 'Thu', count: 24 },
  { day: 'Fri', count: 15 },
  { day: 'Sat', count: 6 },
  { day: 'Sun', count: 31 },
];

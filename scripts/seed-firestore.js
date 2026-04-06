/* eslint-disable no-console */
const admin = require('firebase-admin');

function initFirebaseAdmin() {
  if (admin.apps.length > 0) return admin.app();

  const projectId = process.env.FIREBASE_PROJECT_ID;

  if (projectId) {
    return admin.initializeApp({ projectId });
  }

  return admin.initializeApp();
}

function isoDaysAgo(daysAgo) {
  const now = new Date();
  const d = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

async function seed() {
  initFirebaseAdmin();

  const db = admin.firestore();
  const batch = db.batch();

  const projectARef = db.collection('projects').doc('demo-project-a');
  const projectBRef = db.collection('projects').doc('demo-project-b');

  batch.set(projectARef, {
    name: 'Skyline Runner',
    createdAt: admin.firestore.Timestamp.now(),
  }, { merge: true });

  batch.set(projectBRef, {
    name: 'Dungeon Pulse',
    createdAt: admin.firestore.Timestamp.now(),
  }, { merge: true });

  const crashes = [
    {
      id: 'crash-a-001',
      projectId: 'demo-project-a',
      errorName: 'NullReferenceException',
      errorMessage: 'Attempted to call method on null instance',
      nodePath: 'World/Player/Weapon/Sprite2D',
      scenePath: 'res://scenes/level_03.tscn',
      firstSeen: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(3))),
      lastSeen: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(0))),
      userCount: 14,
      hasReplay: true,
      status: 'new',
      platforms: ['win', 'mac'],
      stackTrace: [
        'at Player._process - res://scripts/player.gd:45',
        'at Weapon.fire - res://scripts/weapon.gd:23',
      ],
      sceneTree: ['World (Node2D)', 'Player (CharacterBody2D)', 'Weapon (Node2D)', 'Sprite2D (Sprite2D)'],
      context: {
        level: 'Level 3 - Dark Caverns',
        gameState: 'combat',
        signalsFired: ['enemy_spotted', 'attack_pressed'],
        physicsState: 'velocity=(230,-45), on_floor=true',
      },
    },
    {
      id: 'crash-a-002',
      projectId: 'demo-project-a',
      errorName: 'IndexOutOfBounds',
      errorMessage: 'Invalid get index 5 on Array',
      nodePath: 'World/UI/InventoryPanel',
      scenePath: 'res://scenes/ui/inventory.tscn',
      firstSeen: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(5))),
      lastSeen: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(1))),
      userCount: 6,
      hasReplay: false,
      status: 'seen',
      platforms: ['android', 'ios'],
      stackTrace: [
        'at InventoryPanel.refresh - res://scripts/ui/inventory_panel.gd:88',
        'at HUD._ready - res://scripts/ui/hud.gd:14',
      ],
      sceneTree: ['HUD (Control)', 'InventoryPanel (PanelContainer)'],
      context: {
        level: 'Safehouse',
        gameState: 'inventory_open',
        signalsFired: ['inventory_opened'],
        physicsState: 'n/a',
      },
    },
    {
      id: 'crash-b-001',
      projectId: 'demo-project-b',
      errorName: 'PhysicsBodyError',
      errorMessage: 'Body entered invalid simulation state',
      nodePath: 'Arena/Boss/Body',
      scenePath: 'res://scenes/boss_fight.tscn',
      firstSeen: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(7))),
      lastSeen: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(2))),
      userCount: 22,
      hasReplay: true,
      status: 'resolved',
      platforms: ['win', 'linux'],
      stackTrace: [
        'at Boss._physics_process - res://scripts/boss.gd:201',
        'at ArenaController.tick - res://scripts/arena_controller.gd:76',
      ],
      sceneTree: ['Arena (Node3D)', 'Boss (CharacterBody3D)', 'Body (RigidBody3D)'],
      context: {
        level: 'Arena Prime',
        gameState: 'boss_phase_2',
        signalsFired: ['phase_changed', 'shield_broken'],
        physicsState: 'velocity=(0,0,13)',
      },
    },
  ];

  for (const crash of crashes) {
    const ref = db.collection('crashes').doc(crash.id);
    batch.set(ref, crash, { merge: true });
  }

  const replays = [
    {
      id: 'replay-a-001',
      crashId: 'crash-a-001',
      gameName: 'Skyline Runner',
      crashTitle: 'NullReferenceException in Weapon.fire',
      date: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(0))),
      markers: [
        { time: 0, type: 'scene', label: 'Level loaded' },
        { time: 8, type: 'input', label: 'Dash pressed' },
        { time: 14, type: 'signal', label: 'enemy_spotted' },
        { time: 22, type: 'crash', label: 'NullReferenceException' },
      ],
    },
    {
      id: 'replay-b-001',
      crashId: 'crash-b-001',
      gameName: 'Dungeon Pulse',
      crashTitle: 'PhysicsBodyError in boss phase',
      date: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(2))),
      markers: [
        { time: 0, type: 'scene', label: 'Arena loaded' },
        { time: 18, type: 'signal', label: 'phase_changed' },
        { time: 36, type: 'input', label: 'Block released' },
        { time: 41, type: 'crash', label: 'PhysicsBodyError' },
      ],
    },
  ];

  for (const replay of replays) {
    const ref = db.collection('replays').doc(replay.id);
    batch.set(ref, replay, { merge: true });
  }

  const alertRules = [
    {
      id: 'rule-001',
      condition: 'Notify when crash affects 10+ users',
      channel: 'discord',
      enabled: true,
      projectId: 'demo-project-a',
    },
    {
      id: 'rule-002',
      condition: 'Notify on any new crash group',
      channel: 'push',
      enabled: true,
      projectId: null,
    },
  ];

  for (const rule of alertRules) {
    const ref = db.collection('alertRules').doc(rule.id);
    batch.set(ref, rule, { merge: true });
  }

  const alertEvents = [
    {
      id: 'alert-evt-001',
      ruleId: 'rule-001',
      message: 'NullReferenceException crossed 10 affected users',
      crashId: 'crash-a-001',
      createdAt: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(0))),
    },
    {
      id: 'alert-evt-002',
      ruleId: 'rule-002',
      message: 'New crash group detected in Dungeon Pulse',
      crashId: 'crash-b-001',
      createdAt: admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(2))),
    },
  ];

  for (const event of alertEvents) {
    const ref = db.collection('alertEvents').doc(event.id);
    batch.set(ref, event, { merge: true });
  }

  const teamMembers = [
    {
      id: 'team-a-owner',
      projectId: 'demo-project-a',
      name: 'Ava Reed',
      email: 'ava@obliesk.dev',
      role: 'owner',
      userId: 'demo-owner-a',
    },
    {
      id: 'team-a-member',
      projectId: 'demo-project-a',
      name: 'Noah Chen',
      email: 'noah@obliesk.dev',
      role: 'member',
      userId: 'demo-member-a',
    },
    {
      id: 'team-b-owner',
      projectId: 'demo-project-b',
      name: 'Mia Torres',
      email: 'mia@obliesk.dev',
      role: 'owner',
      userId: 'demo-owner-b',
    },
  ];

  for (const member of teamMembers) {
    const ref = db.collection('teamMembers').doc(member.id);
    batch.set(ref, member, { merge: true });
  }

  await batch.commit();

  console.log('Firestore seed complete. Seeded collections: projects, crashes, replays, alertRules, alertEvents, teamMembers.');
}

seed().catch((error) => {
  console.error('Firestore seed failed.');
  console.error(error);
  process.exit(1);
});

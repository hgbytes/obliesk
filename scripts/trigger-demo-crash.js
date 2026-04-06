#!/usr/bin/env node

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

function isoNow() {
  return new Date().toISOString();
}

function isoDaysAgo(daysAgo) {
  const now = new Date();
  const d = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

function parseArgs(argv) {
  const args = {
    projectId: process.env.FIREBASE_DEMO_PROJECT_ID || '',
    projectName: process.env.FIREBASE_DEMO_PROJECT_NAME || 'Demo Crash Project',
    gameName: process.env.FIREBASE_DEMO_GAME_NAME || 'Obliesk Demo',
    errorName: process.env.FIREBASE_DEMO_ERROR_NAME || 'NullReferenceException',
    errorMessage:
      process.env.FIREBASE_DEMO_ERROR_MESSAGE || 'Attempted to call method on null instance',
    withReplay: true,
    withAlert: true,
  };

  for (let index = 2; index < argv.length; index += 1) {
    const current = argv[index];
    const next = argv[index + 1];

    if (current === '--projectId' && next) {
      args.projectId = next;
      index += 1;
    } else if (current === '--projectName' && next) {
      args.projectName = next;
      index += 1;
    } else if (current === '--gameName' && next) {
      args.gameName = next;
      index += 1;
    } else if (current === '--errorName' && next) {
      args.errorName = next;
      index += 1;
    } else if (current === '--errorMessage' && next) {
      args.errorMessage = next;
      index += 1;
    } else if (current === '--no-replay') {
      args.withReplay = false;
    } else if (current === '--no-alert') {
      args.withAlert = false;
    }
  }

  return args;
}

async function resolveProject(db, requestedProjectId, projectName) {
  if (requestedProjectId) {
    return { id: requestedProjectId, name: projectName };
  }

  const projectsSnapshot = await db.collection('projects').limit(1).get();
  if (!projectsSnapshot.empty) {
    const projectDoc = projectsSnapshot.docs[0];
    return {
      id: projectDoc.id,
      name: String(projectDoc.data()?.name ?? projectName),
    };
  }

  const ref = db.collection('projects').doc(`demo-${Date.now()}`);
  await ref.set(
    {
      name: projectName,
      createdAt: admin.firestore.Timestamp.now(),
      createdBy: 'demo-trigger-script',
    },
    { merge: true },
  );

  return { id: ref.id, name: projectName };
}

async function seedDemoCrash() {
  initFirebaseAdmin();

  const db = admin.firestore();
  const args = parseArgs(process.argv);
  const project = await resolveProject(db, args.projectId, args.projectName);

  const crashId = `demo-crash-${Date.now()}`;
  const replayId = `demo-replay-${Date.now()}`;
  const alertEventId = `demo-alert-${Date.now()}`;
  const now = admin.firestore.Timestamp.now();
  const lastSeen = admin.firestore.Timestamp.fromDate(new Date(isoNow()));
  const firstSeen = admin.firestore.Timestamp.fromDate(new Date(isoDaysAgo(0)));

  const crashRef = db.collection('crashes').doc(crashId);
  const replayRef = db.collection('replays').doc(replayId);
  const alertRulesSnapshot = await db.collection('alertRules').where('projectId', 'in', [project.id, null]).limit(1).get();
  const ruleId = alertRulesSnapshot.empty ? null : alertRulesSnapshot.docs[0].id;
  const alertRef = db.collection('alertEvents').doc(alertEventId);

  const batch = db.batch();

  batch.set(
    crashRef,
    {
      projectId: project.id,
      errorName: args.errorName,
      errorMessage: args.errorMessage,
      nodePath: 'World/Player/Weapon/Sprite2D',
      scenePath: 'res://scenes/demo_crash.tscn',
      firstSeen,
      lastSeen,
      userCount: 1,
      hasReplay: args.withReplay,
      status: 'new',
      platforms: ['android', 'ios'],
      stackTrace: [
        'at Player._process() - res://scripts/player.gd:45',
        'at Weapon.fire() - res://scripts/weapon.gd:23',
        'at Sprite2D.update_frame() - res://scripts/sprite_ext.gd:12',
      ],
      sceneTree: [
        'World',
        '  ├─ Player (CharacterBody2D)',
        '  │  ├─ Weapon (Node2D)',
        '  │  │  ├─ Sprite2D ← CRASH',
        '  │  │  └─ AudioStreamPlayer2D',
        '  │  └─ Camera2D',
      ],
      context: {
        level: 'Demo Level',
        gameState: 'combat',
        signalsFired: ['weapon_equipped', 'enemy_spotted', 'attack_pressed'],
        physicsState: 'velocity: (230, -45), on_floor: true',
      },
      createdAt: now,
      updatedAt: now,
      createdBy: 'demo-trigger-script',
    },
    { merge: true },
  );

  if (args.withReplay) {
    batch.set(
      replayRef,
      {
        crashId,
        projectId: project.id,
        gameName: args.gameName,
        crashTitle: `${args.errorName} in demo scene`,
        date: lastSeen,
        duration: '0:32',
        markers: [
          { time: 0, type: 'scene', label: 'Level loaded' },
          { time: 5, type: 'input', label: 'Move right' },
          { time: 12, type: 'signal', label: 'weapon_equipped' },
          { time: 18, type: 'input', label: 'Attack pressed' },
          { time: 22, type: 'signal', label: 'enemy_spotted' },
          { time: 30, type: 'crash', label: args.errorName },
        ],
        createdAt: now,
        updatedAt: now,
        createdBy: 'demo-trigger-script',
      },
      { merge: true },
    );
  }

  if (args.withAlert) {
    batch.set(
      alertRef,
      {
        ruleId,
        crashId,
        message: `${args.errorName} triggered in ${project.name}`,
        createdAt: now,
        createdBy: 'demo-trigger-script',
      },
      { merge: true },
    );
  }

  await batch.commit();

  console.log('Demo crash triggered successfully.');
  console.log(`Project: ${project.name} (${project.id})`);
  console.log(`Crash: ${crashId}`);
  if (args.withReplay) console.log(`Replay: ${replayId}`);
  if (args.withAlert) console.log(`Alert event: ${alertEventId}`);
}

seedDemoCrash().catch((error) => {
  console.error('Demo crash trigger failed.');
  console.error(error);
  process.exit(1);
});

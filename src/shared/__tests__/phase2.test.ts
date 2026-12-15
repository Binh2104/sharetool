import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCharacterView, resolveCharacterRigAnchor, updateCharacterView } from '../../character/rig';
import { buildPropView } from '../../scene/props';
import {
  deleteLocalCharacter,
  loadLocalCharacters,
  saveLocalCharacter,
} from '../../server/localCharactersService';
import { getPublishCapabilities } from '../../server/publishService';
import { createStarterProject, DEFAULT_SETTINGS, STARTER_CHARACTERS, STARTER_SCRIPT } from '../assets';
import { CharacterSchema, ShotSchema, getStageDimensionsForAspectRatio } from '../schemas';
import { buildTimeline, resolveStateAt } from '../timeline';

describe('Phase 2 — Aspect Ratio 16:9, Boong V2 rig, V2 Emotions & Emotion Shifts', () => {
  it('computes stage dimensions cleanly for both 9:16 vertical and 16:9 landscape', () => {
    expect(getStageDimensionsForAspectRatio('9:16', 'final-1080p')).toEqual({ width: 1080, height: 1920 });
    expect(getStageDimensionsForAspectRatio('9:16', 'draft-540p')).toEqual({ width: 540, height: 960 });
    expect(getStageDimensionsForAspectRatio('16:9', 'final-1080p')).toEqual({ width: 1920, height: 1080 });
    expect(getStageDimensionsForAspectRatio('16:9', 'draft-540p')).toEqual({ width: 960, height: 540 });
  });

  it('builds and updates boong-v2 rig with all 6 V2 emotions, sweatDrop, and shiver deterministically', () => {
    const boongChar = CharacterSchema.parse({
      ...STARTER_CHARACTERS[0],
      id: 'boong-test',
      name: 'Boong',
      rigStyle: 'boong-v2',
      stickerOutline: false,
    });
    const rig = buildCharacterView(boongChar);
    const v2Emotions = ['star-eyes', 'dizzy', 'shocked', 'awkward', 'skeptical', 'laugh'] as const;
    for (const emotion of v2Emotions) {
      updateCharacterView(rig, {
        pose: 'talk',
        emotion,
        mouthShape: 'medium',
        timeMs: 1200,
        isSpeaking: true,
        facing: 'right',
        sweatDrop: true,
        shiver: emotion === 'shocked',
      });
    }
    expect(rig.root.children.length).toBeGreaterThan(0);
    rig.root.destroy({ children: true });
  });

  it('evaluates mid-sentence emotionShifts and 16:9 landscape slots in resolveStateAt()', () => {
    const project = createStarterProject();
    const firstShot = project.script.shots[0]!;
    const scriptWithShift = {
      ...STARTER_SCRIPT,
      shots: [
        {
          ...firstShot,
          characters: [
            {
              characterId: project.characters[0]!.id,
              slot: 'left' as const,
              facing: 'right' as const,
              initialPose: 'idle' as const,
              initialEmotion: 'neutral' as const,
              scale: 1,
              motion: 'none' as const,
              speed: 1,
              startAtMs: 0,
            },
          ],
          lines: [
            {
              speaker: project.characters[0]!.id,
              text: 'Ban đầu tưởng bình thường nhưng bất ngờ quay xe cực gắt.',
              emotion: 'neutral' as const,
              pose: 'talk' as const,
              sweatDrop: false,
              shiver: false,
              emotionShifts: [
                {
                  atRatio: 0.5,
                  emotion: 'shocked' as const,
                  pose: 'shrug' as const,
                  sweatDrop: true,
                  shiver: true,
                },
              ],
            },
          ],
        },
      ],
    };

    const timeline = buildTimeline(scriptWithShift, {}, { ...DEFAULT_SETTINGS, aspectRatio: '16:9' });
    const line = timeline.shots[0]!.lines[0]!;
    const earlyMs = line.startMs + Math.round(line.durationMs * 0.2);
    const lateMs = line.startMs + Math.round(line.durationMs * 0.75);

    const earlyState = resolveStateAt(timeline, scriptWithShift, project.characters, earlyMs, 1920)!;
    const lateState = resolveStateAt(timeline, scriptWithShift, project.characters, lateMs, 1920)!;

    expect(earlyState.characters[0]!.emotion).toBe('neutral');
    expect(earlyState.characters[0]!.pose).toBe('talk');
    expect(earlyState.characters[0]!.sweatDrop).toBe(false);
    expect(earlyState.characters[0]!.shiver).toBe(false);

    expect(lateState.characters[0]!.emotion).toBe('shocked');
    expect(lateState.characters[0]!.pose).toBe('shrug');
    expect(lateState.characters[0]!.sweatDrop).toBe(true);
    expect(lateState.characters[0]!.shiver).toBe(true);
  });

  it('reports local publish capabilities cleanly as disabled when env vars are unset', () => {
    const prevYt = process.env.PUBLISH_YOUTUBE_SCRIPT;
    const prevTt = process.env.PUBLISH_TIKTOK_SCRIPT;
    delete process.env.PUBLISH_YOUTUBE_SCRIPT;
    delete process.env.PUBLISH_TIKTOK_SCRIPT;
    try {
      expect(getPublishCapabilities()).toEqual({
        youtube: { enabled: false },
        tiktok: { enabled: false },
      });
    } finally {
      if (prevYt !== undefined) process.env.PUBLISH_YOUTUBE_SCRIPT = prevYt;
      if (prevTt !== undefined) process.env.PUBLISH_TIKTOK_SCRIPT = prevTt;
    }
  });
});

describe('Phase 3 — Hand Anchor Attachment, Cel V2 Props, Freeze & Comic HUD', () => {
  it('resolves hand-right, hand-left, and head stage coordinates deterministically after pose update', () => {
    const boong = CharacterSchema.parse({
      ...STARTER_CHARACTERS[0],
      id: 'boong-anchor',
      rigStyle: 'boong-v2',
    });
    const rig = buildCharacterView(boong);
    rig.root.x = 540;
    rig.root.y = 1400;
    updateCharacterView(rig, {
      pose: 'point',
      emotion: 'happy',
      mouthShape: 'medium',
      timeMs: 1000,
      isSpeaking: true,
      facing: 'right',
    });
    const rh = resolveCharacterRigAnchor(rig, 'hand-right');
    const lh = resolveCharacterRigAnchor(rig, 'hand-left');
    const hd = resolveCharacterRigAnchor(rig, 'head');

    expect(Number.isFinite(rh.x) && Number.isFinite(rh.y)).toBe(true);
    expect(Number.isFinite(lh.x) && Number.isFinite(lh.y)).toBe(true);
    expect(hd.y).toBeLessThan(rh.y);
    expect(rh.facingSign).toBe(1);
    rig.root.destroy({ children: true });
  });

  it('builds all 4 V2 cel-shaded props and validates attachTo + freeze + hudBadges schema', () => {
    for (const id of ['cafe-table-fg', 'tea-mug-closeup', 'microphone-hand', 'wind-streaks']) {
      const pv = buildPropView(id, { timeSec: 1.5, speed: 1 });
      expect(pv.children.length).toBeGreaterThanOrEqual(1);
      pv.destroy({ children: true });
    }

    const parsedShot = ShotSchema.parse({
      ...STARTER_SCRIPT.shots[0],
      freezeAtRatio: 0.5,
      freezeDurationMs: 650,
      hudBadges: [{ text: '⏱ 05s', tone: 'yellow', position: 'top-right', fromRatio: 0.1, untilRatio: 0.9 }],
      props: [
        {
          propId: 'tea-mug-closeup',
          x: 540,
          y: 1200,
          scale: 1,
          motion: 'none',
          startAtMs: 0,
          attachTo: { characterId: 'minh-nv', anchor: 'hand-right', offsetX: 0, offsetY: 0 },
          throwOutAtRatio: 0.7,
          visibleUntilRatio: 0.95,
        },
      ],
    });
    expect(parsedShot.props[0]?.attachTo?.anchor).toBe('hand-right');
    expect(parsedShot.freezeAtRatio).toBe(0.5);
    expect(parsedShot.hudBadges?.[0]?.text).toBe('⏱ 05s');
  });

  it('loads, saves, updates, and deletes characters cleanly in a private local folder', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boong-local-chars-'));
    try {
      const charA = CharacterSchema.parse({
        ...STARTER_CHARACTERS[0],
        id: 'private-host',
        name: 'Private Host',
        rigStyle: 'boong-v2',
      });
      const afterSave = saveLocalCharacter(charA, tmpDir);
      expect(afterSave.characters).toHaveLength(1);
      expect(afterSave.characters[0]?.id).toBe('private-host');

      const reloaded = loadLocalCharacters(tmpDir);
      expect(reloaded.configured).toBe(true);
      expect(reloaded.characters).toHaveLength(1);

      const afterDelete = deleteLocalCharacter('private-host', tmpDir);
      expect(afterDelete.characters).toHaveLength(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

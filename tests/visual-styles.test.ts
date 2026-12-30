import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyNaturalLanguageEdit,
  BACKGROUND_MUSIC_TRACKS,
  buildDefaultScenes,
  buildProjectSpec,
  buildSrtFromScenes,
  CLASSIC_STYLE_PRESETS,
  CORE_ENGINE_MODES,
  ENGINE_SUB_STYLES,
  getVisualStylePreset,
  isSafeReferenceUrl,
  NARRATOR_VOICES,
  VALID_VISUAL_STYLE_IDS,
  VISUAL_STYLES,
  VOICE_LANGUAGES,
} from '../src/lib/visual-styles.ts';

describe('Visual style catalog & project spec builder', () => {
  it('includes all 17 unique visual and production styles including cream sketch whiteboard and engine sub-styles', () => {
    assert.equal(VISUAL_STYLES.length, 17);
    assert.equal(VALID_VISUAL_STYLE_IDS.size, 17);
    assert.equal(VOICE_LANGUAGES.length, 46);
    assert.equal(CORE_ENGINE_MODES.length, 4);
    assert.equal(CLASSIC_STYLE_PRESETS.length, 12);
    assert.equal(BACKGROUND_MUSIC_TRACKS.length, 6);
    assert.equal(NARRATOR_VOICES.length, 14);

    const creamSketch = getVisualStylePreset('sketch-whiteboard');
    assert.equal(creamSketch.id, 'sketch-whiteboard');
    assert.deepEqual(creamSketch.keywordHeaders, [
      'OPENING APPS',
      'SOCIAL ACCOUNTS',
      'LOCK DOWN',
      'PASSWORD MANAGER',
    ]);
    assert.equal(creamSketch.recommendedEngine, 'whiteboard');
    assert.ok(ENGINE_SUB_STYLES.whiteboard.length >= 4);
    assert.ok(ENGINE_SUB_STYLES.manim.length >= 3);
  });

  it('builds a project spec with tone, voice gender, pen-in-hand, podcast mode, instructions, components, and versions', () => {
    const spec = buildProjectSpec({
      prompt: 'Explain 2FA and password managers.',
      visualStyle: 'neon-chalkboard',
      subStyle: 'neon-glow',
      voiceLanguage: 'pa_en',
      narratorTone: 'energetic',
      voiceGender: 'male',
      voiceId: 'male_4',
      dualVoiceConversational: true,
      penInHand: true,
      audioOnly: true,
      scriptMode: 'own_script',
      voiceInstructions: 'Speak calmly and pause on key rules.',
      videoInstructions: 'Show crisp lock icons and diagrams.',
      referenceUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      attachedAssetIds: ['11111111-1111-4111-8111-111111111111'],
      aspectRatio: '1:1',
      targetDurationSeconds: 600,
      brandOverlay: true,
      outroHandle: '@brilliantp',
      components: [
        {
          id: 'c-1',
          sceneId: 'scene-1',
          kind: 'illustration',
          description: 'Shield icon next to phone',
          animationType: 'draw_on',
        },
      ],
      versions: [
        {
          id: 'v-1',
          label: 'Initial cut',
          savedAt: '2026-12-27T10:00:00.000Z',
          scenes: [
            {
              id: 'scene-1',
              header: 'INTRO',
              narration: 'Stay safe online.',
              visualPrompt: 'Shield sketch',
              durationSeconds: 10,
            },
          ],
        },
      ],
    });

    assert.equal(spec.visualStyle, 'neon-chalkboard');
    assert.equal(spec.subStyle, 'neon-glow');
    assert.equal(spec.voiceLanguage, 'pa_en');
    assert.equal(spec.narratorTone, 'energetic');
    assert.equal(spec.voiceGender, 'male');
    assert.equal(spec.voiceId, 'male_4');
    assert.equal(spec.dualVoiceConversational, true);
    assert.equal(spec.penInHand, true);
    assert.equal(spec.audioOnly, true);
    assert.equal(spec.scriptMode, 'own_script');
    assert.equal(spec.referenceUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(spec.attachedAssetIds.length, 1);
    assert.equal(spec.aspectRatio, '1:1');
    assert.equal(spec.targetDurationSeconds, 600);
    assert.equal(spec.brandOverlay, true);
    assert.equal(spec.watermarkFree, false);
    assert.equal(spec.outroHandle, '@brilliantp');
    assert.equal(spec.components.length, 1);
    assert.equal(spec.versions.length, 1);
    assert.ok(spec.scenes.length > 0);

    const srt = buildSrtFromScenes(spec.scenes);
    assert.match(srt, /00:00:00,000 -->/);
    assert.throws(() => buildProjectSpec({ visualStyle: 'unknown-style' }), /Unsupported visual style/);
    assert.throws(
      () => buildProjectSpec({ referenceUrl: 'javascript:alert(1)' }),
      /Reference URL/,
    );
  });

  it('enforces audio_only mode, caps multiLanguages at 10, and filters mediaDisplayModes to attached assets', () => {
    const attachedId = '11111111-1111-4111-8111-111111111111';
    const detachedId = '22222222-2222-4222-8222-222222222222';
    const spec = buildProjectSpec({
      coreEngineMode: 'audio_only',
      audioOnly: false,
      backgroundMusic: 'lofi_study',
      multiLanguages: ['en', 'hi', 'pa', 'es', 'fr', 'de', 'ta', 'te', 'mr', 'bn', 'gu', 'ur'],
      attachedAssetIds: [attachedId],
      mediaDisplayModes: {
        [attachedId]: 'animated',
        [detachedId]: 'animated',
      },
    });

    assert.equal(spec.coreEngineMode, 'audio_only');
    assert.equal(spec.audioOnly, true);
    assert.equal(spec.backgroundMusic, 'lofi_study');
    assert.equal(spec.multiLanguages?.length, 10);
    assert.deepEqual(spec.mediaDisplayModes, { [attachedId]: 'animated' });
  });

  it('trims and caps playlistName at 60 characters in buildProjectSpec', () => {
    const clean = buildProjectSpec({
      playlistName: '  Cybersecurity Fundamentals  ',
    });
    assert.equal(clean.playlistName, 'Cybersecurity Fundamentals');

    const capped = buildProjectSpec({
      playlistName: 'A'.repeat(90),
    });
    assert.equal(capped.playlistName?.length, 60);

    const omitted = buildProjectSpec({
      playlistName: '   ',
    });
    assert.equal(omitted.playlistName, undefined);
  });

  it('validates safe public reference URLs and rejects unsafe schemes or local hosts', () => {
    assert.equal(isSafeReferenceUrl('https://www.youtube.com/watch?v=abc123'), true);
    assert.equal(isSafeReferenceUrl('http://vimeo.com/123456'), true);
    assert.equal(isSafeReferenceUrl('javascript:alert(1)'), false);
    assert.equal(isSafeReferenceUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isSafeReferenceUrl('http://127.0.0.1:3000/secret'), false);
    assert.equal(isSafeReferenceUrl('http://localhost/admin'), false);
    assert.equal(isSafeReferenceUrl('http://169.254.169.254/latest/meta-data'), false);
    assert.equal(isSafeReferenceUrl('https://user:pass@example.com/video'), false);
    assert.equal(isSafeReferenceUrl('not a url'), false);
  });

  it('applies deterministic natural-language storyboard edits', () => {
    const initial = [
      {
        id: 'scene-1',
        header: 'Opening',
        narration: 'Use a strong password today.',
        visualPrompt: 'Phone icon',
        durationSeconds: 10,
      },
    ];

    const renamed = applyNaturalLanguageEdit(initial, 'Set scene 1 title to LOCK DOWN');
    assert.equal(renamed.scenes[0]?.header, 'LOCK DOWN');

    const replaced = applyNaturalLanguageEdit(renamed.scenes, 'Replace password with passkey');
    assert.match(replaced.scenes[0]?.narration ?? '', /passkey/i);

    const shorter = applyNaturalLanguageEdit(replaced.scenes, 'Shorten pacing');
    assert.equal(shorter.scenes[0]?.durationSeconds, 8);

    const added = applyNaturalLanguageEdit(shorter.scenes, 'Add scene: Quick Recap');
    assert.equal(added.scenes.length, 2);
  });

  it('builds topic-specific scenes for short prompts and preserves multi-paragraph scripts verbatim', () => {
    const cyberScenes = buildDefaultScenes(
      ['OPENING APPS', 'SOCIAL ACCOUNTS', 'LOCK DOWN', 'PASSWORD MANAGER'],
      32,
      'cyber world',
    );
    assert.equal(cyberScenes.length, 4);
    assert.match(cyberScenes[0]?.header ?? '', /CYBER WORLD/i);
    assert.ok(cyberScenes.every((scene) => scene.header !== 'OPENING APPS'));
    assert.ok(cyberScenes.every((scene) => /cyber world/i.test(scene.narration)));

    const scriptScenes = buildDefaultScenes(
      ['OPENING APPS', 'SOCIAL ACCOUNTS', 'LOCK DOWN', 'PASSWORD MANAGER'],
      30,
      'INTRO: Welcome to Brilliant P studio.\n\nNEXT: Pick a whiteboard style and watch it animate.',
    );
    assert.equal(scriptScenes.length, 2);
    assert.equal(scriptScenes[0]?.header, 'INTRO');
    assert.equal(scriptScenes[0]?.narration, 'Welcome to Brilliant P studio.');
    assert.equal(scriptScenes[1]?.header, 'NEXT');
    assert.equal(scriptScenes[1]?.narration, 'Pick a whiteboard style and watch it animate.');
  });
});

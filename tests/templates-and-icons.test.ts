import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ALL_SCENE_ICON_IDS, matchSceneIcon } from '../src/lib/scene-icons.ts';
import {
  countWords,
  estimateReadSeconds,
  parseScriptOrSrtToScenes,
  SHOWCASE_SAMPLE_VIDEOS,
  STARTER_TEMPLATES,
} from '../src/lib/templates.ts';
import {
  buildBulkCertificatesHtml,
  buildCourseBookletHtml,
  buildCourseCertificateHtml,
  buildDefaultScenes,
  buildProjectSpec,
  buildStudentWorksheetHtml,
  buildStudyNotesHtml,
  buildStudyNotesMarkdown,
  buildTeacherAnswerKeyHtml,
  buildYoutubeChaptersText,
  detectAudienceAndSubject,
  DURATION_PRESETS,
  MAX_SCENES,
  parseCurriculumCsv,
  pickShortScenes,
  SAMPLE_CURRICULUM_CSV,
  sanitizeHexColor,
} from '../src/lib/visual-styles.ts';
import { pickStorySceneLayout } from '../src/lib/whiteboard-scenes.ts';
import {
  escapeAssText,
  hasComplexScript,
  normalizeSymbolsForFfmpeg,
  pickAssFontName,
  pickFontForText,
} from '../src/worker/sandbox.ts';

describe('Scene icon matching, templates, showcase samples & SRT/script parser', () => {
  it('provides 24 keyword-matched icons and selects relevant icons deterministically', () => {
    assert.ok(ALL_SCENE_ICON_IDS.length >= 24);
    assert.equal(matchSceneIcon('LOCK DOWN your 2FA settings'), 'lock');
    assert.equal(matchSceneIcon('PASSWORD MANAGER vault'), 'key');
    assert.equal(matchSceneIcon('Public Wi-Fi hotspot warning'), 'warning');
    assert.equal(matchSceneIcon('Code algorithm equation in Python'), 'code');
    assert.equal(matchSceneIcon('Cloud backup storage'), 'cloud');
    assert.equal(matchSceneIcon('Airport vacation location tag'), 'pin');
    assert.equal(matchSceneIcon('Completely neutral phrase xyz', 0), 'shield');
  });

  it('includes valid playable showcase samples and starter templates', () => {
    assert.ok(SHOWCASE_SAMPLE_VIDEOS.length >= 6);
    for (const sample of SHOWCASE_SAMPLE_VIDEOS) {
      assert.ok(sample.title.length > 3);
      assert.ok(sample.scenes.length >= 3);
    }
    assert.ok(STARTER_TEMPLATES.length >= 6);
    for (const tpl of STARTER_TEMPLATES) {
      assert.ok(tpl.label.length > 2);
      assert.ok(tpl.promptTemplate.length > 10);
    }
  });

  it('computes accurate word counts and estimated narration read time', () => {
    assert.equal(countWords(''), 0);
    assert.equal(countWords('One two   three four'), 4);
    assert.equal(estimateReadSeconds(''), 0);
    const sixtyWords = Array.from({ length: 60 }, () => 'word').join(' ');
    const est = estimateReadSeconds(sixtyWords, 120);
    assert.equal(est, 30);
  });

  it('parses SRT subtitles with timecodes into storyboard scenes', () => {
    const srt = [
      '1',
      '00:00:00,000 --> 00:00:07,000',
      'Turn on two-factor authentication right away.',
      '',
      '2',
      '00:00:07,000 --> 00:00:15,500',
      'Use a password manager for every single account.',
    ].join('\n');

    const scenes = parseScriptOrSrtToScenes(srt);
    assert.equal(scenes.length, 2);
    assert.equal(scenes[0]?.durationSeconds, 7);
    assert.match(scenes[0]?.narration ?? '', /two-factor/i);
    assert.equal(scenes[1]?.durationSeconds, 9);
    assert.match(scenes[1]?.narration ?? '', /password manager/i);
  });

  it('parses colon-headed script paragraphs into scenes and respects maxScenes', () => {
    const script = [
      'INTRO: Welcome to Brilliant P cybersecurity quick tips.',
      '',
      'STEP ONE: Review app location permissions weekly.',
      '',
      'RECAP: Stay safe online and share with your team.',
    ].join('\n');

    const scenes = parseScriptOrSrtToScenes(script, 2);
    assert.equal(scenes.length, 2);
    assert.equal(scenes[0]?.header, 'INTRO');
    assert.equal(scenes[1]?.header, 'STEP ONE');
  });

  it('picks diverse storytelling whiteboard layouts from scene meaning', () => {
    const mk = (header: string, narration = '') => ({
      id: 's',
      header,
      narration,
      visualPrompt: '',
      durationSeconds: 6,
    });
    assert.equal(pickStorySceneLayout(mk('ALWAYS COMMUNICATE', 'Say hello clearly'), 0, 4), 'dialogue');
    assert.equal(pickStorySceneLayout(mk('WHAT + HOW', 'Compare habits'), 1, 4), 'comparison');
    assert.equal(pickStorySceneLayout(mk('PROBLEMS', 'Avoid cyber attack'), 2, 4), 'wall_break');
    assert.equal(pickStorySceneLayout(mk('BE A CHALLENGER', 'Climb the mountain'), 2, 4), 'mountain');
    assert.equal(pickStorySceneLayout(mk('COMMITMENT', 'Keep your promise'), 1, 4), 'checklist');
    assert.equal(pickStorySceneLayout(mk('KEY TAKEAWAYS', 'Career success'), 3, 4), 'podium');
  });

  it('supports 15m/20m/30m presets, 60-scene chapters, academic layouts, and YouTube timestamps', () => {
    const labels = DURATION_PRESETS.map((d) => d.label);
    assert.ok(labels.includes('15m'));
    assert.ok(labels.includes('20m'));
    assert.ok(labels.includes('30m'));
    assert.equal(MAX_SCENES, 60);

    const blocks = Array.from({ length: 18 }, (_, i) =>
      i === 0
        ? '# Chapter 1: Intro\nFormula: E = mc^2 explains mass-energy.'
        : i === 5
          ? '# Chapter 2: Python\nCode: def hello(): print("hi")'
          : i === 10
            ? '# Chapter 3: Quiz\nQuiz: What is H2O? Option A: Water'
            : `Topic ${i + 1}: Key concept explanation for students.`,
    ).join('\n\n');
    const scenes = buildDefaultScenes(['INTRO'], 900, blocks);
    assert.equal(scenes.length, 18);
    assert.equal(scenes[0]?.chapter, 'Chapter 1: Intro');
    assert.equal(scenes[0]?.layout, 'formula');
    assert.equal(scenes[5]?.chapter, 'Chapter 2: Python');
    assert.equal(scenes[5]?.layout, 'code_block');
    assert.equal(scenes[10]?.chapter, 'Chapter 3: Quiz');
    assert.equal(scenes[10]?.layout, 'quiz_card');

    const yt = buildYoutubeChaptersText(scenes.slice(0, 3));
    assert.match(yt, /^00:00 Chapter 1: Intro —/m);
    assert.match(yt, /^00:50 /m);

    assert.equal(
      pickStorySceneLayout({ id: 't', header: 'HISTORY', narration: 'In 1854 the first mill opened', visualPrompt: '', durationSeconds: 10 }, 0, 1),
      'timeline',
    );
    assert.equal(
      pickStorySceneLayout({ id: 'c', header: 'MARKETS', narration: 'Supply and demand curve equilibrium', visualPrompt: '', durationSeconds: 10 }, 0, 1),
      'chart',
    );
    assert.equal(
      pickStorySceneLayout({ id: 'f', header: 'WATER', narration: 'The water cycle process', visualPrompt: '', durationSeconds: 10 }, 0, 1),
      'flowchart',
    );
  });

  it('auto-detects audience level and subject track from prompts', () => {
    const sst = detectAudienceAndSubject('Class 10 Manufacturing Industries NCERT one-shot history');
    assert.equal(sst.audienceLevel, 'school');
    assert.equal(sst.subjectTrack, 'sst_humanities');

    const tech = detectAudienceAndSubject('Python functions and SQL APIs for software developer interviews');
    assert.equal(tech.audienceLevel, 'pro');
    assert.equal(tech.subjectTrack, 'tech');

    const kids = detectAudienceAndSubject('Fun cartoon story about photosynthesis for kids');
    assert.equal(kids.audienceLevel, 'kids');
    assert.equal(kids.subjectTrack, 'science_math');
  });

  it('builds safe escaped HTML and Markdown study notes with MCQ quiz and answer key', () => {
    const scenes = [
      {
        id: 's1',
        chapter: 'Module 1',
        header: 'INTRO <script>alert(1)</script>',
        narration: 'Learn E = mc^2 & safe coding.',
        visualPrompt: 'Key formula',
        formulaOrCode: 'E = mc^2',
        durationSeconds: 30,
      },
      {
        id: 's2',
        chapter: 'Module 1',
        header: 'CHECK',
        narration: 'Which is safest?',
        visualPrompt: 'Quiz time',
        layout: 'quiz_card' as const,
        quizOptions: ['Password manager', '123456', 'Same password', 'Sticky note'],
        quizAnswer: 'A',
        durationSeconds: 20,
      },
    ];

    const html = buildStudyNotesHtml('Cyber <Basics>', scenes, {
      audienceLevel: 'school',
      subjectTrack: 'tech',
    });
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(html.includes('Cyber &lt;Basics&gt;'));
    assert.ok(html.includes('Practice Quiz &amp; MCQ Sheet'));
    assert.ok(html.includes('Answer Key'));
    assert.ok(html.includes('Password manager'));

    const md = buildStudyNotesMarkdown('Cyber Basics', scenes, {
      audienceLevel: 'school',
      subjectTrack: 'tech',
    });
    assert.ok(md.includes('## Practice Quiz & Self-Check'));
    assert.ok(md.includes('- **Q1:** A'));
  });

  it('selects Noto Indic/Arabic/mono fonts and preserves Unicode text for FFmpeg slides', () => {
    assert.match(pickFontForText('नमस्ते भारत', true), /NotoSansDevanagari/);
    assert.match(pickFontForText('ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ', true), /NotoSansGurmukhi/);
    assert.match(pickFontForText('السلام عليكم', true), /NotoSansArabic/);
    assert.match(pickFontForText('def greet(): return 1', false, true), /DejaVuSansMono/);
    assert.match(pickFontForText('Hello world', true), /DejaVuSans/);

    const preserved = normalizeSymbolsForFfmpeg('नमस्ते → ਪੰਜਾਬੀ H₂O ₹500');
    assert.ok(preserved.includes('नमस्ते'));
    assert.ok(preserved.includes('ਪੰਜਾਬੀ'));
    assert.ok(preserved.includes('->'));
    assert.ok(preserved.includes('H2O'));
    assert.ok(preserved.includes('Rs. 500'));
  });

  it('detects complex scripts, chooses registered libass font families, and escapes ASS override tags', () => {
    assert.equal(hasComplexScript('प्रक्रिया और शिक्षा'), true);
    assert.equal(hasComplexScript('ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ'), true);
    assert.equal(hasComplexScript('مرحبا'), true);
    assert.equal(hasComplexScript('Simple English 123'), false);

    assert.equal(pickAssFontName('प्रक्रिया और शिक्षा'), 'Noto Sans Devanagari');
    assert.equal(pickAssFontName('ਪੰਜਾਬੀ'), 'Noto Sans Gurmukhi');
    assert.equal(pickAssFontName('السلام عليكم'), 'Noto Sans Arabic');
    assert.equal(pickAssFontName('x = 1', true), 'DejaVu Sans Mono');
    assert.equal(pickAssFontName('Hello'), 'DejaVu Sans');

    assert.equal(escapeAssText('a\\b{c}d\ne'), 'a\\\\b\\{c\\}d\\Ne');
  });

  it('builds XSS-safe combined Course Booklet HTML and preserves scene.audioAssetId in project spec', () => {
    const audioId = '11111111-2222-3333-4444-555555555555';
    const spec = buildProjectSpec({
      visualStyle: 'sketch-whiteboard',
      prompt: 'Intro lesson',
      scenes: [
        {
          id: 's1',
          header: 'Episode One',
          narration: 'Hello learners',
          visualPrompt: 'Card',
          durationSeconds: 12,
          audioAssetId: audioId,
        },
      ],
    });
    assert.equal(spec.scenes?.[0]?.audioAssetId, audioId);

    const booklet = buildCourseBookletHtml('Python <Bootcamp>', [
      {
        title: 'Lesson 1 <script>evil()</script>',
        audienceLevel: 'school',
        subjectTrack: 'tech',
        scenes: [
          {
            id: 's1',
            header: 'Variables',
            narration: 'x = 10 & y = 20',
            visualPrompt: 'Code card',
            durationSeconds: 30,
          },
          {
            id: 's2',
            header: 'Quick Check',
            narration: 'What is type(10)?',
            visualPrompt: 'Pick one',
            layout: 'quiz_card',
            quizOptions: ['int', 'str', 'bool', 'list'],
            quizAnswer: 'A',
            durationSeconds: 15,
          },
        ],
      },
    ]);

    assert.ok(!booklet.includes('<script>evil()</script>'));
    assert.ok(booklet.includes('Python &lt;Bootcamp&gt;'));
    assert.ok(booklet.includes('Lesson 1 &lt;script&gt;evil()&lt;/script&gt;'));
    assert.ok(booklet.includes('Table of Contents'));
    assert.ok(booklet.includes('Episode 1 Quiz Check'));
    assert.ok(booklet.includes('Answer Key'));
  });

  it('picks high-impact scenes scaled to <= 60s for 9:16 Auto Shorts', () => {
    const longScenes = Array.from({ length: 10 }, (_, idx) => ({
      id: `sc-${idx + 1}`,
      header: `Scene ${idx + 1}`,
      narration: 'Long detailed explanation about the core topic so it scores nicely.',
      visualPrompt: 'Diagram',
      durationSeconds: 40,
      layout: idx === 4 ? ('quiz_card' as const) : idx === 6 ? ('code_block' as const) : ('story' as const),
      formulaOrCode: idx === 6 ? 'x = x + 1' : undefined,
      quizOptions: idx === 4 ? ['A', 'B', 'C', 'D'] : undefined,
      quizAnswer: idx === 4 ? 'B' : undefined,
    }));
    const short = pickShortScenes(longScenes, 60);
    assert.ok(short.length >= 3 && short.length <= 6);
    const total = short.reduce((sum, s) => sum + s.durationSeconds, 0);
    assert.ok(total <= 60, `Expected <= 60s, got ${total}s`);
    assert.ok(short.some((s) => s.header === 'Scene 1'), 'Expected opening hook');
    assert.ok(short.some((s) => s.header === 'Scene 5'), 'Expected quiz card');
    assert.ok(short.some((s) => s.header === 'Scene 7'), 'Expected code block');
  });

  it('parses bulk curriculum CSV with quoted commas into course episodes', () => {
    const sample = parseCurriculumCsv(SAMPLE_CURRICULUM_CSV);
    assert.equal(sample.length, 2);
    assert.equal(sample[0]!.courseName, 'Python Foundations');
    assert.equal(sample[0]!.episodeTitle, 'Variables & Data Types');
    assert.equal(sample[0]!.scenes.length, 3);
    assert.equal(sample[0]!.scenes[0]!.layout, 'flowchart');
    assert.ok(sample[0]!.scenes[0]!.narration.includes('strings, numbers, and lists'));
    assert.equal(sample[0]!.scenes[1]!.formulaOrCode, 'name = "Brilliant P"; score = 95');
    assert.deepEqual(sample[0]!.scenes[2]!.quizOptions, ['int', 'str', 'float', 'list']);
    assert.equal(sample[0]!.scenes[2]!.quizAnswer, 'A');
    assert.equal(sample[1]!.scenes.length, 2);

    const bomCsv = '\uFEFFcourse,episode,scene_header,narration,layout,quiz_options,quiz_answer\r\nMath,Fractions,Quiz,Half of 8?,quiz_card,2;4;6;8,b\r\n';
    const bomParsed = parseCurriculumCsv(bomCsv);
    assert.equal(bomParsed.length, 1);
    assert.equal(bomParsed[0]!.courseName, 'Math');
    assert.deepEqual(bomParsed[0]!.scenes[0]!.quizOptions, ['2', '4', '6', '8']);
    assert.equal(bomParsed[0]!.scenes[0]!.quizAnswer, 'B');
  });

  it('generates Student Worksheet without leaking answers, Teacher Key with answers, and XSS-safe Certificate', () => {
    const scenes = [
      {
        id: 'w1',
        header: 'Concept <A>',
        narration: 'Explain Newton & gravity clearly.',
        visualPrompt: 'Force arrows',
        durationSeconds: 12,
      },
      {
        id: 'w2',
        header: 'Check 1',
        narration: 'What is the SI unit of force?',
        visualPrompt: 'Choose the SI unit of force',
        layout: 'quiz_card' as const,
        quizOptions: ['Joule', 'Newton', 'Watt', 'Pascal'],
        quizAnswer: 'B',
        durationSeconds: 10,
      },
    ];

    const worksheet = buildStudentWorksheetHtml('Physics <101>', scenes, {
      audienceLevel: 'school',
      subjectTrack: 'science_math',
      brandName: 'Acme Academy',
      primaryColor: '#0f766e',
      accentColor: '#f59e0b',
    });
    assert.ok(worksheet.includes('Physics &lt;101&gt;'));
    assert.ok(worksheet.includes('Acme Academy'));
    assert.ok(worksheet.includes('#0f766e'));
    assert.ok(worksheet.includes('#f59e0b'));
    assert.ok(worksheet.includes('Multiple Choice Practice (No Answer Key)'));
    assert.ok(!worksheet.includes('MCQ Answer Key'));
    assert.ok(!worksheet.includes('B — Newton'));

    const teacherKey = buildTeacherAnswerKeyHtml('Physics <101>', scenes, {
      brandName: 'Acme Academy',
      primaryColor: '#0f766e',
    });
    assert.ok(teacherKey.includes('MCQ Answer Key'));
    assert.ok(teacherKey.includes('B — Newton'));
    assert.ok(teacherKey.includes('Concept &lt;A&gt;'));
    assert.ok(teacherKey.includes('#0f766e'));

    const cert = buildCourseCertificateHtml({
      learnerName: '<script>alert(1)</script>Asha',
      courseName: 'Physics <101>',
      instructorName: 'Prof. <b>Singh</b>',
      completionDate: '2026-12-29',
      episodeCount: 5,
      totalRuntimeLabel: '01:25:00',
      brandName: 'Acme Academy',
      primaryColor: 'not-a-color',
      accentColor: '#10b981',
    });
    assert.ok(!cert.includes('<script>alert(1)</script>'));
    assert.ok(cert.includes('&lt;script&gt;alert(1)&lt;/script&gt;Asha'));
    assert.ok(cert.includes('Prof. &lt;b&gt;Singh&lt;/b&gt;'));
    assert.ok(cert.includes('#7c3aed'));
    assert.ok(cert.includes('#10b981'));
    assert.equal(sanitizeHexColor('javascript:bad', '#7c3aed'), '#7c3aed');
    assert.equal(sanitizeHexColor('#AbC123', '#7c3aed'), '#abc123');

    const bulk = buildBulkCertificatesHtml({
      learnerNames: ['Aarav', '<img src=x onerror=alert(1)>Simran', 'Rohan'],
      courseName: 'Physics 101',
      episodeCount: 5,
      totalRuntimeLabel: '01:25:00',
      brandName: 'Acme Academy',
      primaryColor: '#0f766e',
      accentColor: '#f59e0b',
    });
    assert.ok(bulk.includes('Class Certificates (3)'));
    assert.ok(bulk.includes('page-break-after: always'));
    assert.ok(!bulk.includes('<img src=x onerror=alert(1)>'));
    assert.ok(bulk.includes('&lt;img src=x onerror=alert(1)&gt;Simran'));
  });
});

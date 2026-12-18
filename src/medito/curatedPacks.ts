import type {
  AmbientSoundId,
  CalmRating,
  MeditationDurationMinutes,
  MeditationPack,
  MeditationSessionTemplate,
} from './types';

export const DURATION_PRESETS: readonly MeditationDurationMinutes[] = [3, 5, 10, 15, 20];

export const AMBIENT_SOUNDS: readonly {
  readonly id: AmbientSoundId;
  readonly label: string;
  readonly description: string;
}[] = [
  { id: 'silence', label: 'Pure Silence', description: 'Just singing-bowl chimes' },
  { id: 'warm-rain', label: 'Warm Rain', description: 'Soft steady rainfall hiss' },
  { id: 'soft-ocean', label: 'Soft Ocean', description: 'Slow rolling surf tide' },
  { id: 'forest-wind', label: 'Forest Wind', description: 'Gentle breeze through pines' },
  { id: 'pink-hum', label: 'Pink Hum', description: 'Warm room-tone stillness' },
];

export const CALM_RATING_LABELS: Record<CalmRating, { label: string; hint: string }> = {
  1: { label: 'Restless', hint: 'Mind stayed busy, and showing up still counted.' },
  2: { label: 'Unwinding', hint: 'A little tension softened around the edges.' },
  3: { label: 'Grounded', hint: 'Steady breath and clearer presence.' },
  4: { label: 'Peaceful', hint: 'Body relaxed and thoughts felt lighter.' },
  5: { label: 'Deeply Calm', hint: 'Quiet stillness carried beyond the bell.' },
};

export interface MindfulnessQuote {
  readonly text: string;
  readonly author: string;
}

export const MINDFULNESS_QUOTES: readonly MindfulnessQuote[] = [
  {
    text: 'The present moment is filled with joy and happiness. If you are attentive, you will see it.',
    author: 'Thich Nhat Hanh',
  },
  {
    text: 'You cannot stop the waves, but you can learn to surf.',
    author: 'Jon Kabat-Zinn',
  },
  {
    text: 'Feelings come and go like clouds in a windy sky. Conscious breathing is my anchor.',
    author: 'Thich Nhat Hanh',
  },
  {
    text: 'Within you, there is a stillness and a sanctuary to which you can retreat at any time.',
    author: 'Hermann Hesse',
  },
  {
    text: 'Quiet the mind, and the soul will speak.',
    author: 'Ma Jaya Sati Bhagavati',
  },
];

function buildSpokenText(
  openingCue: string,
  stages: readonly { heading: string; cue: string }[],
  closingCue: string,
): string {
  return [openingCue, ...stages.map((s) => `${s.heading}. ${s.cue}`), closingCue].join('\n\n');
}

function makeSession(
  input: Omit<MeditationSessionTemplate, 'fullSpokenText'>,
): MeditationSessionTemplate {
  return {
    ...input,
    fullSpokenText: buildSpokenText(input.openingCue, input.stages, input.closingCue),
  };
}

export const CURATED_PACKS: readonly MeditationPack[] = [
  {
    id: 'beginner-mindfulness',
    title: 'Beginner Mindfulness',
    tagline: 'Gentle foundations for daily stillness',
    description:
      'Build a steady, welcoming habit with posture, breath awareness, body scan, and kind observation of wandering thoughts.',
    accentToken: 'accent',
    sessions: [
      makeSession({
        id: 'beg-getting-started',
        packId: 'beginner-mindfulness',
        title: 'Getting Started',
        subtitle: 'Posture, natural breath, and arriving here',
        defaultMinutes: 5,
        recommendedAmbient: 'silence',
        kind: 'guided',
        intention: 'Meet this moment gently without needing to fix anything.',
        openingCue:
          'Find a comfortable upright seat, let your shoulders drop away from your ears, and allow your gaze to soften or your eyes to close.',
        stages: [
          {
            heading: 'Arrive in the Body',
            minutes: 1,
            cue: 'Notice the weight of your body supported by the chair or cushion beneath you. Let your hands rest lightly.',
          },
          {
            heading: 'Follow the Natural Breath',
            minutes: 3,
            cue: 'Feel the quiet rise and fall of your chest or belly. When a thought appears, smile inwardly and guide attention back to the next inhale.',
          },
          {
            heading: 'Widen Awareness',
            minutes: 1,
            cue: 'Sense the sounds in the room around you and the ease of simply sitting without rushing.',
          },
        ],
        closingCue:
          'Take one full, unhurried breath in and out. Gently wiggle your fingers and open your eyes when you hear the closing bowl.',
      }),
      makeSession({
        id: 'beg-breath-anchor',
        packId: 'beginner-mindfulness',
        title: 'Breath Awareness',
        subtitle: 'Anchor your attention on each quiet inhale',
        defaultMinutes: 10,
        recommendedAmbient: 'pink-hum',
        kind: 'guided',
        intention: 'Rest attention lightly on the rhythm of breathing.',
        openingCue:
          'Settle into stillness and take three slow, audible sighs to release what came before this sit.',
        stages: [
          {
            heading: 'Notice the Entry of Air',
            minutes: 3,
            cue: 'Feel the cool touch of air at your nostrils on the inhale, and its quiet warmth on the exhale.',
          },
          {
            heading: 'Count Gently to Ten',
            minutes: 4,
            cue: 'Silently count one on the first exhale, two on the next, up to ten—returning calmly to one whenever the mind drifts.',
          },
          {
            heading: 'Rest Without Counting',
            minutes: 3,
            cue: 'Let go of numbers and let the breath breathe itself while you remain effortlessly awake.',
          },
        ],
        closingCue:
          'Appreciate the minutes you just offered yourself. Return slowly to your surroundings.',
      }),
      makeSession({
        id: 'beg-body-scan',
        packId: 'beginner-mindfulness',
        title: 'Gentle Body Scan',
        subtitle: 'Soften tension from crown to toes',
        defaultMinutes: 15,
        recommendedAmbient: 'warm-rain',
        kind: 'guided',
        intention: 'Listen to physical sensations with warmth and patience.',
        openingCue:
          'Sit comfortably or lie flat on your back, letting your limbs settle heavily.',
        stages: [
          {
            heading: 'Head, Jaw, and Shoulders',
            minutes: 5,
            cue: 'Unclench your jaw, soften the space behind your eyes, and let your shoulders melt down with every exhale.',
          },
          {
            heading: 'Chest, Back, and Hands',
            minutes: 5,
            cue: 'Notice the gentle expansion of your ribs and any warmth or tingling resting in your palms.',
          },
          {
            heading: 'Legs and Feet',
            minutes: 5,
            cue: 'Trace awareness down through your hips, knees, ankles, and soles until the entire body feels whole and supported.',
          },
        ],
        closingCue:
          'Feel your whole body breathing together as one calm field before opening your eyes.',
      }),
    ],
  },
  {
    id: 'stress-anxiety',
    title: 'Stress & Anxiety Relief',
    tagline: 'De-escalate overwhelm and settle the nervous system',
    description:
      'Grounding cues designed for tight afternoons, racing thoughts, and moments when you need steady breathing space.',
    accentToken: 'sage',
    sessions: [
      makeSession({
        id: 'stress-grounding',
        packId: 'stress-anxiety',
        title: '3-Minute Grounding Pause',
        subtitle: 'Quick reset when pressure builds',
        defaultMinutes: 3,
        recommendedAmbient: 'soft-ocean',
        kind: 'guided',
        intention: 'Step out of urgency and reconnect with solid ground.',
        openingCue:
          'Place both feet flat on the floor and feel the steady contact beneath your heels.',
        stages: [
          {
            heading: 'Lengthen the Exhale',
            minutes: 1,
            cue: 'Breathe in gently through the nose for four counts, and exhale slowly for six counts to signal safety.',
          },
          {
            heading: 'Name What Is Here',
            minutes: 1,
            cue: 'Notice tension in your chest or shoulders without fighting it—silently label it "tightness" or "worry" and give it space.',
          },
          {
            heading: 'Return to One Clear Step',
            minutes: 1,
            cue: 'Let your shoulders drop and remind yourself you only need to meet this single minute.',
          },
        ],
        closingCue:
          'Carry this unhurried pace into the next thing you touch.',
      }),
      makeSession({
        id: 'stress-unwinding',
        packId: 'stress-anxiety',
        title: 'Unwinding Racing Thoughts',
        subtitle: 'Watch thoughts pass like weather in an open sky',
        defaultMinutes: 10,
        recommendedAmbient: 'forest-wind',
        kind: 'guided',
        intention: 'Notice thoughts as passing events rather than commands.',
        openingCue:
          'Close your eyes and imagine sitting beside a quiet meadow watching clouds drift across a wide sky.',
        stages: [
          {
            heading: 'Anchor in the Belly',
            minutes: 3,
            cue: 'Rest one hand over your abdomen and let each breath move softly under your palm.',
          },
          {
            heading: 'Label Without Judging',
            minutes: 4,
            cue: 'Whenever planning or replaying pulls you away, whisper "thinking" softly and return to the warmth of your hand.',
          },
          {
            heading: 'Rest as the Open Sky',
            minutes: 3,
            cue: 'Feel the quiet spaciousness that remains even while thoughts come and go.',
          },
        ],
        closingCue:
          'Take a deeper breath, knowing calm awareness is always a single exhale away.',
      }),
      makeSession({
        id: 'stress-compassion',
        packId: 'stress-anxiety',
        title: 'Steady Through Uncertainty',
        subtitle: 'Soften self-criticism on demanding days',
        defaultMinutes: 15,
        recommendedAmbient: 'warm-rain',
        kind: 'guided',
        intention: 'Offer yourself the steadiness you would offer a close friend.',
        openingCue:
          'Sit with a supportive spine and notice any tightness you have been carrying today.',
        stages: [
          {
            heading: 'Acknowledge the Load',
            minutes: 5,
            cue: 'Silently recognize that this moment feels heavy—and that feeling stressed is an ordinary human signal, not a failure.',
          },
          {
            heading: 'Soften Into the Exhale',
            minutes: 5,
            cue: 'On each out-breath, imagine releasing ten percent of unnecessary bracing from your neck, brow, and hands.',
          },
          {
            heading: 'Steady Kindness',
            minutes: 5,
            cue: 'Offer a quiet wish: "May I meet today with patience. May I find ease where I can."',
          },
        ],
        closingCue:
          'Pause for one last clear breath before re-entering your day.',
      }),
    ],
  },
  {
    id: 'focus-reset',
    title: 'Focus Reset',
    tagline: 'Clear mental clutter before deep work',
    description:
      'Crisp, restorative sits to transition cleanly between tasks, quiet tab-switching impulses, and restore single-point attention.',
    accentToken: 'accent',
    sessions: [
      makeSession({
        id: 'focus-deep-work',
        packId: 'focus-reset',
        title: 'Deep Work Arrival',
        subtitle: 'Clear residual noise before starting a task',
        defaultMinutes: 5,
        recommendedAmbient: 'pink-hum',
        kind: 'guided',
        intention: 'Choose one meaningful task and arrive fully for it.',
        openingCue:
          'Step back from the screen by a few inches, sit tall, and let your eyes rest downward.',
        stages: [
          {
            heading: 'Close Open Loops',
            minutes: 2,
            cue: 'Let unfinished errands sit outside this room for the next five minutes. Nothing requires a reply right now.',
          },
          {
            heading: 'Single-Point Breath',
            minutes: 2,
            cue: 'Hold crisp attention on the tip of the nose for ten clean, unbroken breaths.',
          },
          {
            heading: 'Set One Clear Intention',
            minutes: 1,
            cue: 'Picture the single next action you will take when the bell rings, calmly and without rush.',
          },
        ],
        closingCue:
          'Open your eyes with fresh clarity and begin your chosen task.',
      }),
      makeSession({
        id: 'focus-midday',
        packId: 'focus-reset',
        title: 'Midday Clarity Reset',
        subtitle: 'Refresh tired attention in ten minutes',
        defaultMinutes: 10,
        recommendedAmbient: 'forest-wind',
        kind: 'guided',
        intention: 'Restore calm alertness without caffeine or strain.',
        openingCue:
          'Lengthen your spine gently, roll your shoulders back once, and let your jaw hang loose.',
        stages: [
          {
            heading: 'Brighten the Posture',
            minutes: 3,
            cue: 'Sense an easy balance between upright alertness and relaxed muscles.',
          },
          {
            heading: 'Listen to the Soundscape',
            minutes: 4,
            cue: 'Receive every distant and nearby sound neutrally, noticing how awareness stays effortless and wide.',
          },
          {
            heading: 'Gather Attention Home',
            minutes: 3,
            cue: 'Narrow focus smoothly back to the sensation of breathing, sharp and unhurried.',
          },
        ],
        closingCue:
          'Carry this crisp, unhurried attention into the rest of your afternoon.',
      }),
    ],
  },
  {
    id: 'walking',
    title: 'Walking',
    tagline: 'Mindfulness in motion, step by step',
    description:
      'Turn an indoor stroll, park walk, or daily commute into open-eyed meditation grounded in movement and sensory clarity.',
    accentToken: 'sage',
    sessions: [
      makeSession({
        id: 'walk-footsteps',
        packId: 'walking',
        title: 'Mindful Footsteps',
        subtitle: 'Feel lifting, moving, and placing each step',
        defaultMinutes: 10,
        recommendedAmbient: 'forest-wind',
        kind: 'guided',
        intention: 'Arrive fully in the rhythm of walking without hurrying toward a destination.',
        openingCue:
          'Stand tall for two breaths, feeling your weight evenly distributed across both feet before taking your first natural step.',
        stages: [
          {
            heading: 'Sense the Contact',
            minutes: 3,
            cue: 'Notice the heel touching down, weight rolling through the arch, and toes lifting smoothly off the ground.',
          },
          {
            heading: 'Sync Breath and Stride',
            minutes: 4,
            cue: 'Let your inhale span three easy steps and your exhale span three or four steps, keeping your arms swinging naturally.',
          },
          {
            heading: 'Open the Horizon',
            minutes: 3,
            cue: 'Soften your visual gaze to take in colors, light, and air movement across your skin as you move.',
          },
        ],
        closingCue:
          'Come to a gentle pause, feel your heartbeat steady, and thank your body for carrying you.',
      }),
      makeSession({
        id: 'walk-open-sky',
        packId: 'walking',
        title: 'Open Sky Decompression Walk',
        subtitle: 'Leave the workday behind on foot',
        defaultMinutes: 15,
        recommendedAmbient: 'silence',
        kind: 'guided',
        intention: 'Transition cleanly from work mode into personal rest.',
        openingCue:
          'Walk at a slightly slower pace than usual—just ten percent gentler—and notice the space around you.',
        stages: [
          {
            heading: 'Notice Five Visual Details',
            minutes: 5,
            cue: 'Spot textures of leaves, shadows on pavement, or light on rooftops without reaching for your phone.',
          },
          {
            heading: 'Release Mental Momentum',
            minutes: 5,
            cue: 'With each footfall, imagine setting down one lingering conversation or task from earlier today.',
          },
          {
            heading: 'Walk in Quiet Ease',
            minutes: 5,
            cue: 'Simply enjoy the steady motion of breathing and stepping in the open air.',
          },
        ],
        closingCue:
          'Pause at your doorway for one deep inhale before stepping inside.',
      }),
    ],
  },
  {
    id: 'gratitude',
    title: 'Gratitude',
    tagline: 'Cultivate warmth, appreciation, and quiet joy',
    description:
      'Shift attention toward ordinary goodness, supportive people, and loving-kindness without forcing artificial positivity.',
    accentToken: 'sand',
    sessions: [
      makeSession({
        id: 'grat-evening-thanks',
        packId: 'gratitude',
        title: 'Quiet Evening Gratitude',
        subtitle: 'Recall three small moments that nourished today',
        defaultMinutes: 5,
        recommendedAmbient: 'warm-rain',
        kind: 'guided',
        intention: 'Savor ordinary moments of ease and kindness from today.',
        openingCue:
          'Settle comfortably and let your breath grow unhurried and soft around the chest.',
        stages: [
          {
            heading: 'One Simple Comfort',
            minutes: 2,
            cue: 'Bring to mind one small sensory comfort from today—a warm cup, sunlight through a window, or a quiet pause.',
          },
          {
            heading: 'Someone Who Helped',
            minutes: 2,
            cue: 'Recall a person whose work, kindness, or presence made your day slightly smoother, and silently offer thanks.',
          },
          {
            heading: 'Appreciate Your Own Effort',
            minutes: 1,
            cue: 'Acknowledge one honest step you took today with quiet self-respect.',
          },
        ],
        closingCue:
          'Let a gentle trace of warmth stay with you as the closing chime fades.',
      }),
      makeSession({
        id: 'grat-loving-kindness',
        packId: 'gratitude',
        title: 'Loving-Kindness (Metta)',
        subtitle: 'Extend goodwill to yourself and others',
        defaultMinutes: 10,
        recommendedAmbient: 'soft-ocean',
        kind: 'guided',
        intention: 'Practice steady friendliness toward yourself and those around you.',
        openingCue:
          'Rest your attention gently near the center of your chest and feel the quiet cadence of breathing.',
        stages: [
          {
            heading: 'Kindness for Yourself',
            minutes: 3,
            cue: 'Silently repeat at an easy rhythm: "May I be safe. May I be well. May I live with ease."',
          },
          {
            heading: 'Kindness for Someone Dear',
            minutes: 4,
            cue: 'Picture someone who brings a natural smile and offer the same warm wish toward them.',
          },
          {
            heading: 'Kindness Radiating Outward',
            minutes: 3,
            cue: 'Widen that goodwill to neighbors, strangers, and all beings sharing this day.',
          },
        ],
        closingCue:
          'Rest in this open warmth for one last full breath.',
      }),
    ],
  },
  {
    id: 'sleep-wind-down',
    title: 'Sleep Wind-Down',
    tagline: 'Slow the evening and drift effortlessly into rest',
    description:
      'Dim-toned visualizations and progressive muscular release tailored for bedtime quiet and deep, uninterrupted rest.',
    accentToken: 'sleep',
    sessions: [
      makeSession({
        id: 'sleep-rainy-night',
        packId: 'sleep-wind-down',
        title: 'Rainy Night Sanctuary',
        subtitle: 'Cozy shelter visualization for peaceful sleep',
        defaultMinutes: 15,
        recommendedAmbient: 'warm-rain',
        kind: 'guided',
        intention: 'Set down the day and welcome deep, restorative rest.',
        openingCue:
          'Lie comfortably beneath your blankets, let your head sink fully into the pillow, and allow your eyelids to grow heavy.',
        stages: [
          {
            heading: 'Unplug the Day',
            minutes: 4,
            cue: 'Everything that needed your attention today can wait until morning. Let each slow exhale lengthen naturally.',
          },
          {
            heading: 'The Quiet Cabin Window',
            minutes: 6,
            cue: 'Picture warm lamplight dimming inside a snug timber room while soft rain taps steadily against the glass outside.',
          },
          {
            heading: 'Drift Into Stillness',
            minutes: 5,
            cue: 'Count backwards slowly from ten on each exhale, letting the numbers blur gently whenever sleep invites you.',
          },
        ],
        closingCue:
          'There is nowhere left to go. Rest deeply through the quiet night.',
      }),
      makeSession({
        id: 'sleep-progressive-release',
        packId: 'sleep-wind-down',
        title: 'Progressive Body Release',
        subtitle: 'Melt evening tension from toes to brow',
        defaultMinutes: 20,
        recommendedAmbient: 'soft-ocean',
        kind: 'guided',
        intention: 'Invite every muscle group to surrender into the mattress.',
        openingCue:
          'Stretch your fingers wide for a single second, then release completely and feel gravity hold you.',
        stages: [
          {
            heading: 'Heavy Feet and Legs',
            minutes: 6,
            cue: 'Imagine warm dusk settling over your feet, calves, and thighs, leaving them pleasantly heavy and still.',
          },
          {
            heading: 'Soft Back, Arms, and Hands',
            minutes: 7,
            cue: 'Let your lower back widen into the bed and feel your shoulders drop back effortlessly.',
          },
          {
            heading: 'Quiet Brow and Slow Tide',
            minutes: 7,
            cue: 'Smooth the space between your eyebrows and let your breathing match the slow, steady rhythm of distant night waves.',
          },
        ],
        closingCue:
          'Allow yourself to drift off gently—no need to sit up when the soft closing chime sounds.',
      }),
    ],
  },
];

export function getPackById(packId: string): MeditationPack | undefined {
  return CURATED_PACKS.find((pack) => pack.id === packId);
}

export function getDailyQuote(date: Date = new Date()): MindfulnessQuote {
  const daySeed =
    date.getFullYear() * 366 + date.getMonth() * 31 + date.getDate();
  const idx = Math.abs(daySeed) % MINDFULNESS_QUOTES.length;
  return MINDFULNESS_QUOTES[idx]!;
}

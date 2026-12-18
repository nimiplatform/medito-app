# Medito

Medito is a calm, ad-free, local-first meditation studio, breathing pacer, and mindfulness journal inspired by the [Medito Foundation](https://meditofoundation.org).

## What you can do today

- **Guided Meditation Studio**: Explore six curated mindfulness packs — Beginner Mindfulness, Stress & Anxiety Relief, Focus Reset, Walking, Gratitude, and Sleep Wind-Down — or launch a quiet sit immediately with the interactive Meditation Session Timer (3, 5, 10, 15, or 20 minutes).
- **Synthesized Soundscapes & Chimes**: Blend clean Web Audio singing-bowl chimes with gentle procedural ambient textures (Warm Rain, Soft Ocean, Forest Wind, or Pink Hum) with no external audio dependencies.
- **Interactive Breathing Pacer**: Follow a smooth animated breath circle for Box Breathing (4-4-4-4), 4-7-8 Calm, Coherent Breathing (5.5-5.5), or Energizing Breath, with optional phase-transition chimes.
- **Mindfulness Journal & Streaks**: Complete a calm check-in after any session to track your daily streak, total mindful minutes, and reflections, and export or import a local JSON backup at any time.
- **On-Demand AI Meditation Guide & Voice**: Open the AI Guide drawer whenever you want a custom guided meditation script or sleep wind-down visualization tailored to your current mood, stress trigger, and length, then save it as a reusable session, start a timed sit right away, or listen with optional Nimi voice read-aloud.

## First steps

1. Open **Studio**, choose a curated pack or quick timer length, and select **Start Session** to begin a timed sit with singing-bowl chimes.
2. Switch to **Breathe** for a quick 4-cycle Box Breathing or 4-7-8 reset.
3. Visit **Journal** to review your streak, log reflections, or download a JSON backup.

## Setup and optional Nimi AI

- No sign-in or account is required for curated packs, the session timer, ambient soundscapes, the breathing pacer, or your mindfulness journal.
- To generate personalized scripts or listen via Nimi TTS, open the **AI Guide** drawer and connect a Nimi Runtime with a `guide` text model (and an optional `voice` speech synthesis model).

## Data handling

- All meditation sessions, streak history, calm check-in reflections, and saved custom scripts are stored locally in your browser (`localStorage`) on your device.
- Nothing is sent to third-party analytics or ad networks. Only text you explicitly submit inside the AI Guide drawer is sent to your configured Nimi Runtime to generate a script or synthesize WAV narration.
- Local JSON backup files include your session history and saved scripts (AI-generated scripts are labeled with `source: "nimi-ai-guide"`).

## Limitations

- Medito is designed for everyday mindfulness, relaxation, and sleep wind-down. It does not provide medical, psychiatric, or clinical therapy advice.
- Procedural Web Audio chimes and ambient sounds require user interaction to unlock browser audio playback on some platforms.
- Optional AI voice read-aloud uses Nimi Runtime speech synthesis (`audio/wav`) and requires a configured `voice` slot.

## Help and feedback

Report issues or share suggestions at [Medito Nimi App Issues](https://github.com/nimiplatform/medito-app/issues). Upstream mission and community resources live at [meditofoundation.org](https://meditofoundation.org).

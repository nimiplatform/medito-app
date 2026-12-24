> **Independent Nimi adaptation** of [meditohq/medito-app](https://github.com/meditohq/medito-app)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# Medito (Nimi App)

A calm, ad-free, local-first guided meditation studio, interactive breathing pacer, sleep wind-down timer, and mindfulness journal adapted for [Nimi](https://github.com/nimiplatform) from [meditohq/medito-app](https://github.com/meditohq/medito-app).

## Upstream Attribution

- **Upstream repository**: `https://github.com/meditohq/medito-app`
- **Baseline commit**: `f63a88f` (`Fix local dates in Android Health Connect exports (#936)`)
- **Upstream license**: GNU Affero General Public License v3.0 (preserved in `LICENSE`)
- **Adaptation notes**: The upstream Flutter/Dart mobile shell and Firebase/Stripe/Play/App Store scaffolding were pruned in favor of a standalone local-first React + TypeScript + Vite 6 + Tailwind v4 Nimi App targeting `managed-web` and `web` carriers (`access_mode: guest-preview`, `surface_tone: auto`), with synthesized Web Audio singing-bowl chimes and ambient soundscapes (zero external audio dependencies) and on-demand Nimi Runtime AI (`guide` for `text.generate` and optional `voice` for `audio.synthesize` in WAV format).

## Scripts

```bash
pnpm install
pnpm run dev:web       # Vite dev server on http://127.0.0.1:4454
pnpm run test:app      # Vitest unit & component tests
pnpm run build         # managed-web desktop payload -> dist/renderer
pnpm run build:web     # hosted web payload -> dist-web
pnpm run sync          # nimi-app sync
pnpm run check         # nimi-app check
pnpm run pack          # nimi-app pack
```

## License

This project retains the upstream **GNU Affero General Public License v3.0** (`LICENSE`).

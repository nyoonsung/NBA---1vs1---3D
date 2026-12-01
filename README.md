# NBA 1v1 3D

A browser-based 3D one-on-one basketball game prototype.

## Current prototype
- Three.js 3D half-court, hoop, ball, and skinned GLB player avatars
- 1v1 against a CPU defender
- Check-ball start and possession changes
- 1-point shots inside the arc and 2-point shots outside
- Shooting, layups/dunks, blocks, steals, rebounds, and dribble moves
- All 55 supplied players share a real 65-joint skinned humanoid base while keeping individual appearance presets (skin tone, hair, facial hair, height, build, and jersey number)
- Player models are cloned with independent skeletons, so each player's animation does not affect the opponent
- Basketball jersey, shorts, nameplate, number, headwear details, and shoes are layered onto the rigged base
- Blended Three.js AnimationMixer clips for idle, running, dribbling, crossover, between-the-legs, behind-the-back, spin, in-and-out, reverse dribble, drive, jump shot, layup, dunk, block, and stumble, applied to the actual character skeleton
- Ball position follows the active hand during possession; shot scoring uses a narrow rim-opening check with rim and backboard collision response
- Acceleration and braking on player movement, plus a ball-aware camera that gently reframes airborne shots and close finishes
- Subtle desktop bloom with mobile post-processing disabled to reduce rendering cost
- Player geometry, materials, and canvas textures are disposed on match restart to limit GPU memory buildup
- Refined jerseys, trim, shorts, wrist details, layered basketball shoes, and front/back jersey markings
- Procedural hardwood parquet texture, center-court branding, detailed basketball surface, arena banner, tiered seating, and instanced crowd silhouettes
- Soft player contact shadows and higher-resolution directional shadows on desktop
- Individual jersey numbers and player nameplates on the front/back of uniforms
- Player selection based on the roster supplied for this project
- Keyboard controls, with a responsive HUD

Player names and basketball-style attributes are used as game data. The game uses a stylized, licensed base character with custom basketball clothing and player-specific visual variations. It does not use face scans, official NBA logos, team branding, or player photographs, and is not intended as a photorealistic likeness. This is an unofficial fan-made project, not affiliated with the NBA or its teams.

## Character asset credit
The rigged base model is adapted from **Quaternius — Universal Base Characters (Superhero Male)**. The source model is distributed under **CC0 1.0 Universal**. The original license is preserved in `public/assets/QUATERNIUS-LICENSE.txt`; the bundled model is `public/assets/player-base.glb`. See the [official asset page](https://quaternius.com/packs/universalbasecharacters.html).

## Run locally
This is a Vite project.

```bash
npm install
npm run dev
```

Build for static hosting:

```bash
npm run build
```

The production output is in `dist/`.

## Cloudflare Workers deployment
This repository is configured to serve the Vite production build as **Workers Static Assets**. The Worker name is `nba---1vs1---3d`, matching the intended `workers.dev` address.

The GitHub Actions workflow `.github/workflows/deploy.yml` builds the game and deploys `dist/` whenever a commit is pushed to `main`. To enable deployment, add these repository secrets under **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID
- `CLOUDFLARE_API_TOKEN`: an account API token with the **Edit Cloudflare Workers** permission, scoped to the account that owns the Worker

Do not put the API token in source files, commit history, or chat messages. After both secrets are added, pushing to `main` (or manually running the workflow) triggers a Worker deployment. The build output directory is `dist/`.

Cloudflare's official guides: [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) · [GitHub Actions deployment](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).

## Controls
- Arrow keys: move (WASD is also supported)
- Hold Shift + Left/Right: crossover
- Hold Shift + Up: between-the-legs dribble
- Hold Shift + Down: behind-the-back dribble
- Hold Shift and tap Left → Right (or Right → Left): spin move
- Hold Shift and tap Up → Down: in-and-out
- Hold Shift and tap Down → Up: reverse dribble
- Space: shoot (hold to charge, release to shoot)
- E: check ball / drive when attacking
- F: steal
- G: block / jump for rebound
- Q: activate the selected player's signature skill
- R: toggle defensive assist
- Esc: pause / resume

Open the ⚙ controls menu in-game to remap shooting, driving/check, stealing, blocking, signature skill, and defensive assist keys. Custom bindings are saved in the browser.

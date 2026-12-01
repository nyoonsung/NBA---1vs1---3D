# NBA 1v1 3D

A browser-based 3D one-on-one basketball game prototype.

## Current prototype
- Three.js 3D half-court, hoop, ball, and procedural player avatars
- 1v1 against a CPU defender
- Check-ball start and possession changes
- 1-point shots inside the arc and 2-point shots outside
- Shooting, layups/dunks, blocks, steals, rebounds, and dribble moves
- Player selection based on the roster supplied for this project
- Keyboard controls, with a responsive HUD

Player names and basketball-style attributes are used as game data. The prototype uses generic procedural avatars and does not include official NBA logos, team branding, player photographs, or realistic player likenesses. This is an unofficial fan-made project, not affiliated with the NBA or its teams.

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

## Cloudflare Pages
Connect this repository to Cloudflare Pages and use:
- Build command: `npm run build`
- Build output directory: `dist`
- Node.js version: `22`

A `wrangler.toml` is included for Pages configuration. A GitHub Actions workflow also runs a production build check on pushes and pull requests.

## Controls
- WASD: move
- Shift: sprint
- Space: shoot (hold to charge, release to shoot)
- E: check ball / drive when attacking
- J: crossover
- K: between-the-legs dribble
- L: behind-the-back dribble
- U: spin move
- I: in-and-out
- O: reverse dribble
- F: steal
- G: block / jump for rebound
- Q: activate the selected player's signature skill
- R: toggle defensive assist
- E: check ball after a score or possession change
- Esc: pause / resume

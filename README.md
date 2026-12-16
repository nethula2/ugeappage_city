# UGE APPAGE CITY · 40-space multiplayer build

Extract the ZIP into a fresh folder. Use Node 22 LTS with npm. In PowerShell from that folder:

    npm.cmd ci
    npx.cmd prisma generate
    npm.cmd run dev:demo

Open http://localhost:3010 in a normal and a private window. Create a new room, join with the second name, ready both players and start. Port 4010 serves the demo socket. This mode stores rooms in memory and drops them on restart. Ctrl+C stops the services. This localhost setup is for testing on one machine.

## What to try
Roll dice from the active player's window. Both players see the same result, hop count and final space. Each token takes its own slot. A gold ring marks the active player. Buy a property, then acquire its group and upgrade to one house, two houses or a hotel. Rail and grid assets are groups of their own. Board clicks select the property inspector. Use Map to recover the overview, Orbit to rotate, Walk for street level and Reset to return.

Samples on shows eight example lots. Gold bases mark preview pieces. Samples are local visual aids only. Real ownership takes precedence and is shown in the player's color. Samples off hides only the preview models. Cars remain parked. The wheel speed menu affects only the observation wheel. Reduced motion limits movement.

For a quick standalone check, open public/city.html directly in a WebGL 2 browser and press Roll demo. Four tokens take turns locally. This preview has no multiplayer or economy. In the embedded game the server alone supplies positions and rolls.

## Persistent mode
Use a new PostgreSQL database or separate schema. Do not reuse 32-space saves. Copy .env.example to .env and configure DATABASE_URL, CLIENT_ORIGIN and NEXT_PUBLIC_SOCKET_URL. Run npx.cmd prisma migrate deploy and npm.cmd run dev. Default ports are 3000 and 4000. Use one Socket.IO server. For remote play configure accessible URLs, HTTPS and matching origins. Never expose database credentials.

## Source and tests
components/Board.tsx sends authoritative Match snapshots to public/city.html. city-sim/main.js contains the scene, pieces and demo. After board edits run npm.cmd run board. shared/city.js and server/engine.js define 40-space economics. Keep tile IDs, names and prices aligned with the scene.

    npm.cmd run typecheck
    npm.cmd test
    npm.cmd run check:board
    npm.cmd run test:socket

The board smoke check uses Three.js geometry and a mock renderer. Socket tests use the in-memory adapter. Browser GPU output and persistent PostgreSQL need separate verification.

Follow on is the default. The camera approaches during the roll, follows the active pawn and restores your framing after landing. Use Follow off for manual control. Reduced motion skips automatic tracking.

Waterfront billboard: replace city-sim/billboard.png with a 3:1 PNG and run npm run board. Toggle Billboard under Layers & light.

Luxury table edition: Orbit starts at a raised three-quarter angle. Map switches to overhead. Layers & light controls the walnut table and notes/cards separately. The garden, walnut and billboard are bundled offline. To regenerate the optional textures, install sharp and run node city-sim/textures.cjs before npm run board.

Library room edition: Orbit opens at the walnut tabletop inside a paneled study. Near walls cut away as the camera rotates. Layers & light controls the Game room, table and stationery. Night switches the lighting.

# Fleet World

Experimental, unofficial Three.js client for Fleet. Start it with Node 22+:

```sh
npm ci
npm test
npm run build
FLEET_API_URL=http://127.0.0.1:1337 npm start
```

Open `http://127.0.0.1:3000/` and sign in to Fleet. For a separate, simulated valley without any API requests use `/?demo`. The server proxies to one trusted Fleet backend. Use HTTPS outside localhost and require Fleet's admin authentication. The browser never needs a token embedded in the build. Rebuild and restart after editing the client.

## Playing

Tap to walk around obstacles. Drag to orbit, pinch or scroll to zoom. Use WASD or arrows and E with a keyboard, F for fullscreen. Choose a point on the map to glide there. The minimap is north-up. **Map → Find a traveler** includes agents beyond the current 3D crowd limit.

- Choose **Map → World** to cross the mountains to Frostspire, Saffron Reach, Lumenwood or Jade Fen. Pick a landmark or tap a spot on the terrain. Choose **Valley** to see the guild districts up close.
- Explore the four corners of **Map → World**. Echo four crystal notes at Chimes, catch three gusts inside the hoop at Skyloom, reel in three bites at Tideglass or light all three hearths at Emberfall. Each hearth flips its neighbors too.
- Befriend the local guardian after a trial. One travels with you at a time. At its home you can rest or recall it, or tap the central landmark or press R to replay. This browser remembers only the companion unlocks and your choice for this feature. Clearing site data resets them.
- Tap your companion or press P to pick up a trail. The fox looks for stalled agents first, the hare for couriers, the otter for ready agents and the cub for working agents. Repeat to cycle through the entire live roster. Tap **Track** to glide back if needed and follow. Tap the agent to chat.
- Tap the sky ray in Hearthbay or at any of the four highland roosts to ride the circuit hands-free. Drag to look around and tap to land below you. With reduced motion you hop straight to the next stop.
- Follow the flocks to the highland bells. Ring one to call messenger birds for working agents at Saffron Reach, ready agents at Lumenwood, stalled agents at Frostspire or snoozed agents at Jade Fen. Tap a bird to open that agent's chat. Ring again to call the next three. The bells reflect the live roster, even beyond the local crowd limit.
- Tap the glowing gate or its star shortcut. Choose a role, type a task and open the gate. Roles use Fleet's configured defaults.
- Tap a traveler to chat. Send steers a working agent. The clock queues a message instead. The stop button interrupts the turn without stopping background work. Follow with the footprints button, then tap the ground or the following indicator to stop.
- Couriers report to their lead. Use the crew icon for direct reports and past assignments at every depth. **Map → Echo Grove** takes you to the lantern tree, where settled agents and ended couriers appear as glowing echoes. Tap an echo to read its messages. The grove starts with recent settlements and assignments from up to three recent leads. Use **Crew → Meet past crew** to gather a specific agent's couriers instead. Load older assignments in Crew to bring them into the grove too. Ended subagents are read-only and never rejoin the active crowd.
- When a visible assignment ends, its echo returns to the lead and flies to the lantern tree. Settled agents head straight there. While watching a departure, tap **Glide to Echo Grove** to join them. Up to four departures animate at once. Reduced motion skips the journey.
- Tap yourself or press **C** on foot to call a nearby partner. Walk away to end the duet. When a nearby lead changes from working to ready, they can come to you with a letter. This marks the inbox change, not a new message guarantee. Reduced motion skips these visits.
- In Hearthbay, tap a flower, fish or star to add a spark. A gold diamond means you can tap again to lead a parade. Left alone, a finished creation releases itself. The ingredients shape the colors and what grows next.
- When a maker combines all three colors, paper lanterns can follow them through the valley. Tap any lantern to take the lead, then walk to draw a flower trail and gather performers. Tap again to release the lanterns into the sky.
- Each traveler has their own pace, interests and appetite for company. They choose what to make, bring materials back, perform, find partners and meet their leads. These activities are generated locally, never sent to Fleet and reset on reload. Snoozed agents sleep at Moonwell. Live root summaries and the open conversation stream from Fleet. The world checks active branches for subagents periodically, so very short assignments can appear only in the archive. Movement and handoffs illustrate state, not actual tool calls or progress.

Chat shows messages, not a tool trace. Text drafts and unconfirmed sends are kept in this tab's session storage. The demo is local and resets on reload.

## Deployment

Pushes to `main` build and smoke-test a Docker image and publish it to GHCR, tagged with the full Git commit ID. Deploy it anywhere you can run a Linux amd64 container:

```sh
docker run --rm -p 127.0.0.1:3000:3000 \
  -e FLEET_API_URL=https://fleet.example.org \
  ghcr.io/halo-org/fleet-world:<commit>
```

Replace `<commit>` with the full hash and use a backend reachable from the container. Or build locally with `docker build -t fleet-world .`. Put an HTTPS proxy in front of port 3000, forward the original Host and `X-Forwarded-Proto`, and disable response buffering for event streams. Do not set a shared Fleet admin token on the client. `/health` checks the client process, not upstream connectivity.

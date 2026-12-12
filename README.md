# Fleet World

Experimental, unofficial Three.js client for Fleet. Start it with Node 22+:

```sh
npm ci
npm test
npm run build
FLEET_API_URL=http://127.0.0.1:1337 npm start
```

Open `http://127.0.0.1:3000/` and sign in to Fleet. For a separate, simulated island without any API requests use `/?demo`. The server proxies to one trusted Fleet backend. Use HTTPS outside localhost and require Fleet's admin authentication. The browser never needs a token embedded in the build. Rebuild and restart after editing the client.

Tap to walk around obstacles. Drag to orbit, pinch or scroll to zoom. Use WASD or arrows and E with a keyboard. The minimap is north-up. Tap an agent directly or use Agents to find anyone, including offscreen characters. Little travelers are subagents. Live summaries come from Fleet; the scenery, motions and spell effects are local illustrations, not measures of progress.

## Deployment

Pushes to `main` build and smoke-test a Docker image and publish it to GHCR, tagged with the full Git commit ID. Deploy it anywhere you can run a Linux amd64 container:

```sh
docker run --rm -p 127.0.0.1:3000:3000 \
  -e FLEET_API_URL=https://fleet.example.org \
  ghcr.io/halo-org/fleet-world:<commit>
```

Replace `<commit>` with the full hash and use a backend reachable from the container. Or build locally with `docker build -t fleet-world .`. Put an HTTPS proxy in front of port 3000, forward the original Host and `X-Forwarded-Proto`, and disable response buffering for event streams. Do not set a shared Fleet admin token on the client. `/health` checks the client process, not upstream connectivity.

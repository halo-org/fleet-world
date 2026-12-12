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

Main builds and smoke-tests a container, publishes `ghcr.io/halo-org/fleet-world:<commit>` and copies that image to the Fly registry for `jc-fleet-world`. The app must exist. Set an app-scoped deploy token as the GitHub Actions secret `FLY_API_TOKEN` and set `FLEET_API_URL` on the Fly app to the address of your authenticated backend, reachable from Fly. Without that setting the proxy targets loopback and the app displays Offline. Do not set a shared Fleet admin token on the client. `/health` checks the client process, not upstream connectivity.

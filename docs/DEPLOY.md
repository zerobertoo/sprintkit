# Deploying SprintKit

SprintKit ships as one container: Fastify serves the web app, Socket.IO and `GET /health` on a single port. This guide covers [Dokploy](https://dokploy.com), but any host that runs a Docker image works.

> **Rooms live in memory.** A restart or a new deploy erases every active room. Deploy when nobody is mid-round.

## Dokploy

There are two ways to deploy, and both run the same image. Pick **Docker Compose** if you use teams and the song rotation, because it already declares the volume that keeps them. Pick **Application** if you only want rooms, or if you prefer to configure the volume in the panel.

### Option A: Docker Compose (recommended)

1. Create a **Compose** service, connect the GitHub repository `zerobertoo/sprintkit`, branch `main`, and set the compose path to `./compose.yaml`.
2. Under **Environment** you can leave everything unset. Set `PUBLIC_URL` and `ACCESS_CODE` if you need them (see the table below).
3. Under **Domains** add your domain, pick the `sprintkit` service, container port `3000`, and enable HTTPS.
4. Deploy.

`compose.yaml` builds `docker/Dockerfile`, mounts the named volume `sprintkit-data` on `/data` and publishes no port on the host. Dokploy runs `docker compose -f ./compose.yaml`, which skips `compose.override.yaml`, so nothing competes for host port `3000`. Publishing it would fail with `port is already allocated`.

### Option B: Application with the Dockerfile

1. Create an **Application** and connect the GitHub repository `zerobertoo/sprintkit`, branch `main`.
2. Under **Build Type** choose **Dockerfile** and set:
   - Dockerfile path: `docker/Dockerfile`
   - Docker context path: `.` (the repository root, because the build needs the whole monorepo)
3. Under **Advanced → Volumes** add a volume mounted on `/data`. Without it the database is created inside the container and disappears with it, so teams are lost on every deploy. The same volume keeps the weekly wall pictures.
4. Under **Environment** you can leave everything unset. The defaults are `PORT=3000` and `HOST=0.0.0.0`.
5. Under **Domains** add your domain, container port `3000`, and enable HTTPS.
6. Deploy.

### Things to check

- **WebSocket.** Socket.IO falls back to long polling, but real time needs WebSocket. Traefik, which Dokploy uses, proxies it by default. If votes only update after a delay, check that no middleware in front of the app strips the `Upgrade` header.
- **One replica only.** Room state is per process. Running two instances splits rooms between them, and a participant could reach a room that lives on the other instance. Keep the replica count at 1 until a shared store exists (planned for a later phase).
- **Client address.** The per-address limit on creating rooms (10 a minute) reads the last `X-Forwarded-For` entry, and only when the connection comes from a private network or the same machine, so keep the reverse proxy there (as with Traefik in Dokploy). The proxy must append or overwrite that header (Traefik does by default). Publishing the port straight to a local network, without a proxy, lets a client there send its own header and dodge the limit. With a CDN or a second proxy in front of the first one, make the first one overwrite `X-Forwarded-For` with the real client address as a single value, or everyone behind the same CDN edge shares one limit.
- **Outbound HTTPS.** The weekly wall pictures of the 3D view are CC0 paintings from the Cleveland Museum of Art, downloaded by the server from `openaccess-api.clevelandart.org` and `openaccess-cdn.clevelandart.org`. Without access to both hosts, the last saved pictures stay on the walls, or the built-in paintings if there are none.
- **Health check.** `GET /health` answers `{"status":"ok"}`. The image already declares a Docker `HEALTHCHECK` against it.
- **Auto deploy.** Enable it for the `main` branch if you want each merge to publish. The CI runs on every push, so a red CI is a good reason to hold a deploy.

## Docker Compose on your own host

```sh
docker compose up -d --build
```

`docker compose up` loads `compose.yaml` and `compose.override.yaml` together. The override publishes the port, so the app answers on `http://localhost:3000`; set `SPRINTKIT_PORT` to use another host port. The named volume keeps teams and the song rotation across restarts and new deploys.

To back up the teams, copy the file out of the volume while the app is idle, for example `docker compose cp sprintkit:/data/sprintkit.db ./sprintkit-backup.db`.

## Any other host

```sh
docker build -f docker/Dockerfile -t sprintkit .
docker run -d --restart unless-stopped -p 3000:3000 -v sprintkit-data:/data sprintkit
```

The `-v` flag is what keeps the teams; leave it out if you do not use them.

Put a reverse proxy with HTTPS in front of it and forward WebSocket upgrades. For nginx, that means the `Upgrade` and `Connection` headers on the `/socket.io/` location, and `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` on both `/` and `/socket.io/`, without which a client can choose the address the limits count.

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port the server listens on |
| `HOST` | `0.0.0.0` | Address the server binds to |
| `PUBLIC_URL` | empty | Public origin of your deployment, for example `https://poker.example.com`. Link previews (Open Graph and Twitter) need absolute URLs, so set it if you want a card when a room link is pasted in a chat. Without it the preview image is referenced by a relative path, which most chat apps ignore |
| `ACCESS_CODE` | empty | When set, creating a room requires this code, and the home form asks for it. Joining a room by its link stays open. Use it on an instance that should not be open to strangers |
| `MAX_ROOMS` | `1000` | Most rooms alive at once. New rooms are refused beyond it, which protects the memory of an open instance |
| `DATABASE_PATH` | empty (`/data/sprintkit.db` in the image) | SQLite file for teams and the song rotation. Rooms stay in memory and vanish on restart; teams persist only if this path is on a mounted volume. Without it, teams live in memory too. Losing the admin link means losing the admin rights: only a hash of it is stored, so it cannot be recovered |
| `WALL_PICTURES_PATH` | empty (`/data/wall-pictures` in the image) | Folder for the weekly wall pictures. It keeps the current and the previous week, plus the newest picture of each format when that one is older. A `rotation.json` beside them keeps the day the week was restarted by a facilitator. When empty, pictures are kept in memory only |
| `WEB_DIST_DIR` | the built `apps/web/dist` | Folder with the built web app. The image sets the layout, so you rarely need this |

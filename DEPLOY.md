# Running fleet-console on the lab

The console runs as its own container in the lab's Docker Compose project (`fleet-deployment`),
next to Fleet. It is Caddy with the built console in it: it hands out the console's files and
passes every `/api/...` call on to the Fleet container. Fleet stays on port 1337 (devices need
it there); the console is on port 8443 of the same address.

Files: `Dockerfile` (build), `Caddyfile` (Caddy's settings), `.dockerignore`.

## Build an image

Commit first, so each image matches a known version. Bump the number each build.

```bash
cd /home/indie/fleet-console && docker build -t indiecampers/fleet-console:N .
```

The lab uses the same Docker, so the image is there at once (nothing to push).

## The entry in the lab's docker-compose.yml

Under `services:`, after `fleet:`:

```yaml
  console:
    image: indiecampers/fleet-console:N
    depends_on:
      - fleet
    ports:
      - "8443:8443"
    volumes:
      # Fleet's own certificate is for the address 192.168.5.68, so it fits this port too.
      - ./certs/fleet.crt:/certs/console.crt:ro
      - ./certs/fleet.key:/certs/console.key:ro
      # The CA that signed Fleet's certificate, so Caddy can check it is talking to Fleet.
      - ./rootCA.pem:/certs/ca.pem:ro
    restart: unless-stopped
```

Then, in the deployment folder: `docker compose up -d console`. Only the console container is
created; Fleet, MySQL and Redis are left alone. Open `https://192.168.5.68:8443`.

## Updating

Build `indiecampers/fleet-console:N+1`, change the tag in the compose file, `docker compose up -d console`.
No database backup is needed: the console stores nothing. Going back = the previous tag.
When a console change needs a new Fleet image too, deploy Fleet first, then the console.

## Settings that can change without a rebuild

As `environment:` lines on the `console` service:

- `FLEET_UPSTREAM`: where Fleet is, seen from the container. Default `https://fleet:1337`.
- `FLEET_TLS_NAME`: the name or address on Fleet's certificate. Default `192.168.5.68`.
  On a server whose certificate is for a name (such as `fleet.example.com`), set it to that name.

## What Caddy does with requests

- `/api/*`: passed to Fleet unchanged (Fleet checks who is signed in). The caller's real address is
  set in `X-Real-IP`; a `True-Client-IP` sent by the browser is dropped, since Fleet trusts it.
- `/assets/*`: the built files (fingerprinted names), kept by browsers for a year; a missing one is a 404.
- anything else: the file if it exists, else the console's main page (addresses such as `/devices/5`
  exist only in the browser); never cached, so a new version shows on the next reload.

# PHENTIME STUDIO — Docker Edition (Local)

This guide covers the Phase 1 local development foundation only. It does not deploy
the application and does not connect the existing application data layer to
PostgreSQL or MinIO yet. Those integrations are separate approval-gated phases.

## Requirements

- Docker Desktop with Docker Compose v2
- Git
- At least 8 GB RAM available to Docker; 16 GB is preferable for later video work

## First-time setup (PowerShell)

1. Copy the example environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Edit `.env`. Replace both local development passwords with private values.
   Add a Gemini API key only if you want to test Gemini-backed features.
   Never commit `.env`.

3. Start the local stack:

   ```powershell
   docker compose config
   docker compose up --build -d
   docker compose ps
   ```

4. Open the local services:

   - PHENTIME STUDIO: http://localhost:3000
   - MinIO Console: http://localhost:9001
   - PostgreSQL: localhost:5432
   - MinIO S3 API: http://localhost:9000
   - Redis: localhost:6379

   MinIO login credentials are the values of `MINIO_ROOT_USER` and
   `MINIO_ROOT_PASSWORD` in `.env`.

## Useful commands

```powershell
# View application logs
docker compose logs -f app

# View all service health/status
docker compose ps

# Stop containers but retain persistent data
docker compose down

# Stop containers and DELETE all local database/object-store data
docker compose down -v
```

Do not run `docker compose down -v` unless you intentionally want to erase the
local PostgreSQL, MinIO, and Redis volumes.

## Phase 1 boundaries

- PostgreSQL, MinIO, and Redis are provisioned as local containers with named volumes.
- MinIO creates the configured bucket during stack startup.
- The current Express application still uses its existing JSON/browser storage
  paths. PostgreSQL and MinIO are infrastructure only until the data migration
  and upload integration phases are approved and implemented.
- Redis is provisioned for the later BullMQ worker phase.
- Credentials shown in the example are development placeholders, not production
  secrets. Change them before starting the stack.
- No public ingress, domain, TLS, production deployment, billing, or external
  service provisioning is configured.

## Validation checklist

Run the commands above on the development PC and confirm:

- `docker compose config` exits successfully.
- `docker compose ps` shows PostgreSQL, MinIO, Redis and the app running; PostgreSQL, Redis and the app should report healthy.
- The one-shot `minio-init` container exits successfully after creating the bucket.
- PHENTIME STUDIO responds at `http://localhost:3000/api/status`.
- MinIO Console opens and the `phentime-media` bucket exists (or the bucket
  name configured in `.env`).
- PostgreSQL accepts local connections using the configured database/user.
- Restarting containers without `-v` preserves the named volumes.

The repository automation environment cannot execute Docker on the user's local
PC. These runtime checks must therefore be completed on the local development
machine before Phase 1 is marked fully verified.

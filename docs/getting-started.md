# Getting Started

Get up and running with Logfire AI Assistant in two steps: start the backend, then load the Chrome extension.

## Requirements

- Python 3.11+
- [uv](https://docs.astral.sh/uv/) (recommended package manager)
- PostgreSQL 16+
- Redis 7+
- [Bun](https://bun.sh/) (for building the extension)
- Google Chrome or Chromium-based browser

## 1. Backend Setup

### Install Dependencies

```bash
make install
```

### Configure Environment

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` with your settings:

```bash
ENVIRONMENT=local
SECRET_KEY=your-secret-key     # openssl rand -hex 32

POSTGRES_HOST=localhost
POSTGRES_PASSWORD=postgres

REDIS_HOST=localhost

LOGFIRE_TOKEN=your-token       # Optional, for backend observability
```

### Start Database & Run Migrations

```bash
make db-init && make db-upgrade
```

### Start the Server

```bash
make run dev
```

The backend will be available at `http://localhost:8000`.

!!! tip "Docker Alternative"
    You can also start all services with Docker:
    ```bash
    docker compose up -d
    ```

## 2. Chrome Extension

### Build the Extension

```bash
cd browser-extension
bun install && bun run build
```

### Load in Chrome

1. Go to `chrome://extensions/`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select the `browser-extension/dist` directory

### Start Using It

1. Open the [Logfire dashboard](https://logfire.pydantic.dev)
2. Click on any span in the trace view
3. The assistant sidebar will appear
4. Start asking questions in natural language

!!! tip "First Question"
    Try asking: *"What happened in this trace?"* — the assistant will analyze the selected span and its context.

## Development Commands

### Backend

```bash
make run dev           # Development server with hot reload
make test              # Run tests
make test-cov          # Tests with coverage
make lint              # Check linting (ruff + mypy)
make format            # Auto-fix formatting
make db-migrate        # Create new migration
```

### Extension

```bash
cd browser-extension
bun run dev            # Watch mode (auto-rebuild on changes)
bun run build          # Production build
bun run check          # Lint + format (Biome)
```

## Troubleshooting

### Backend Won't Start

Make sure PostgreSQL and Redis are running:

```bash
# Check PostgreSQL
pg_isready -h localhost -p 5432

# Check Redis
redis-cli ping
```

### Extension Not Showing

1. Verify the extension is enabled in `chrome://extensions/`
2. Refresh the Logfire dashboard page
3. Check the browser console for errors

### WebSocket Connection Issues

Ensure the backend is running and accessible. The extension connects to `localhost:8000` by default.

## Next Steps

- [Use Cases](use-cases/index.md) — See what problems this tool solves
- [Features](features/index.md) — Explore all capabilities
- [Screenshots](screenshots/index.md) — See the full interface

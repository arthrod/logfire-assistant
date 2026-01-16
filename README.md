# Logfire AI

AI-powered assistant for analyzing and debugging applications using [Pydantic Logfire](https://logfire.pydantic.dev). Query your traces, spans, and logs using natural language through a Chrome extension that integrates directly with the Logfire dashboard.

## Features

- **Natural Language Queries** - Ask questions about your application's behavior in plain English
- **SQL Query Generation** - AI translates your questions into SQL queries against Logfire data
- **Chart Generation** - Visualize query results with auto-generated charts
- **Span Context** - Select spans directly in Logfire dashboard and ask "what happened here?"
- **Multi-Project Support** - Switch between different Logfire projects
- **Custom Prompts** - Define reusable prompts for common analysis tasks
- **Real-time Streaming** - Responses stream in real-time via WebSocket

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Chrome Extension                          │
│  ┌─────────────────┐  ┌──────────────────────────────────┐  │
│  │ Content Script  │  │         Sidebar Panel            │  │
│  │ (Logfire page)  │  │  - Chat interface                │  │
│  │ - Span selector │  │  - Project switcher              │  │
│  │ - Context grab  │  │  - Settings & prompts            │  │
│  └────────┬────────┘  └──────────────┬───────────────────┘  │
└───────────┼──────────────────────────┼──────────────────────┘
            │                          │
            │      WebSocket           │
            └──────────┬───────────────┘
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                      Backend (FastAPI)                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │   API Routes │  │   Services   │  │   AI Agent       │   │
│  │   /api/v1/*  │──│              │──│   (PydanticAI)   │   │
│  └──────────────┘  └──────────────┘  └────────┬─────────┘   │
│                                               │             │
│  ┌──────────────┐  ┌──────────────┐  ┌────────▼─────────┐   │
│  │  PostgreSQL  │  │    Redis     │  │  Logfire API     │   │
│  │  (users,     │  │  (cache,     │  │  (query data)    │   │
│  │  conversations)│  │  rate limit) │  └──────────────────┘   │
│  └──────────────┘  └──────────────┘                         │
└─────────────────────────────────────────────────────────────┘
```

## Tech Stack

**Backend:**
- FastAPI + Pydantic v2
- PostgreSQL (async with SQLAlchemy)
- Redis (caching, rate limiting)
- PydanticAI (AI agent framework)
- JWT authentication

**Browser Extension:**
- TypeScript + React
- Vite build system
- Zustand state management
- Chrome Extension Manifest V3

## Quick Start

### Prerequisites

- Python 3.11+
- PostgreSQL
- Redis
- Node.js 18+ / Bun
- Chrome browser

### Backend Setup

```bash
cd backend

# Install dependencies
uv sync

# Configure environment
cp .env.example .env
# Edit .env with your settings (database, API keys, etc.)

# Run database migrations
uv run alembic upgrade head

# Start the server
uv run uvicorn app.main:app --reload --port 8000
```

### Browser Extension Setup

```bash
cd browser-extension

# Install dependencies
bun install

# Build extension
bun run build

# Load in Chrome:
# 1. Go to chrome://extensions/
# 2. Enable "Developer mode"
# 3. Click "Load unpacked"
# 4. Select the `browser-extension/dist` folder
```

### Docker Setup

```bash
# Start all services (PostgreSQL, Redis, Backend)
docker compose up -d

# Run migrations
docker compose exec backend alembic upgrade head
```

## Development

### Backend Commands

```bash
cd backend

# Run development server
uv run uvicorn app.main:app --reload --port 8000

# Run tests
pytest

# Lint and format
ruff check . --fix && ruff format .

# Database migrations
uv run alembic upgrade head              # Apply migrations
uv run alembic revision --autogenerate -m "Description"  # Create migration

# CLI commands
uv run polly_logfire server run --reload  # Start server
uv run polly_logfire server routes        # Show all routes
uv run polly_logfire db migrate -m "msg"  # Create migration
uv run polly_logfire db upgrade           # Apply migrations
uv run polly_logfire user create-admin    # Create admin user
uv run polly_logfire cmd seed             # Seed database
```

### Browser Extension Commands

```bash
cd browser-extension

# Development build with watch
bun run dev

# Production build
bun run build

# Type checking
bun run typecheck
```

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── agents/           # AI agent (PydanticAI)
│   │   │   ├── assistant.py  # Main agent logic
│   │   │   ├── tools/        # SQL query, chart tools
│   │   │   └── prompts/      # System prompts
│   │   ├── api/
│   │   │   └── routes/v1/    # HTTP endpoints
│   │   ├── services/         # Business logic
│   │   ├── repositories/     # Data access
│   │   ├── schemas/          # Pydantic models
│   │   ├── db/models/        # SQLAlchemy models
│   │   ├── core/             # Config, security, middleware
│   │   └── commands/         # CLI commands
│   ├── alembic/              # Database migrations
│   └── tests/
├── browser-extension/
│   ├── src/
│   │   ├── background/       # Service worker
│   │   ├── content/          # Content script (Logfire page)
│   │   ├── sidebar/          # Side panel UI
│   │   ├── hooks/            # React hooks
│   │   ├── stores/           # Zustand stores
│   │   └── lib/              # Utilities
│   └── public/               # Static assets
└── docker-compose.yml
```

## Environment Variables

Key variables for `.env`:

```bash
# App
ENVIRONMENT=local
SECRET_KEY=your-secret-key-here

# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=secret
POSTGRES_DB=polly_logfire

# Redis
REDIS_URL=redis://localhost:6379/0

# LLM Providers (users configure their own keys in the extension)
# No server-side API keys needed - users provide their own

# Logfire (for backend observability, optional)
LOGFIRE_TOKEN=your-logfire-token
```

## API Documentation

When the backend is running:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
- Admin Panel: http://localhost:8000/admin

## How It Works

1. **User selects a span** in Logfire dashboard (optional)
2. **Extension captures context** (trace_id, span_id, project info)
3. **User asks a question** in the sidebar chat
4. **AI agent processes the request:**
   - Analyzes the question and context
   - Generates SQL query if needed
   - Executes query against Logfire API
   - Creates visualizations if appropriate
5. **Response streams back** via WebSocket

## License

MIT

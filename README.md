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
# Install dependencies
make install

# Configure environment
cp backend/.env.example backend/.env
# Edit backend/.env with your settings

# Start database
make db-init

# Run migrations (first time)
make db-upgrade

# Start the development server
make run dev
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

## Development

### Backend Commands

```bash
# Development server
make run dev

# Tests
make test
make test-cov          # With coverage

# Lint and format
make lint              # Check only
make format            # Auto-fix

# Database
make db-init           # Start DB + migrate
make db-upgrade        # Apply migrations
make db-migrate        # Create new migration

# Docker
make docker-up         # Start all services
make docker-down       # Stop all services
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

# Lint and format (Biome)
bun run check      # Lint + format with auto-fix
bun run lint       # Lint only
bun run format     # Format only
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

All env files are in `backend/`:

```
backend/
├── .env              # Your local config (not in git)
├── .env.example      # Template for local development
└── .env.prod.example # Template for production Docker
```

Key variables (see `backend/.env.example` for full list):

```bash
ENVIRONMENT=local
SECRET_KEY=your-secret-key  # Generate: openssl rand -hex 32

# Database
POSTGRES_HOST=localhost
POSTGRES_PASSWORD=postgres

# Redis
REDIS_HOST=localhost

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

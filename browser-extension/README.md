# Logfire AI - Chrome Extension

AI-powered assistant for analyzing and debugging applications using [Pydantic Logfire](https://logfire.pydantic.dev). Query your traces, spans, and logs using natural language directly from the Logfire dashboard.

## Features

- **Side Panel UI** - Opens as a Chrome side panel on Logfire pages
- **Span Selection** - Click spans in Logfire to analyze them with AI
- **Natural Language Queries** - Ask questions about your telemetry data
- **SQL Generation** - AI translates questions into SQL queries
- **Chart Visualization** - Auto-generated charts from query results
- **Multi-Project Support** - Switch between Logfire projects
- **Custom Prompts** - Define reusable analysis prompts

## Development

### Prerequisites

- Node.js 18+ or Bun
- Chrome browser

### Setup

```bash
cd browser-extension
bun install
```

### Development Build

```bash
bun run dev
```

Builds the extension in watch mode, rebuilding on file changes.

### Production Build

```bash
bun run build
```

### Code Quality

```bash
# Type checking
bun run typecheck

# Lint code
bun run lint

# Format code
bun run format

# Lint + format (recommended)
bun run check
```

### Load Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (top right toggle)
3. Click "Load unpacked"
4. Select the `dist` folder

## Project Structure

```
browser-extension/
├── public/
│   ├── manifest.json      # Extension manifest (Manifest V3)
│   └── icons/             # Extension icons
├── src/
│   ├── background/        # Service worker
│   │   └── index.ts       # Background script
│   ├── content/           # Content script
│   │   ├── index.ts       # Injected into Logfire pages
│   │   └── content.css    # Styles for Logfire page overlays
│   ├── sidebar/           # Side panel UI
│   │   ├── index.html     # Entry HTML
│   │   ├── main.tsx       # React entry
│   │   ├── App.tsx        # Main app component
│   │   ├── styles.css     # Global styles
│   │   └── components/    # React components
│   ├── hooks/             # React hooks
│   ├── stores/            # Zustand state stores
│   ├── lib/               # Utilities
│   └── types/             # TypeScript types
├── dist/                  # Build output (load this in Chrome)
├── biome.json             # Biome linter/formatter config
├── package.json
├── vite.config.ts
└── tsconfig.json
```

## Tech Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Zustand** - State management
- **Nivo** - Chart visualizations
- **Biome** - Linting and formatting

## Configuration

Settings stored in Chrome's local storage:

| Setting | Description |
|---------|-------------|
| Backend URL | Logfire AI backend server (default: `http://localhost:8000`) |
| Logfire Read Token | Your Logfire project read token |
| Data Region | US or EU (matches your Logfire account) |
| Theme | Light, Dark, or System |
| API Keys | OpenAI, OpenRouter, or Pydantic AI Gateway |

## Permissions

The extension requests:

- `storage` - Save settings locally
- `activeTab` - Access current tab URL
- `sidePanel` - Open side panel UI
- Host permissions for `logfire.pydantic.dev` and regional domains

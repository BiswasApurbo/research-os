# Known Limitations (RC1)

While the frontend architecture has been heavily hardened, there are several known limitations due to the frozen state of the FastAPI backend in RC1.

## UI/UX Empty States
- **Plugins/Marketplace**: The backend lacks a `/plugins` configuration endpoint. The plugins page remains structurally intact but displays an empty state.
- **Project Switching**: The backend does not expose a `/projects` endpoint, meaning the project switcher menu relies on a functional empty array state.
- **Notifications**: Missing a robust notifications endpoint; the notification bell will show zero alerts.

## Infrastructure & Security
- **Authentication**: JWT tokens are currently stored in `localStorage` by the frontend to preserve compatibility with the existing backend architecture. A future update should transition to `HttpOnly` secure cookies.
- **Graph Visualization**: The backend does not currently resolve and serve Neo4j graph schemas to the `/graph` endpoint, rendering the cytoscape visualization empty.

## AI / Engine
- Multi-provider fallback (e.g. failing over from OpenAI to Anthropic) requires manual `.env` configuration and is not yet tunable via the dashboard UI.

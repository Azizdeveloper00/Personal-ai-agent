# Personal AI Agent

A JavaScript personal AI agent with a React/Vite frontend, an Express API, Google Gemini chat integration, and persistent MongoDB storage through Mongoose.

## Technology stack

- Frontend: React, Vite, JavaScript ES modules
- Backend: Node.js, Express, Mongoose, CORS, dotenv, Google Gen AI SDK
- Database: MongoDB

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- A reachable MongoDB deployment and backend-only `MONGODB_URI`

## Installation

Install dependencies independently in each application:

```sh
cd frontend
npm install

cd ../backend
npm install
```

## Environment setup

Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL` if the backend is not available at `http://localhost:5000`.

Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI` to connect MongoDB; the backend fails startup with a sanitized error if it is missing or unavailable. Set `GEMINI_API_KEY` to enable chat and agent tools; `GEMINI_MODEL` defaults to `gemini-2.5-flash`. Set `SEARCH_API_KEY` to enable web search through Tavily; web search reports that it is unavailable when this key is not configured. `PORT`, `HOST`, `NODE_ENV`, and `CORS_ORIGIN` have local-development defaults. The backend binds to `127.0.0.1` unless `HOST` is configured. Keep secrets in the backend environment only; `.env` files are ignored by Git.

## Run the frontend

```sh
cd frontend
npm run dev
```

Vite prints the local development URL after startup.

## Run the backend

```sh
cd backend
npm run dev
```

The backend connects to MongoDB before listening on `127.0.0.1:5000` by default. Configure `HOST` and `PORT` in the backend environment when needed. It uses Mongoose's default connection pool and a five-second server-selection timeout.

## Health endpoint

`GET http://localhost:5000/api/health` returns:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "connected"
  }
}
```

## Chat API

- `GET /api/chat/conversations` lists persisted conversations.
- `GET /api/chat/conversations/:id` returns a conversation and its messages.
- `POST /api/chat/messages` accepts `{ "conversationId": "optional-id", "message": "..." }`. The agent can use a safe calculator, date/time lookup, task, note, memory, and web-search tools. Tool executions are returned with assistant messages and recorded in Activity.

Messages are limited to 4,000 characters. Chat requires a configured backend Gemini API key. Conversations, tasks, notes, memories, activity, and approvals are stored in MongoDB and remain available after a backend restart.

## Tasks, notes, and activity APIs

- `GET /api/tasks?status=pending|completed`, `POST /api/tasks`, `PATCH /api/tasks/:id`, and `DELETE /api/tasks/:id`
- `GET /api/notes?q=...`, `POST /api/notes`, `PATCH /api/notes/:id`, and `DELETE /api/notes/:id`
- `GET /api/memory?q=...&category=...`, `POST /api/memory`, `PATCH /api/memory/:id`, and `DELETE /api/memory/:id`
- `GET /api/activity?status=pending_approval|succeeded|failed|rejected` lists tool activity newest first
- `GET /api/approvals?status=pending|approved|rejected|failed` lists action approvals
- `POST /api/approvals/:id/approve` executes an approved action once
- `POST /api/approvals/:id/reject` rejects a pending action without executing it

The Chat agent can use a safe calculator, current date/time lookup, task, note and memory operations, and web search. Relevant saved memories are retrieved for each user message and provided as labeled context; unrelated memories are excluded. Tool calls are validated on the backend, recorded in Activity, and returned with assistant messages. State-changing agent actions require explicit approval; read-only tools run automatically. Web search uses Tavily only when `SEARCH_API_KEY` is configured; otherwise the agent reports that search is unavailable.

## Security boundaries

The API is unauthenticated and is intended for local, single-user use. It binds to loopback by default. Do not bind it to a public or shared network; add authentication and per-user authorization before remote deployment. CORS is restricted to `CORS_ORIGIN`, and chat and approval endpoints have per-IP in-memory limits of 10 and 30 requests per minute, respectively. API responses include security headers, request objects reject unknown fields, and note/memory searches treat user input literally.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for hosting configuration, custom-domain and HTTPS steps, and the required security gate before public deployment.

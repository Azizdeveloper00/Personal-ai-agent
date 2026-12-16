# Deployment guide

## Public-deployment security gate

**Do not expose this version of the backend to the public internet.** The API has no sign-in or per-user authorization, and its task, note, memory, conversation, activity, and approval endpoints can be reached by anyone who can reach the service. CORS is not authentication. Before a public deployment, add and verify authentication, per-user data ownership checks on every route/tool/approval, and authorization tests. The steps below describe the hosting configuration to use after that security work is complete; they are not a recommendation to expose the current API. Keep this release on loopback or an otherwise isolated, access-controlled network in the meantime.

## Backend: Render or Railway

1. Create a Node service from the repository and set its root directory to `backend`.
2. Use Node.js 20.19+ or 22.12+, install with `npm install`, and run `npm start`.
3. Configure these environment variables in the provider dashboard (never commit them):

   | Variable | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `HOST` | `0.0.0.0` **only after the security gate above is satisfied** |
   | `PORT` | The port assigned by the hosting provider |
   | `CORS_ORIGIN` | Exact frontend origin, e.g. `https://app.example.com` (no path) |
   | `GEMINI_API_KEY` | Backend-only Google Gemini API key |
   | `MONGODB_URI` | Backend-only MongoDB connection string |
   | `SEARCH_API_KEY` | Optional backend-only Tavily API key |

4. In MongoDB network access, allow connections from the backend host using the provider's recommended network configuration. Use a dedicated database user with only the permissions the app needs. Do not put the connection string in frontend variables or logs.
5. Deploy and wait for the service to become healthy. Verify `https://<api-domain>/api/health` returns HTTP 200 and reports `database: "connected"`.

## Frontend: Vercel or Netlify

1. Create a static-site project from the repository with the root directory set to `frontend`.
2. Set the build command to `npm run build` and the publish/output directory to `dist`.
3. Set `VITE_API_BASE_URL` to the backend origin, such as `https://api.example.com` (no trailing slash or `/api` suffix; the app adds `/api`). This value is public configuration, not a secret.
4. Redeploy after setting the variable. Confirm the built site serves `/favicon.svg` and the app can reach the backend. Ensure the backend `CORS_ORIGIN` exactly matches the deployed frontend origin.

## Custom domain and HTTPS

1. Add your chosen custom domain in the frontend host's domain settings and apply the DNS records it provides. For example, use `app.example.com` for the frontend.
2. Add a separate API domain (for example `api.example.com`) at the backend host if the provider supports custom domains, then apply its DNS records.
3. Wait until both providers report valid TLS certificates. Open each domain using `https://`; do not work around certificate warnings or send API traffic over plain HTTP.
4. Update frontend `VITE_API_BASE_URL` to the HTTPS API origin and backend `CORS_ORIGIN` to the HTTPS frontend origin, then redeploy/restart both services.
5. Verify the browser address bar shows a valid certificate and that requests from the frontend do not fail with mixed-content or CORS errors.

## Post-deployment smoke checks

Run these only after authentication and per-user authorization have been implemented and verified for any publicly reachable backend:

- `GET https://api.example.com/api/health` returns 200 with `status: "ok"` and `database: "connected"`.
- Sign in using the deployed access-control flow, send a chat message, and confirm the response comes from the configured Gemini service.
- Ask the agent to create a harmless test task. Confirm it remains absent while approval is pending, approve it, and confirm it appears only in the authorized user's task list. Remove the test task afterward.
- Open Chat, Tasks, Notes, Memory, Activity, and Settings at desktop and mobile widths; check navigation, legal links, and horizontal overflow.
- Confirm unauthenticated requests are denied, one user's records cannot be read or changed by another user, and secrets are absent from frontend build output and API responses.

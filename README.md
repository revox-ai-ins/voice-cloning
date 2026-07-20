# Revox Voice Clone API

Production-ready Node.js/TypeScript service that lets Bubble create, read, edit, and delete ElevenLabs Instant Voice Clones without exposing the ElevenLabs API key. It uses `@elevenlabs/elevenlabs-js` 2.58.0 server-side.

## API routes

| Revox route | Method | ElevenLabs operation |
|---|---:|---|
| `/health` | GET | None |
| `/api/voice-clones` | POST | `voices.ivc.create` → `POST /v1/voices/add` |
| `/api/voice-clones/:voiceId` | GET | `voices.get` → `GET /v1/voices/:voice_id` |
| `/api/voice-clones/:voiceId` | PATCH | `voices.update` → `POST /v1/voices/:voice_id/edit` |
| `/api/voice-clones/:voiceId` | DELETE | `voices.delete` → `DELETE /v1/voices/:voice_id` |

All `/api` requests require `x-api-key: <REVOX_API_KEY>`. The health route is public.

## Local development

Requirements: Node.js 20+ and npm.

```bash
cp .env.example .env
# Add real secrets to .env
npm install
npm run dev
```

Production workflow:

```bash
npm install
npm run build
npm start
```

Run verification with `npm run typecheck` and `npm test`.

## Environment variables

| Variable | Required | Description |
|---|---:|---|
| `ELEVENLABS_API_KEY` | Yes | Secret ElevenLabs API key; server-side only. |
| `REVOX_API_KEY` | Yes | At least 16 characters. Shared secret sent privately by Bubble as `x-api-key`. |
| `PORT` | No | HTTP port. Defaults to `3000`; Render injects it automatically. |
| `ALLOWED_ORIGINS` | No | Comma-separated browser origins or `*` (default). Bubble server-side API Connector calls do not require CORS. |
| `MAX_UPLOAD_MB` | No | Per-file upload limit. Defaults to `25`; maximum 10 files per request. |
| `NODE_ENV` | No | `development`, `test`, or `production`. Render sets production. |

Never commit `.env`. Secrets are not hardcoded and `.env*` is ignored except `.env.example`.

## GitHub setup

From this directory:

```bash
git init
git add .
git commit -m "Add Revox voice clone API"
git branch -M main
git remote add origin https://github.com/YOUR_ORG/YOUR_REPOSITORY.git
git push -u origin main
```

If this directory is placed inside an existing repository, skip `git init` and commit only this folder.

## Render deployment

The included `render.yaml` is beneficial because it records the runtime, commands, health check, and non-secret defaults. In Render, create a Blueprint from the GitHub repository. If this project lives in a monorepo, set the service root directory to `revox-voice-clone-api` or adjust the Blueprint path.

Create these Render environment variables:

- `ELEVENLABS_API_KEY`: the real ElevenLabs key (secret)
- `REVOX_API_KEY`: a long random secret (the Blueprint can generate it)
- `ALLOWED_ORIGINS`: `*`, or comma-separated allowed browser origins
- `MAX_UPLOAD_MB`: `25`

Render supplies `PORT`; do not manually set it. `NODE_VERSION=20.19.4` is declared by the Blueprint.

- Exact Build Command: `npm install && npm run build`
- Exact Start Command: `npm start`
- Health Check Path: `/health`

For a manual Web Service instead of Blueprint, select Node, enter the same commands, add the variables above, and use the project directory as Root Directory.

## Bubble API Connector

Install Bubble's API Connector plugin and create an API named **Revox Voice Clones**. Use `https://YOUR-RENDER-SERVICE.onrender.com` as the base URL. On every non-health call add a private header:

| Header | Value | Private |
|---|---|---:|
| `x-api-key` | Render's `REVOX_API_KEY` value | Yes |

Do not put the ElevenLabs key in Bubble.

### 1. Create Voice Clone

- Use as: Action
- Method: POST
- URL: `/api/voice-clones`
- Body type: form-data
- Parameters:

| Key | Type | Required | Notes |
|---|---|---:|---|
| `name` | text | Yes | Voice name |
| `files` | file | Yes | Repeat this key for each audio sample |
| `description` | text | No | Voice description |
| `remove_background_noise` | text/yes-no | No | Send `true` or `false` |
| `labels` | text | No | JSON object, e.g. `{"language":"en","accent":"american"}` |
| `consent_accepted` | text/yes-no | Yes | Must be `true` |
| `consent_version` | text | Yes | Your consent document version |
| `consent_timestamp` | text | Yes | ISO 8601, e.g. `2026-07-20T12:00:00Z` |
| `voice_owner_name` | text | Yes | Consenting voice owner |
| `company_id` | text | Yes | Bubble company identifier |
| `user_id` | text | Yes | Bubble user identifier |

The response is:

```json
{
  "voice_id": "...",
  "requires_verification": false,
  "revox_metadata": {
    "consent_accepted": true,
    "consent_version": "v1",
    "consent_timestamp": "2026-07-20T12:00:00Z",
    "voice_owner_name": "...",
    "company_id": "...",
    "user_id": "..."
  }
}
```

Store both the top-level result and `revox_metadata` in Bubble. The six Revox fields are validated and returned but are never forwarded to ElevenLabs.

### 2. Get Voice Metadata

- Use as: Data
- Method: GET
- URL: `/api/voice-clones/[voiceId]`
- URL parameter: `voiceId` (text, required)
- Body: none

### 3. Edit Voice

- Use as: Action
- Method: PATCH
- URL: `/api/voice-clones/[voiceId]`
- Body type: form-data
- URL parameter: `voiceId` (text, required)
- Fields: `name` (required), `files` (optional/repeatable file), `description` (optional), `remove_background_noise` (`true`/`false`, optional), `labels` (JSON text, optional)

The service translates PATCH into the SDK's `voices.update`, which calls ElevenLabs `POST /v1/voices/:voice_id/edit` as multipart form data.

### 4. Delete Voice

- Use as: Action
- Method: DELETE
- URL: `/api/voice-clones/[voiceId]`
- URL parameter: `voiceId` (text, required)
- Body: none
- Success response: `{"status":"ok"}`

When initializing file calls in Bubble, use a disposable test voice/sample. Initialization performs the real operation; delete the test voice afterward.

## Test after deployment

Set local shell variables (do not paste secrets into source files):

```bash
export REVOX_URL="https://YOUR-RENDER-SERVICE.onrender.com"
export REVOX_KEY="YOUR_REVOX_API_KEY"
curl "$REVOX_URL/health"
curl -X POST "$REVOX_URL/api/voice-clones" \
  -H "x-api-key: $REVOX_KEY" \
  -F "name=Deployment test" \
  -F "files=@./sample.mp3" \
  -F "description=Temporary test voice" \
  -F "remove_background_noise=false" \
  -F 'labels={"language":"en"}' \
  -F "consent_accepted=true" \
  -F "consent_version=v1" \
  -F "consent_timestamp=2026-07-20T12:00:00Z" \
  -F "voice_owner_name=Authorized Owner" \
  -F "company_id=company_test" \
  -F "user_id=user_test"
```

Copy `voice_id` from the response:

```bash
curl -H "x-api-key: $REVOX_KEY" "$REVOX_URL/api/voice-clones/VOICE_ID"
curl -X PATCH -H "x-api-key: $REVOX_KEY" \
  -F "name=Renamed deployment test" \
  "$REVOX_URL/api/voice-clones/VOICE_ID"
curl -X DELETE -H "x-api-key: $REVOX_KEY" \
  "$REVOX_URL/api/voice-clones/VOICE_ID"
```

Delete deployment test voices to avoid retaining unnecessary cloned voice data.

## Folder structure

```text
revox-voice-clone-api/
├── .env.example
├── .gitignore
├── README.md
├── package.json
├── render.yaml
├── tsconfig.json
├── src/
│   ├── app.ts
│   ├── config.ts
│   ├── elevenlabs.ts
│   ├── server.ts
│   ├── types.ts
│   └── validation.ts
└── test/
    └── app.test.ts
```

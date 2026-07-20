import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import type { Config } from "../src/config.js";
import type { VoiceProvider } from "../src/types.js";

const config: Config = {
  NODE_ENV: "test",
  ELEVENLABS_API_KEY: "elevenlabs-test-key",
  REVOX_API_KEY: "revox-test-key-long-enough",
  PORT: 3000,
  ALLOWED_ORIGINS: "*",
  MAX_UPLOAD_MB: 25
};

function fixture() {
  let createInput: Parameters<VoiceProvider["create"]>[0] | undefined;
  const provider: VoiceProvider = {
    async create(input) {
      createInput = input;
      return { voiceId: "voice_123", requiresVerification: false };
    },
    async get(voiceId) { return { voiceId, name: "Test voice" }; },
    async update(voiceId, input) { return { voiceId, ...input }; },
    async delete() { return { status: "ok" }; }
  };
  return { app: createApp(config, provider), getCreateInput: () => createInput };
}

test("rejects unauthenticated API calls", async () => {
  const { app } = fixture();
  await request(app).get("/api/voice-clones/voice_123").expect(401);
});

test("creates a clone and keeps Revox metadata out of the provider request", async () => {
  const { app, getCreateInput } = fixture();
  const response = await request(app)
    .post("/api/voice-clones")
    .set("x-api-key", config.REVOX_API_KEY)
    .field("name", "Demo")
    .field("description", "A demo voice")
    .field("remove_background_noise", "true")
    .field("labels", JSON.stringify({ language: "en" }))
    .field("consent_accepted", "true")
    .field("consent_version", "v1")
    .field("consent_timestamp", "2026-07-20T12:00:00Z")
    .field("voice_owner_name", "Ada Lovelace")
    .field("company_id", "company_1")
    .field("user_id", "user_1")
    .attach("files", Buffer.from("audio"), { filename: "sample.mp3", contentType: "audio/mpeg" })
    .expect(201);

  assert.equal(response.body.voice_id, "voice_123");
  assert.equal(response.body.revox_metadata.user_id, "user_1");
  const input = getCreateInput();
  assert.equal(input?.removeBackgroundNoise, true);
  assert.deepEqual(input?.labels, { language: "en" });
  assert.equal("consent_accepted" in (input ?? {}), false);
});

test("requires affirmative consent", async () => {
  const { app } = fixture();
  await request(app)
    .post("/api/voice-clones")
    .set("x-api-key", config.REVOX_API_KEY)
    .field("name", "Demo")
    .field("consent_accepted", "false")
    .field("consent_version", "v1")
    .field("consent_timestamp", "2026-07-20T12:00:00Z")
    .field("voice_owner_name", "Ada")
    .field("company_id", "company_1")
    .field("user_id", "user_1")
    .attach("files", Buffer.from("audio"), "sample.mp3")
    .expect(400);
});

test("edits through the provider and returns delete status", async () => {
  const { app } = fixture();
  await request(app)
    .patch("/api/voice-clones/voice_123")
    .set("x-api-key", config.REVOX_API_KEY)
    .field("name", "Renamed")
    .expect(200)
    .expect(({ body }) => assert.equal(body.name, "Renamed"));
  await request(app)
    .delete("/api/voice-clones/voice_123")
    .set("x-api-key", config.REVOX_API_KEY)
    .expect(200, { status: "ok" });
});


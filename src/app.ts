import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import multer from "multer";
import { ZodError } from "zod";
import type { Config } from "./config.js";
import type { VoiceProvider } from "./types.js";
import { parseCreate, parseEdit } from "./validation.js";

const voiceIdPattern = /^[A-Za-z0-9_-]{1,128}$/;

export function createApp(config: Config, provider: VoiceProvider) {
  const app = express();
  const origins = config.ALLOWED_ORIGINS.split(",").map((value) => value.trim());
  app.disable("x-powered-by");
  app.use(cors({ origin: origins.includes("*") ? true : origins }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_request, response) => response.json({ status: "ok" }));

  app.use("/api", (request, response, next) => {
    const supplied = request.header("x-api-key");
    if (supplied !== config.REVOX_API_KEY) {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }
    next();
  });

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.MAX_UPLOAD_MB * 1024 * 1024, files: 10 }
  });

  app.post("/api/voice-clones", upload.array("files", 10), async (request, response) => {
    const files = (request.files ?? []) as Express.Multer.File[];
    if (files.length === 0) {
      response.status(400).json({ error: "At least one audio file is required in files" });
      return;
    }
    const parsed = parseCreate(request.body);
    const voice = await provider.create({ ...parsed.elevenLabs, files });
    response.status(201).json({
      voice_id: voice.voiceId,
      requires_verification: voice.requiresVerification,
      revox_metadata: parsed.revoxMetadata
    });
  });

  app.get("/api/voice-clones/:voiceId", async (request, response) => {
    const voiceId = request.params.voiceId;
    if (typeof voiceId !== "string" || !voiceIdPattern.test(voiceId)) {
      response.status(400).json({ error: "Invalid voiceId" });
      return;
    }
    response.json(await provider.get(voiceId));
  });

  app.patch("/api/voice-clones/:voiceId", upload.array("files", 10), async (request, response) => {
    const voiceId = request.params.voiceId;
    if (typeof voiceId !== "string" || !voiceIdPattern.test(voiceId)) {
      response.status(400).json({ error: "Invalid voiceId" });
      return;
    }
    const files = (request.files ?? []) as Express.Multer.File[];
    const input = parseEdit(request.body);
    const result = await provider.update(voiceId, {
      ...input,
      ...(files.length > 0 && { files })
    });
    response.json(result);
  });

  app.delete("/api/voice-clones/:voiceId", async (request, response) => {
    const voiceId = request.params.voiceId;
    if (typeof voiceId !== "string" || !voiceIdPattern.test(voiceId)) {
      response.status(400).json({ error: "Invalid voiceId" });
      return;
    }
    response.json(await provider.delete(voiceId));
  });

  app.use((_request, response) => response.status(404).json({ error: "Not found" }));

  const errors: ErrorRequestHandler = (error, _request, response, _next) => {
    console.error(error);
    if (error instanceof ZodError) {
      response.status(400).json({ error: "Validation failed", details: error.issues });
      return;
    }
    if (error instanceof multer.MulterError) {
      response.status(413).json({ error: error.message, code: error.code });
      return;
    }
    if (error instanceof Error && (/must be|labels/.test(error.message))) {
      response.status(400).json({ error: error.message });
      return;
    }
    const status = typeof error?.statusCode === "number" ? error.statusCode : 502;
    response.status(status).json({ error: "ElevenLabs request failed" });
  };
  app.use(errors);
  return app;
}

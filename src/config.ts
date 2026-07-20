import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  ELEVENLABS_API_KEY: z.string().min(1),
  REVOX_API_KEY: z.string().min(16),
  PORT: z.coerce.number().int().positive().default(3000),
  ALLOWED_ORIGINS: z.string().default("*"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(25)
});

export type Config = z.infer<typeof schema>;

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): Config {
  return schema.parse(environment);
}


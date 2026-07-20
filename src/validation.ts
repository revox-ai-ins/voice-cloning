import { z } from "zod";
import type { Labels } from "./types.js";

const createFields = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(1000).optional(),
  remove_background_noise: z.string().optional(),
  labels: z.string().optional(),
  consent_accepted: z.string(),
  consent_version: z.string().trim().min(1),
  consent_timestamp: z.string().datetime({ offset: true }),
  voice_owner_name: z.string().trim().min(1),
  company_id: z.string().trim().min(1),
  user_id: z.string().trim().min(1)
});

const editFields = createFields.pick({
  name: true,
  description: true,
  remove_background_noise: true,
  labels: true
});

function booleanValue(value: string | undefined, field: string): boolean | undefined {
  if (value === undefined || value === "") return undefined;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${field} must be true or false`);
}

function labelsValue(value: string | undefined): Labels | undefined {
  if (value === undefined || value === "") return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("labels must be a JSON object containing string values");
  }
  return z.record(z.string(), z.string()).parse(parsed);
}

export function parseCreate(body: unknown) {
  const data = createFields.parse(body);
  const consentAccepted = booleanValue(data.consent_accepted, "consent_accepted");
  if (consentAccepted !== true) throw new Error("consent_accepted must be true");
  return {
    elevenLabs: {
      name: data.name,
      ...(data.description !== undefined && { description: data.description }),
      ...(booleanValue(data.remove_background_noise, "remove_background_noise") !== undefined && {
        removeBackgroundNoise: booleanValue(data.remove_background_noise, "remove_background_noise")
      }),
      ...(labelsValue(data.labels) !== undefined && { labels: labelsValue(data.labels) })
    },
    revoxMetadata: {
      consent_accepted: true,
      consent_version: data.consent_version,
      consent_timestamp: data.consent_timestamp,
      voice_owner_name: data.voice_owner_name,
      company_id: data.company_id,
      user_id: data.user_id
    }
  };
}

export function parseEdit(body: unknown) {
  const data = editFields.parse(body);
  const removeBackgroundNoise = booleanValue(data.remove_background_noise, "remove_background_noise");
  const labels = labelsValue(data.labels);
  return {
    name: data.name,
    ...(data.description !== undefined && { description: data.description }),
    ...(removeBackgroundNoise !== undefined && { removeBackgroundNoise }),
    ...(labels !== undefined && { labels })
  };
}


import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import type { VoiceFile, VoiceProvider } from "./types.js";

function uploadable(file: VoiceFile) {
  return {
    data: file.buffer,
    filename: file.originalname,
    contentType: file.mimetype,
    contentLength: file.size
  };
}

export function createElevenLabsProvider(apiKey: string): VoiceProvider {
  const elevenlabs = new ElevenLabsClient({ apiKey });

  return {
    async create(input) {
      const voice = await elevenlabs.voices.ivc.create({
        name: input.name,
        files: input.files.map(uploadable),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.removeBackgroundNoise !== undefined && {
          removeBackgroundNoise: input.removeBackgroundNoise
        }),
        ...(input.labels !== undefined && { labels: input.labels })
      });
      return {
        voiceId: voice.voiceId,
        requiresVerification: voice.requiresVerification
      };
    },
    get(voiceId) {
      return elevenlabs.voices.get(voiceId);
    },
    update(voiceId, input) {
      return elevenlabs.voices.update(voiceId, {
        name: input.name,
        ...(input.files !== undefined && { files: input.files.map(uploadable) }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.removeBackgroundNoise !== undefined && {
          removeBackgroundNoise: input.removeBackgroundNoise
        }),
        ...(input.labels !== undefined && { labels: input.labels })
      });
    },
    delete(voiceId) {
      return elevenlabs.voices.delete(voiceId);
    }
  };
}


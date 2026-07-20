export type Labels = Record<string, string>;

export interface VoiceFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export interface VoiceProvider {
  create(input: {
    name: string;
    files: VoiceFile[];
    description?: string;
    removeBackgroundNoise?: boolean;
    labels?: Labels;
  }): Promise<{ voiceId: string; requiresVerification: boolean }>;
  get(voiceId: string): Promise<unknown>;
  update(voiceId: string, input: {
    name: string;
    files?: VoiceFile[];
    description?: string;
    removeBackgroundNoise?: boolean;
    labels?: Labels;
  }): Promise<unknown>;
  delete(voiceId: string): Promise<{ status: string }>;
}


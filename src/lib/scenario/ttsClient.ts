import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

const VOICE_MALE = "de-DE-ConradNeural";
const VOICE_FEMALE = "de-DE-KatjaNeural";
const DEFAULT_VOICE = VOICE_MALE;

export interface TTSResult {
  audioPath: string;
  audioFileRef: string;
}

/**
 * Pure TypeScript TTS helper.
 * On modern cloud environments (e.g. Vercel) and browsers, speech synthesis
 * is handled natively by the client via Web Speech API (window.speechSynthesis)
 * for German ("de-DE"), avoiding any external Python CLI dependency.
 */
export async function generateTTSAudio(text: string, speed: number = 1.0): Promise<TTSResult> {
  const AUDIO_DIR = join(process.cwd(), "public", "audio");

  try {
    if (!existsSync(AUDIO_DIR)) {
      mkdirSync(AUDIO_DIR, { recursive: true });
    }
  } catch (e) {
    // Ignore filesystem write errors in read-only serverless environments
  }

  // Return empty audio file reference; client components (DeliveryState)
  // handle real-time neural German speech synthesis natively via Web Speech API.
  return { audioPath: "", audioFileRef: "" };
}
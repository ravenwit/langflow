const DEEPSEEK_URL = process.env.DEEPSEEK_API_URL || "https://api.deepseek.com/chat/completions";
const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY || "";
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";

const GEMINI_BASE_URL = process.env.GEMINI_API_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";
const GEMINI_KEY = process.env.GEMINI_API_KEY || "";

export type LLMProviderType = "gemini" | "deepseek" | "openai";

export interface LLMConfig {
  provider: LLMProviderType;
  apiKey: string;
  model?: string;
}

export function normalizeGeminiModel(model?: string): string {
  if (!model) return "gemini-2.5-flash";
  const cleaned = model.replace(/^models\//, "").trim();
  return cleaned || "gemini-2.5-flash";
}

export class LLMClient {
  private provider: LLMProviderType;
  private apiKey: string;
  private model: string;

  constructor(config: LLMConfig) {
    this.provider = config.provider || "gemini";
    this.apiKey = config.apiKey || (this.provider === "gemini" ? GEMINI_KEY : DEEPSEEK_KEY);
    if (this.provider === "gemini") {
      this.model = normalizeGeminiModel(config.model || GEMINI_MODEL);
    } else {
      this.model = config.model || DEEPSEEK_MODEL;
    }
  }

  async generateScenario(prompt: string, expectJson: boolean = true): Promise<string> {
    let raw: string;
    if (this.provider === "gemini") {
      raw = await this.callGemini(prompt, expectJson);
    } else {
      raw = await this.callDeepSeek(prompt);
    }
    return expectJson ? LLMClient.cleanJsonContent(raw) : raw.trim();
  }

  async testConnection(): Promise<{ ok: boolean; message: string; latencyMs: number }> {
    const start = Date.now();
    try {
      if (!this.apiKey) {
        return { ok: false, message: "API key is missing", latencyMs: 0 };
      }
      const ping = await this.generateScenario("Respond with short JSON: {\"status\":\"ok\"}", true);
      const latencyMs = Date.now() - start;
      if (ping && (ping.includes("ok") || ping.includes("status"))) {
        return { ok: true, message: `Connected successfully (${this.provider} / ${this.model})`, latencyMs };
      }
      return { ok: true, message: `Received response in ${latencyMs}ms`, latencyMs };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      return { ok: false, message: err?.message || String(err), latencyMs };
    }
  }

  public static cleanJsonContent(raw: string): string {
    if (!raw) return "";
    let cleaned = raw.trim();
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    }
    // Handle leading or trailing non-json text if model added commentary
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    const firstBracket = cleaned.indexOf("[");
    const lastBracket = cleaned.lastIndexOf("]");

    if (firstBrace !== -1 && lastBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      return cleaned.substring(firstBrace, lastBrace + 1);
    }
    if (firstBracket !== -1 && lastBracket !== -1) {
      return cleaned.substring(firstBracket, lastBracket + 1);
    }
    return cleaned;
  }

  private async callDeepSeek(prompt: string): Promise<string> {
    const response = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: "user", content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`DeepSeek API error ${response.status}: ${errorText}`);
    }

    const data = await response.json() as { choices?: { message: { content: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("DeepSeek returned empty content");
    }
    return content;
  }

  private async callGemini(prompt: string, expectJson: boolean = true, retryWithFallback: boolean = true): Promise<string> {
    const cleanModel = normalizeGeminiModel(this.model);
    const url = `${GEMINI_BASE_URL}/${cleanModel}:generateContent?key=${this.apiKey}`;
    const generationConfig: Record<string, any> = {
      temperature: 0.7,
      maxOutputTokens: 4096,
    };
    if (expectJson) {
      generationConfig.responseMimeType = "application/json";
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      // Handle 429 rate limit or quota exceeded
      if (response.status === 429 && retryWithFallback && cleanModel !== "gemini-2.5-flash-lite") {
        console.warn(`Gemini 429 quota reached on ${cleanModel}. Retrying with lightweight free-tier gemini-2.5-flash-lite...`);
        this.model = "gemini-2.5-flash-lite";
        return this.callGemini(prompt, expectJson, false);
      }
      throw new Error(`Gemini API error ${response.status}: ${errorText}`);
    }

    const data = await response.json() as { candidates?: { content: { parts: { text: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Gemini returned empty content");
    }
    return text;
  }
}
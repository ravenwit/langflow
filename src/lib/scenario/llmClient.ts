const DEEPSEEK_URL = process.env.DEEPSEEK_API_URL || "https://api.deepseek.com/chat/completions";
const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY || "";
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";

const GEMINI_BASE_URL = process.env.GEMINI_API_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";
const GEMINI_KEY = process.env.GEMINI_API_KEY || "";

const MISTRAL_API_URL = process.env.MISTRAL_API_URL || "https://api.mistral.ai/v1/chat/completions";
const MISTRAL_MODELS_URL = process.env.MISTRAL_MODELS_URL || "https://api.mistral.ai/v1/models";
const MISTRAL_KEY = process.env.MISTRAL_API_KEY || "";
const MISTRAL_MODEL = process.env.MISTRAL_MODEL || "mistral-small-latest";

const GROQ_API_URL = process.env.GROQ_API_URL || "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS_URL = process.env.GROQ_MODELS_URL || "https://api.groq.com/openai/v1/models";
const GROQ_KEY = process.env.GROQ_API_KEY || "";
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

const OPENAI_API_URL = process.env.OPENAI_API_URL || "https://api.openai.com/v1/chat/completions";
const OPENAI_MODELS_URL = process.env.OPENAI_MODELS_URL || "https://api.openai.com/v1/models";
const OPENAI_KEY = process.env.OPENAI_API_KEY || "";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

export type LLMProviderType = "gemini" | "deepseek" | "mistral" | "groq" | "openai";

export interface LLMConfig {
  provider: LLMProviderType;
  apiKey: string;
  model?: string;
}

export interface ModelDescriptor {
  id: string;
  name: string;
  description?: string;
  recommended?: boolean;
}

export function detectProviderFromKey(apiKey: string): LLMProviderType | null {
  const trimmed = (apiKey || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("AIzaSy") || trimmed.startsWith("AIza")) {
    return "gemini";
  }
  if (trimmed.startsWith("gsk_")) {
    return "groq";
  }
  if (trimmed.startsWith("sk-proj-")) {
    return "openai";
  }
  return null;
}

export function normalizeGeminiModel(model?: string): string {
  if (!model) return "gemini-2.0-flash";
  let cleaned = model.replace(/^models\//, "").trim();
  if (cleaned === "gemini-2.5-flash" || cleaned === "gemini-2.5-flash-lite") {
    cleaned = cleaned === "gemini-2.5-flash-lite" ? "gemini-2.0-flash-lite" : "gemini-2.0-flash";
  }
  return cleaned || "gemini-2.0-flash";
}

export function getDefaultModelForProvider(provider: LLMProviderType): string {
  switch (provider) {
    case "mistral":
      return MISTRAL_MODEL;
    case "groq":
      return GROQ_MODEL;
    case "gemini":
      return normalizeGeminiModel(GEMINI_MODEL);
    case "deepseek":
      return DEEPSEEK_MODEL;
    case "openai":
      return OPENAI_MODEL;
    default:
      return "mistral-small-latest";
  }
}

export function getDefaultEnvLLMConfig(): LLMConfig {
  const envProvider = process.env.LLM_PROVIDER as LLMProviderType | undefined;

  if (envProvider) {
    let key = "";
    if (envProvider === "mistral") key = MISTRAL_KEY;
    else if (envProvider === "groq") key = GROQ_KEY;
    else if (envProvider === "gemini") key = GEMINI_KEY;
    else if (envProvider === "deepseek") key = DEEPSEEK_KEY;
    else if (envProvider === "openai") key = OPENAI_KEY;

    return {
      provider: envProvider,
      apiKey: key,
      model: getDefaultModelForProvider(envProvider),
    };
  }

  // Auto-detect based on configured keys with fallback priority
  if (MISTRAL_KEY) {
    return { provider: "mistral", apiKey: MISTRAL_KEY, model: MISTRAL_MODEL };
  }
  if (GROQ_KEY) {
    return { provider: "groq", apiKey: GROQ_KEY, model: GROQ_MODEL };
  }
  if (GEMINI_KEY) {
    return { provider: "gemini", apiKey: GEMINI_KEY, model: normalizeGeminiModel(GEMINI_MODEL) };
  }
  if (DEEPSEEK_KEY) {
    return { provider: "deepseek", apiKey: DEEPSEEK_KEY, model: DEEPSEEK_MODEL };
  }
  if (OPENAI_KEY) {
    return { provider: "openai", apiKey: OPENAI_KEY, model: OPENAI_MODEL };
  }

  return {
    provider: "mistral",
    apiKey: "",
    model: "mistral-small-latest",
  };
}

export const CURATED_MODELS: Record<LLMProviderType, ModelDescriptor[]> = {
  mistral: [
    { id: "mistral-small-latest", name: "Mistral Small (Latest)", description: "High speed, cost-effective, ideal for German dialogue & grammar", recommended: true },
    { id: "mistral-large-latest", name: "Mistral Large (Latest)", description: "Frontier reasoning & nuanced European linguistic precision", recommended: true },
    { id: "open-mistral-nemo", name: "Mistral NeMo 12B", description: "Fast 12B multilingual model with strong German fluency" },
    { id: "open-mistral-7b", name: "Mistral 7B", description: "Lightweight foundational open model" },
    { id: "codestral-latest", name: "Codestral (Latest)", description: "Specialized for structured syntax & code analysis" },
    { id: "ministral-8b-latest", name: "Ministral 8B", description: "Ultra-compact edge-ready model" },
  ],
  groq: [
    { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B Versatile", description: "Flagship open weights on LPUs, ultra-fast generation", recommended: true },
    { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B Instant", description: "Extreme low-latency (<200ms) for real-time speech evaluation", recommended: true },
    { id: "llama-3.1-70b-versatile", name: "Llama 3.1 70B Versatile", description: "High-capacity multilingual German instruction tuning" },
    { id: "mixtral-8x7b-32768", name: "Mixtral 8x7B MoE", description: "32k context MoE architecture with great German support" },
    { id: "gemma2-9b-it", name: "Gemma 2 9B IT", description: "Google compact instruction-tuned model" },
  ],
  gemini: [
    { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", description: "Fast, intelligent multimodal model with high free quota", recommended: true },
    { id: "gemini-2.0-flash-lite", name: "Gemini 2.0 Flash Lite", description: "Ultra high throughput and lower latency", recommended: true },
    { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash", description: "High-speed 1M token context window", recommended: true },
    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", description: "Complex reasoning and deep linguistic nuance" },
  ],
  deepseek: [
    { id: "deepseek-chat", name: "DeepSeek V3 Chat", description: "Economical high-performance conversational LLM", recommended: true },
    { id: "deepseek-reasoner", name: "DeepSeek R1 Reasoner", description: "Deep chain-of-thought linguistic deconstruction" },
  ],
  openai: [
    { id: "gpt-4o-mini", name: "GPT-4o Mini", description: "Fast, lightweight multimodal model", recommended: true },
    { id: "gpt-4o", name: "GPT-4o", description: "Omni flagship model with high German accuracy", recommended: true },
    { id: "o3-mini", name: "o3-mini", description: "Specialized low-latency reasoning model" },
  ],
};

export async function fetchAvailableModels(
  provider: LLMProviderType,
  apiKeyOverride?: string
): Promise<{ models: ModelDescriptor[]; source: "live" | "curated"; error?: string }> {
  let key = apiKeyOverride?.trim();

  if (!key) {
    if (provider === "mistral") key = MISTRAL_KEY;
    else if (provider === "groq") key = GROQ_KEY;
    else if (provider === "gemini") key = GEMINI_KEY;
    else if (provider === "deepseek") key = DEEPSEEK_KEY;
    else if (provider === "openai") key = OPENAI_KEY;
  }

  const fallback = CURATED_MODELS[provider] || CURATED_MODELS.mistral;

  if (!key) {
    return { models: fallback, source: "curated" };
  }

  try {
    if (provider === "mistral") {
      const res = await fetch(MISTRAL_MODELS_URL, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        return { models: fallback, source: "curated", error: `HTTP ${res.status}: ${res.statusText}` };
      }
      const data = (await res.json()) as { data?: Array<{ id: string; name?: string; description?: string; capabilities?: { completion_chat?: boolean } }> };
      const rawList = data.data || [];
      const chatModels = rawList.filter((m) => 
        (m.capabilities?.completion_chat === true || (m.capabilities?.completion_chat === undefined && !m.id.includes("ocr") && !m.id.includes("embed") && !m.id.includes("transcribe") && !m.id.includes("tts") && !m.id.includes("voxtral")))
      );

      const mapped: ModelDescriptor[] = chatModels.map((m) => {
        const isRec = m.id.includes("small-latest") || m.id.includes("large-latest");
        return {
          id: m.id,
          name: m.name || m.id,
          description: m.description || (isRec ? "Recommended for German instruction" : undefined),
          recommended: isRec,
        };
      });

      // Sort recommended to the top
      mapped.sort((a, b) => (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0));

      return {
        models: mapped.length > 0 ? mapped : fallback,
        source: mapped.length > 0 ? "live" : "curated",
      };
    }

    if (provider === "groq") {
      const res = await fetch(GROQ_MODELS_URL, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        return { models: fallback, source: "curated", error: `HTTP ${res.status}: ${res.statusText}` };
      }
      const data = (await res.json()) as { data?: Array<{ id: string; active?: boolean }> };
      const rawList = data.data || [];
      const activeModels = rawList.filter((m) => m.active !== false && !m.id.includes("whisper") && !m.id.includes("tts") && !m.id.includes("guard"));

      const mapped: ModelDescriptor[] = activeModels.map((m) => {
        const isRec = m.id.includes("llama-3.3-70b") || m.id.includes("llama-3.1-8b-instant");
        return {
          id: m.id,
          name: m.id,
          description: isRec ? "High performance Groq LPU engine" : undefined,
          recommended: isRec,
        };
      });

      mapped.sort((a, b) => (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0));

      return {
        models: mapped.length > 0 ? mapped : fallback,
        source: mapped.length > 0 ? "live" : "curated",
      };
    }

    if (provider === "gemini") {
      const url = `${GEMINI_BASE_URL}?key=${key}`;
      const res = await fetch(url);
      if (!res.ok) {
        return { models: fallback, source: "curated", error: `HTTP ${res.status}: ${res.statusText}` };
      }
      const data = (await res.json()) as { models?: Array<{ name: string; displayName?: string; description?: string; supportedGenerationMethods?: string[] }> };
      const rawList = data.models || [];
      const textModels = rawList.filter((m) => m.supportedGenerationMethods?.includes("generateContent") && !m.name.includes("embedding") && !m.name.includes("aqa"));

      const mapped: ModelDescriptor[] = textModels.map((m) => {
        const cleanId = normalizeGeminiModel(m.name);
        const isRec = cleanId.includes("2.0-flash") || cleanId.includes("1.5-flash");
        return {
          id: cleanId,
          name: m.displayName || cleanId,
          description: m.description || (isRec ? "Recommended for German scenarios" : undefined),
          recommended: isRec,
        };
      });

      mapped.sort((a, b) => (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0));

      return {
        models: mapped.length > 0 ? mapped : fallback,
        source: mapped.length > 0 ? "live" : "curated",
      };
    }

    if (provider === "openai") {
      const res = await fetch(OPENAI_MODELS_URL, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        return { models: fallback, source: "curated", error: `HTTP ${res.status}: ${res.statusText}` };
      }
      const data = (await res.json()) as { data?: Array<{ id: string }> };
      const rawList = data.data || [];
      const chatModels = rawList.filter((m) => (m.id.startsWith("gpt-") || m.id.startsWith("o1") || m.id.startsWith("o3")) && !m.id.includes("audio") && !m.id.includes("realtime") && !m.id.includes("search"));

      const mapped: ModelDescriptor[] = chatModels.map((m) => {
        const isRec = m.id === "gpt-4o-mini" || m.id === "gpt-4o";
        return {
          id: m.id,
          name: m.id,
          recommended: isRec,
        };
      });

      mapped.sort((a, b) => (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0));

      return {
        models: mapped.length > 0 ? mapped : fallback,
        source: mapped.length > 0 ? "live" : "curated",
      };
    }

    return { models: fallback, source: "curated" };
  } catch (err: any) {
    return { models: fallback, source: "curated", error: err?.message || String(err) };
  }
}

export class LLMClient {
  private provider: LLMProviderType;
  private apiKey: string;
  private model: string;

  constructor(config: LLMConfig) {
    this.provider = config.provider || "mistral";

    if (config.apiKey) {
      this.apiKey = config.apiKey;
    } else {
      if (this.provider === "mistral") this.apiKey = MISTRAL_KEY;
      else if (this.provider === "groq") this.apiKey = GROQ_KEY;
      else if (this.provider === "gemini") this.apiKey = GEMINI_KEY;
      else if (this.provider === "deepseek") this.apiKey = DEEPSEEK_KEY;
      else if (this.provider === "openai") this.apiKey = OPENAI_KEY;
      else this.apiKey = "";
    }

    if (this.provider === "gemini") {
      this.model = normalizeGeminiModel(config.model || GEMINI_MODEL);
    } else {
      this.model = config.model || getDefaultModelForProvider(this.provider);
    }
  }

  async generateScenario(prompt: string, expectJson: boolean = true): Promise<string> {
    let raw: string;
    if (this.provider === "mistral") {
      raw = await this.callMistral(prompt, expectJson);
    } else if (this.provider === "groq") {
      raw = await this.callGroq(prompt, expectJson);
    } else if (this.provider === "gemini") {
      raw = await this.callGemini(prompt, expectJson);
    } else if (this.provider === "openai") {
      raw = await this.callOpenAI(prompt, expectJson);
    } else {
      raw = await this.callDeepSeek(prompt, expectJson);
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
      const latencyMs = Math.max(1, Date.now() - start);
      if (ping && (ping.includes("ok") || ping.includes("status"))) {
        return { ok: true, message: `Connected successfully (${this.provider} / ${this.model})`, latencyMs };
      }
      return { ok: true, message: `Received response in ${latencyMs}ms`, latencyMs };
    } catch (err: any) {
      const latencyMs = Math.max(1, Date.now() - start);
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
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    } else if (firstBracket !== -1 && lastBracket !== -1) {
      cleaned = cleaned.substring(firstBracket, lastBracket + 1);
    }
    // Remove trailing commas before object or array closers
    cleaned = cleaned.replace(/(?:,\s*)+([}\]])/g, "$1");
    return cleaned;
  }

  private async callMistral(prompt: string, expectJson: boolean = true): Promise<string> {
    const payload: Record<string, any> = {
      model: this.model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 8192,
    };

    if (expectJson) {
      payload.response_format = { type: "json_object" };
    }

    const response = await fetch(MISTRAL_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Mistral AI API error ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as { choices?: { message: { content: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Mistral AI returned empty content");
    }
    return content;
  }

  private async callGroq(prompt: string, expectJson: boolean = true): Promise<string> {
    const payload: Record<string, any> = {
      model: this.model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 8192,
    };

    if (expectJson) {
      payload.response_format = { type: "json_object" };
    }

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Groq API error ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as { choices?: { message: { content: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Groq returned empty content");
    }
    return content;
  }

  private async callOpenAI(prompt: string, expectJson: boolean = true): Promise<string> {
    const isReasoning = this.model.startsWith("o1") || this.model.startsWith("o3");
    const payload: Record<string, any> = {
      model: this.model,
      messages: [{ role: "user", content: prompt }],
    };

    if (!isReasoning) {
      payload.temperature = 0.7;
    }

    if (expectJson && !isReasoning) {
      payload.response_format = { type: "json_object" };
    }

    const response = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API error ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as { choices?: { message: { content: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("OpenAI returned empty content");
    }
    return content;
  }

  private async callDeepSeek(prompt: string, expectJson: boolean = true): Promise<string> {
    const isReasoner = this.model === "deepseek-reasoner";
    const payload: Record<string, any> = {
      model: this.model,
      messages: [{ role: "user", content: prompt }],
    };

    if (!isReasoner) {
      payload.temperature = 0.7;
      payload.max_tokens = 8192;
      if (expectJson) {
        payload.response_format = { type: "json_object" };
      }
    }

    const response = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`DeepSeek API error ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as { choices?: { message: { content: string } }[] };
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
      if (response.status === 429 && retryWithFallback && cleanModel !== "gemini-2.0-flash-lite" && cleanModel !== "gemini-1.5-flash") {
        console.warn(`Gemini 429 quota reached on ${cleanModel}. Retrying with lightweight free-tier gemini-2.0-flash-lite...`);
        this.model = "gemini-2.0-flash-lite";
        return this.callGemini(prompt, expectJson, false);
      }
      throw new Error(`Gemini API error ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as { candidates?: { content: { parts: { text: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Gemini returned empty content");
    }
    return text;
  }
}
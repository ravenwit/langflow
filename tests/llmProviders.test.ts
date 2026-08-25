import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  LLMClient,
  fetchAvailableModels,
  getDefaultModelForProvider,
  getDefaultEnvLLMConfig,
  CURATED_MODELS,
  normalizeGeminiModel,
  LLMProviderType,
} from "@/lib/scenario/llmClient";

describe("LLM Providers & Architecture", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe("Provider Defaults & Model Resolvers", () => {
    it("returns correct default models for all 5 providers", () => {
      expect(getDefaultModelForProvider("mistral")).toBe("mistral-small-latest");
      expect(getDefaultModelForProvider("groq")).toBe("llama-3.3-70b-versatile");
      expect(getDefaultModelForProvider("gemini")).toBe("gemini-2.5-flash");
      expect(getDefaultModelForProvider("deepseek")).toBe("deepseek-chat");
      expect(getDefaultModelForProvider("openai")).toBe("gpt-4o-mini");
    });

    it("normalizes Gemini model identifiers", () => {
      expect(normalizeGeminiModel("models/gemini-2.5-flash")).toBe("gemini-2.5-flash");
      expect(normalizeGeminiModel("gemini-1.5-flash")).toBe("gemini-1.5-flash");
      expect(normalizeGeminiModel(undefined)).toBe("gemini-2.5-flash");
    });

    it("extracts environment configuration safely", () => {
      const config = getDefaultEnvLLMConfig();
      expect(config).toBeDefined();
      expect(["mistral", "groq", "gemini", "deepseek", "openai"]).toContain(config.provider);
      expect(typeof config.apiKey).toBe("string");
    });
  });

  describe("JSON Content Sanitizer (cleanJsonContent)", () => {
    it("strips standard markdown code fences", () => {
      const input = "```json\n{\"scenario_id\": \"test-1\"}\n```";
      expect(LLMClient.cleanJsonContent(input)).toBe("{\"scenario_id\": \"test-1\"}");
    });

    it("handles commentary before and after JSON object", () => {
      const input = "Here is your German scenario:\n{\"speaker\": \"AI_AGENT\", \"text_de\": \"Guten Tag\"}\nHope that helps!";
      expect(LLMClient.cleanJsonContent(input)).toBe("{\"speaker\": \"AI_AGENT\", \"text_de\": \"Guten Tag\"}");
    });

    it("handles JSON arrays with outer commentary", () => {
      const input = "Result:\n[{\"error_type\": \"CASE\"}]\nDone.";
      expect(LLMClient.cleanJsonContent(input)).toBe("[{\"error_type\": \"CASE\"}]");
    });

    it("returns empty string when input is empty or null", () => {
      expect(LLMClient.cleanJsonContent("")).toBe("");
      expect(LLMClient.cleanJsonContent(null as any)).toBe("");
    });
  });

  describe("Mistral AI Integration", () => {
    it("calls Mistral chat completion with JSON mode and returns parsed output", async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                scenario_id: "mistral-sc-1",
                domain_tag: "science",
                difficulty_level: "A2",
                dialogue_turns: [],
              }),
            },
          },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const client = new LLMClient({
        provider: "mistral",
        apiKey: "mock-mistral-key",
        model: "mistral-small-latest",
      });

      const result = await client.generateScenario("Generate A2 scenario", true);
      const parsed = JSON.parse(result);

      expect(parsed.scenario_id).toBe("mistral-sc-1");
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("api.mistral.ai/v1/chat/completions"),
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer mock-mistral-key",
            "Content-Type": "application/json",
          }),
          body: expect.stringContaining('"type":"json_object"'),
        })
      );
    });

    it("handles Mistral API HTTP errors cleanly", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => "Unauthorized: Invalid API Key",
      });

      const client = new LLMClient({
        provider: "mistral",
        apiKey: "bad-key",
      });

      await expect(client.generateScenario("Hello", true)).rejects.toThrow("Mistral AI API error 401");
    });
  });

  describe("Groq LPU Integration", () => {
    it("calls Groq endpoint with JSON response format and returns output", async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                status: "success",
                grammar_evaluation: "correct",
              }),
            },
          },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const client = new LLMClient({
        provider: "groq",
        apiKey: "mock-groq-key",
        model: "llama-3.3-70b-versatile",
      });

      const result = await client.generateScenario("Evaluate grammar", true);
      const parsed = JSON.parse(result);

      expect(parsed.status).toBe("success");
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("api.groq.com/openai/v1/chat/completions"),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: "Bearer mock-groq-key",
          }),
        })
      );
    });

    it("handles Groq API errors cleanly", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        text: async () => "Rate limit exceeded",
      });

      const client = new LLMClient({
        provider: "groq",
        apiKey: "mock-key",
      });

      await expect(client.generateScenario("Hello")).rejects.toThrow("Groq API error 429");
    });
  });

  describe("Dynamic Model Auto-Discovery (fetchAvailableModels)", () => {
    it("returns curated models when no API key is provided", async () => {
      const res = await fetchAvailableModels("mistral", "");
      expect(res.source).toBe("curated");
      expect(res.models.length).toBeGreaterThan(0);
      expect(res.models.some((m) => m.id === "mistral-small-latest")).toBe(true);
    });

    it("fetches live models from Mistral API when key is provided", async () => {
      const mockModelsData = {
        data: [
          { id: "mistral-small-latest", name: "Mistral Small", capabilities: { completion_chat: true } },
          { id: "mistral-large-latest", name: "Mistral Large", capabilities: { completion_chat: true } },
          { id: "mistral-embed", name: "Embed", capabilities: { completion_chat: false } },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockModelsData,
      });

      const res = await fetchAvailableModels("mistral", "valid-key");
      expect(res.source).toBe("live");
      expect(res.models.length).toBe(2);
      expect(res.models.map((m) => m.id)).toEqual(["mistral-small-latest", "mistral-large-latest"]);
    });

    it("fetches live models from Groq API when key is provided", async () => {
      const mockGroqData = {
        data: [
          { id: "llama-3.3-70b-versatile", active: true },
          { id: "llama-3.1-8b-instant", active: true },
          { id: "whisper-large-v3", active: true },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockGroqData,
      });

      const res = await fetchAvailableModels("groq", "gsk_test");
      expect(res.source).toBe("live");
      expect(res.models.some((m) => m.id === "llama-3.3-70b-versatile")).toBe(true);
      expect(res.models.some((m) => m.id === "whisper-large-v3")).toBe(false); // filtered non-chat
    });

    it("falls back gracefully to curated catalog when API call fails", async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error("Network offline"));

      const res = await fetchAvailableModels("groq", "gsk_test");
      expect(res.source).toBe("curated");
      expect(res.models.length).toBe(CURATED_MODELS.groq.length);
      expect(res.error).toBeDefined();
    });
  });

  describe("Connection Testing (testConnection)", () => {
    it("reports missing key immediately with ok=false and 0ms latency", async () => {
      const client = new LLMClient({ provider: "mistral", apiKey: "" });
      const test = await client.testConnection();
      expect(test.ok).toBe(false);
      expect(test.message).toContain("API key is missing");
      expect(test.latencyMs).toBe(0);
    });

    it("measures latency and reports success on valid ping response", async () => {
      global.fetch = vi.fn().mockImplementation(async () => {
        return {
          ok: true,
          json: async () => ({
            choices: [{ message: { content: '{"status":"ok"}' } }],
          }),
        };
      });

      const client = new LLMClient({ provider: "mistral", apiKey: "valid-key" });
      const test = await client.testConnection();
      expect(test.ok).toBe(true);
      expect(test.latencyMs).toBeGreaterThanOrEqual(1);
      expect(test.message).toContain("Connected successfully");
    });
  });

  describe("Mathematical Sanity Check & Precision", () => {
    it("ensures latency calculations are strictly non-negative integers", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"status":"ok"}' } }],
        }),
      });

      const client = new LLMClient({ provider: "groq", apiKey: "test" });
      const result = await client.testConnection();
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(result.latencyMs)).toBe(true);
    });
  });
});

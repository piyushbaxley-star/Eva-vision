import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const imageBetaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    timeout: 300_000,
    headers: { "User-Agent": "aistudio-build" },
  },
});

const ALLOWED_ASPECT_RATIOS = new Set(["1:1", "3:4", "4:3", "16:9", "9:16"]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/layers/generate", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        return res.status(403).json({
          error:
            "A paid Gemini API key is required for Nano Banana 3 layered SVG generation. Please configure GEMINI_API_KEY in Settings > Secrets.",
          code: "PAID_KEY_REQUIRED",
        });
      }

      const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
      const rawAspectRatio = typeof req.body?.aspectRatio === "string" ? req.body.aspectRatio.trim() : "3:4";

      if (rawPrompt.length < 4 || rawPrompt.length > 600) {
        return res.status(400).json({
          error: "Please enter a graphic description between 4 and 600 characters.",
          code: "INVALID_PROMPT",
        });
      }

      const aspectRatio = ALLOWED_ASPECT_RATIOS.has(rawAspectRatio) ? rawAspectRatio : "3:4";

      const interaction = await imageBetaAi.interactions.create({
        model: "gemini-nano-banana-3",
        input: `Minimalist artisanal coffee roastery packaging sleeve emblem and label artwork with clean separated SVG groups and legible typography: ${rawPrompt}`,
        generation_config: {
          image_config: { task: "svg_layering" },
          thinking_level: "medium",
        },
        response_format: {
          type: "image",
          aspect_ratio: aspectRatio as "1:1" | "3:4" | "4:3" | "16:9" | "9:16",
        },
        store: false,
      });

      let svgContent: string | null = null;
      let previewPngDataUrl: string | null = null;

      for (const step of interaction.steps ?? []) {
        if (step.type === "model_output") {
          for (const block of step.content ?? []) {
            if (block.type === "image" && block.data) {
              if (block.mime_type === "image/svg+xml") {
                svgContent = Buffer.from(block.data, "base64").toString("utf-8");
              } else if (!previewPngDataUrl) {
                const mime = block.mime_type || "image/png";
                previewPngDataUrl = `data:${mime};base64,${block.data}`;
              }
            }
          }
        }
      }

      if (!svgContent) {
        return res.status(502).json({
          error: "Layered SVG output was not returned by Nano Banana 3 for this prompt.",
          code: "NO_SVG_RETURNED",
        });
      }

      return res.json({
        svg: svgContent,
        previewPngDataUrl,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate layered SVG.";
      const status =
        typeof (err as { status?: number })?.status === "number"
          ? (err as { status: number }).status
          : 500;
      const friendlyMessage =
        status === 403 || status === 429 || message.includes("PERMISSION_DENIED") || message.includes("RESOURCE_EXHAUSTED")
          ? "Nano Banana 3 requires a billing-enabled paid API key. Please check your key in Settings > Secrets."
          : message;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: friendlyMessage,
        code: "GENAI_ERROR",
      });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

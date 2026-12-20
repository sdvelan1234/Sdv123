import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function getErrorInfo(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const rawMessage = anyErr?.message || String(err || 'Unknown server error');
  const status =
    typeof anyErr?.status === 'number' && anyErr.status >= 400 && anyErr.status < 600
      ? anyErr.status
      : typeof anyErr?.code === 'number' && anyErr.code >= 400 && anyErr.code < 600
        ? anyErr.code
        : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message:
        'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.',
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY|API key|permission|unauthorized|invalid/i.test(rawMessage)
  ) {
    return {
      status: status === 500 ? 403 : status,
      message: `API authentication failed (${rawMessage}). Please verify GEMINI_API_KEY in Settings > Secrets.`,
    };
  }
  return { status, message: rawMessage };
}

function extractInteractionText(interaction: unknown): string {
  const obj = interaction as {
    output_text?: string;
    outputs?: Array<{ text?: string; content?: Array<{ text?: string }> }>;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
  };
  if (typeof obj?.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj?.steps)) {
    const parts: string[] = [];
    for (const step of obj.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (typeof block?.text === 'string') parts.push(block.text);
        }
      }
    }
    if (parts.length > 0) return parts.join('\n').trim();
  }
  if (Array.isArray(obj?.outputs)) {
    const parts: string[] = [];
    for (const out of obj.outputs) {
      if (typeof out?.text === 'string') parts.push(out.text);
      if (Array.isArray(out?.content)) {
        for (const c of out.content) {
          if (typeof c?.text === 'string') parts.push(c.text);
        }
      }
    }
    if (parts.length > 0) return parts.join('\n').trim();
  }
  return '';
}

function extractSvgBlock(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:svg|xml)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('<svg');
  const end = candidate.lastIndexOf('</svg>');
  if (start === -1 || end === -1 || end <= start) {
    return '';
  }
  return candidate.slice(start, end + '</svg>'.length);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Bilingual AI synthesis / search overview / article summarizer / Q&A
  app.post('/api/gemini/ask', async (req: Request, res: Response) => {
    try {
      const { prompt, context, lang = 'ta', mode = 'overview' } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const targetLang = lang === 'en' ? 'English' : 'Tamil (தமிழ்)';
      const systemMap: Record<string, string> = {
        overview: `You are a concise bilingual knowledge assistant inside Thedal search. Answer clearly in ${targetLang}. Structure with a direct opening answer (2-3 sentences), followed by 3-5 short key bullet points if helpful. Rely on verified facts from the provided context when present. Avoid markdown tables or excessive formatting.`,
        summary: `Summarize the provided article cleanly in ${targetLang}. Give a crisp 2-sentence overview followed by 3-4 key takeaways as bullet points.`,
        followup: `Answer the user's follow-up question clearly and concisely in ${targetLang}, grounded in the provided topic context.`,
        translate: `Translate accurately into ${targetLang}. Preserve meaning, numbers, and names. Output only the translation.`,
      };

      const systemInstruction = systemMap[mode] || systemMap.overview;
      const safeContext = typeof context === 'string' ? context.slice(0, 6000) : '';
      const fullInput = safeContext
        ? `${systemInstruction}\n\nUser query:\n${prompt.trim().slice(0, 2000)}\n\nReference context:\n${safeContext}`
        : `${systemInstruction}\n\nUser query:\n${prompt.trim().slice(0, 2000)}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: fullInput,
        store: false,
      });

      const text = extractInteractionText(interaction);
      if (!text) {
        res.status(502).json({ error: 'No response text was returned.' });
        return;
      }

      res.json({ text });
    } catch (err) {
      const info = getErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // Multimodal camera / image identification
  app.post('/api/gemini/vision', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, question, lang = 'ta' } = req.body ?? {};
      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid image format. Expected base64 data URL.' });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      const targetLang = lang === 'en' ? 'English' : 'Tamil (தமிழ்)';
      const userPrompt =
        typeof question === 'string' && question.trim()
          ? question.trim().slice(0, 500)
          : `Identify the main object, text, plant, dish, or concept in this image.`;

      const instruction = `You are a visual search assistant. Respond strictly in JSON with two string fields:
"query": a concise 1-4 word search keyword (in ${lang === 'en' ? 'English' : 'Tamil or English'}) suitable for looking up this item,
"explanation": a helpful 2-4 sentence description in ${targetLang}. If there is visible text or a math problem in the image, transcribe and solve/explain it.
Task: ${userPrompt}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          { type: 'text', text: instruction },
          { type: 'image', data: base64Data, mime_type: mimeType },
        ],
        store: false,
      });

      const raw = extractInteractionText(interaction);
      if (!raw) {
        res.status(502).json({ error: 'No visual analysis returned.' });
        return;
      }

      let query = '';
      let explanation = raw;
      try {
        const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
        const parsed = JSON.parse(cleaned);
        if (typeof parsed.query === 'string') query = parsed.query.trim();
        if (typeof parsed.explanation === 'string') explanation = parsed.explanation.trim();
      } catch {
        // Fallback: keep raw explanation and derive short keyword
        query = raw.split(/[.,\n]/)[0].split(/\s+/).slice(0, 3).join(' ');
      }

      res.json({ query, explanation });
    } catch (err) {
      const info = getErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // Editable SVG Layered Graphic generator using gemini-helium
  app.post('/api/layers/generate', async (req: Request, res: Response) => {
    try {
      const { prompt, style = 'infographic', lang = 'ta', aspectRatio = '16:9' } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const dims: Record<string, { w: number; h: number }> = {
        '16:9': { w: 960, h: 540 },
        '4:3': { w: 800, h: 600 },
        '1:1': { w: 720, h: 720 },
        '3:4': { w: 600, h: 800 },
      };
      const { w, h } = dims[aspectRatio] || dims['16:9'];
      const textLang = lang === 'en' ? 'English' : 'Tamil (தமிழ்)';

      const svgPrompt = `You are a master vector graphic designer. Create a crisp, balanced, publication-quality layered SVG illustration for the request below.

Strict technical requirements:
1. Return ONLY a single valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"> ... </svg> document. No prose before or after.
2. Organize every major visual part into its own top-level named <g id="layer-..." data-label="..."> group (aim for 5 to 8 well-named logical layers: e.g., background, decorative-shapes, main-visual, icons-or-connectors, headline-text, body-labels, badge-or-footer).
3. Use clean flat/editorial vector geometry (<rect>, <circle>, <ellipse>, <path>, <polygon>, <line>, <polyline>, <linearGradient>). NO <script>, NO <foreignObject>, NO external href/images, NO inline event handlers.
4. Ensure all <text> elements use font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif", stay generously padded inside the viewBox (${w}x${h}) without clipping or overlapping, and have high contrast against their background.
5. Write visible labels and headlines in ${textLang}.
6. Visual style: ${style}. Cohesive palette, refined proportions, crisp typography, no cluttered borders.

User request: ${prompt.trim().slice(0, 800)}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: svgPrompt,
        store: false,
      });

      const raw = extractInteractionText(interaction);
      const svg = extractSvgBlock(raw);
      if (!svg) {
        res.status(502).json({
          error: 'Could not extract a valid layered SVG from the response. Try simplifying your prompt.',
        });
        return;
      }

      res.json({ svg, width: w, height: h });
    } catch (err) {
      const info = getErrorInfo(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  if (isProd) {
    const distPath = path.resolve(__dirname);
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Thedal server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

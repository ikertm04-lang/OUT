import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en el entorno del servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: 22000,
    },
  });
}

function parseGeminiError(err: unknown): { status: number; message: string } {
  const raw = err as {
    status?: number;
    statusCode?: number;
    message?: string;
    data$?: { error?: { code?: number; message?: string; status?: string } };
  };

  const code =
    raw?.status ??
    raw?.statusCode ??
    raw?.data$?.error?.code ??
    500;
  const detail =
    raw?.data$?.error?.message ??
    raw?.message ??
    'Error desconocido al conectar con el servicio de IA.';

  if (code === 429 || detail.includes('429') || detail.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Límite temporal de consultas alcanzado. Espera unos segundos e inténtalo de nuevo.',
    };
  }
  if (code === 503 || detail.includes('503') || detail.includes('high demand')) {
    return {
      status: 503,
      message: 'El modelo está con alta demanda en este momento. Inténtalo de nuevo en unos segundos.',
    };
  }
  if (code === 403 || code === 401 || detail.includes('API_KEY')) {
    return {
      status: 403,
      message: 'Revisa tu clave de API en Settings > Secrets para usar las funciones de IA.',
    };
  }
  return {
    status: code >= 400 && code < 600 ? code : 500,
    message: detail.slice(0, 220),
  };
}

async function runWithModelFallback<T>(
  runner: (model: string) => Promise<T>,
  models: string[] = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']
): Promise<T> {
  let lastError: unknown;
  for (const model of models) {
    try {
      return await runner(model);
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiError(err);
      console.warn(`[OUT Gemini] model=${model} status=${parsed.status}: ${parsed.message}`);
      if (parsed.status !== 503 && parsed.status !== 429) {
        throw err;
      }
    }
  }
  throw lastError;
}

function weatherCodeToSpanish(code: number): { label: string; condition: 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' } {
  if (code === 0) return { label: 'Despejado', condition: 'clear' };
  if (code >= 1 && code <= 3) return { label: 'Parcialmente nublado', condition: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Niebla', condition: 'cloudy' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Lluvia / Llovizna', condition: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Nieve / Frío intenso', condition: 'snow' };
  if (code >= 95) return { label: 'Tormenta', condition: 'storm' };
  return { label: 'Variable', condition: 'cloudy' };
}

// 1. Live Weather & Geocoding via Open-Meteo (free, no key needed)
app.get('/api/weather', async (req, res) => {
  try {
    let lat = Number(req.query.lat);
    let lon = Number(req.query.lon);
    let city = typeof req.query.city === 'string' ? req.query.city.trim() : '';

    if (city && (Number.isNaN(lat) || Number.isNaN(lon) || req.query.resolveCity === 'true')) {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=es&format=json`;
      const geoResp = await fetch(geoUrl);
      if (geoResp.ok) {
        const geoData = (await geoResp.json()) as {
          results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
        };
        if (geoData.results && geoData.results.length > 0) {
          const hit = geoData.results[0];
          lat = hit.latitude;
          lon = hit.longitude;
          city = hit.country ? `${hit.name}, ${hit.country}` : hit.name;
        }
      }
    }

    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      lat = 19.4326;
      lon = -99.1332;
      if (!city) city = 'Ciudad de México';
    }

    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
      `&hourly=precipitation_probability` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&forecast_days=1`;

    const weatherResp = await fetch(forecastUrl);
    if (!weatherResp.ok) {
      throw new Error(`Error al consultar clima (${weatherResp.status})`);
    }
    const data = (await weatherResp.json()) as {
      current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
      };
      hourly?: {
        precipitation_probability?: number[];
      };
    };

    const tempC = Math.round(data.current?.temperature_2m ?? 20);
    const feelsLikeC = Math.round(data.current?.apparent_temperature ?? tempC);
    const tempMaxC = Math.round(data.daily?.temperature_2m_max?.[0] ?? tempC + 3);
    const tempMinC = Math.round(data.daily?.temperature_2m_min?.[0] ?? tempC - 4);
    const rainProb = Math.round(
      data.daily?.precipitation_probability_max?.[0] ??
        Math.max(...(data.hourly?.precipitation_probability?.slice(0, 14) ?? [0]))
    );
    const windKmh = Math.round(data.current?.wind_speed_10m ?? 10);
    const code = data.current?.weather_code ?? 1;
    const mapped = weatherCodeToSpanish(code);

    res.json({
      city: city || 'Ubicación actual',
      lat,
      lon,
      tempC,
      feelsLikeC,
      tempMinC,
      tempMaxC,
      rainProbability: rainProb,
      windKmh,
      label: mapped.label,
      condition: mapped.condition,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'No se pudo obtener el clima en vivo.';
    console.warn('[OUT Weather]', msg);
    res.status(502).json({ error: msg });
  }
});

// 2. Analyze Front (+ optional Back) Garment Photo via Gemini Vision
app.post('/api/garment/analyze', async (req, res) => {
  try {
    const body = req.body as {
      frontImageBase64?: string;
      frontMimeType?: string;
      backImageBase64?: string;
      backMimeType?: string;
    };

    if (!body.frontImageBase64 || !body.frontMimeType) {
      res.status(400).json({ error: 'Se requiere la foto frontal de la prenda.' });
      return;
    }

    const ai = getGeminiClient();
    const inputContent: Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    > = [
      {
        type: 'image',
        mime_type: body.frontMimeType,
        data: body.frontImageBase64,
      },
    ];

    if (body.backImageBase64 && body.backMimeType) {
      inputContent.push({
        type: 'image',
        mime_type: body.backMimeType,
        data: body.backImageBase64,
      });
    }

    inputContent.push({
      type: 'text',
      text:
        'Analiza esta prenda de vestir en español (primera imagen: frente; segunda imagen si existe: espalda/atrás). ' +
        'Identifica nombre natural y específico, categoría exacta, subcategoría, color principal y su código hex aproximado, ' +
        'etiquetas de estilo (máx 4), para qué clima sirve, rango de temperatura cómodo en °C (tempMinC y tempMaxC), ' +
        'si resiste lluvia ligera (rainSafe), nivel de formalidad, textura/material aparente (fabricFeel), ' +
        'una breve nota de estilista (notes, máximo 160 caracteres) y el bounding box normalizado 0-1000 [ymin, xmin, ymax, xmax] de la prenda en la imagen frontal (frontBbox) y trasera (backBbox si hay segunda imagen).',
    });

    const interaction = await runWithModelFallback((model) =>
      ai.interactions.create({
        model,
        input: inputContent,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              category: {
                type: 'string',
                enum: ['top', 'bottom', 'outerwear', 'footwear', 'onepiece', 'accessory'],
              },
              subCategory: { type: 'string' },
              primaryColor: { type: 'string' },
              primaryColorHex: { type: 'string' },
              styles: { type: 'array', items: { type: 'string' } },
              weatherSuitability: {
                type: 'string',
                enum: ['cold', 'mild', 'warm', 'all-season'],
              },
              tempMinC: { type: 'number' },
              tempMaxC: { type: 'number' },
              rainSafe: { type: 'boolean' },
              formality: {
                type: 'string',
                enum: ['casual', 'smart-casual', 'formal', 'sport'],
              },
              fabricFeel: { type: 'string' },
              notes: { type: 'string' },
              frontBbox: { type: 'array', items: { type: 'number' } },
              backBbox: { type: 'array', items: { type: 'number' } },
            },
            required: [
              'name',
              'category',
              'subCategory',
              'primaryColor',
              'primaryColorHex',
              'styles',
              'weatherSuitability',
              'tempMinC',
              'tempMaxC',
              'rainSafe',
              'formality',
              'fabricFeel',
              'notes',
              'frontBbox',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text || '{}');
    res.json(parsed);
  } catch (err) {
    const parsed = parseGeminiError(err);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

// 3. Daily Fashion Trends (Google Search Grounded: Pinterest + Editorial Fashion Sites)
app.post('/api/trends/daily', async (req, res) => {
  try {
    const body = req.body as { weatherLabel?: string; tempC?: number; city?: string };
    const ai = getGeminiClient();

    const today = new Date().toISOString().slice(0, 10);
    const weatherContext = body.tempC !== undefined ? `${body.tempC}°C (${body.weatherLabel ?? 'templado'})` : 'clima templado';

    const interaction = await runWithModelFallback((model) =>
      ai.interactions.create({
        model,
        input:
          `Busca en internet tendencias actuales de moda y street style para hoy (${today}), incluyendo pines populares de Pinterest, Vogue, GQ y revistas de moda actuales, adaptadas a ${weatherContext} en ${body.city || 'ciudad'}. ` +
          `Devuelve primero un bloque JSON válido rodeado de \`\`\`json y \`\`\` con esta estructura exacta: ` +
          `{"headline": "...", "trends": [{"title": "...", "aesthetic": "...", "keyPieces": ["...", "..."], "whyNow": "..."}]} (4 tendencias concretas). ` +
          `Todo el texto debe estar en español natural y directo.`,
        tools: [{ type: 'google_search' }],
        store: false,
      })
    );

    const sourcesMap = new Map<string, { url: string; title: string }>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !sourcesMap.has(ann.url)) {
                sourcesMap.set(ann.url, {
                  url: ann.url,
                  title: ann.title || new URL(ann.url).hostname.replace('www.', ''),
                });
              }
            }
          }
        }
      }
    }

    const rawText = interaction.output_text || '';
    let parsedTrends: {
      headline?: string;
      trends?: Array<{ title: string; aesthetic: string; keyPieces: string[]; whyNow: string }>;
    } = {};

    const jsonMatch = rawText.match(/```json\s*([\s\S]*?)```/i) || rawText.match(/\{[\s\S]*"trends"[\s\S]*\}/);
    if (jsonMatch) {
      try {
        parsedTrends = JSON.parse(jsonMatch[1] ?? jsonMatch[0]);
      } catch {
        // Fallback below if model returned prose
      }
    }

    res.json({
      date: today,
      headline: parsedTrends.headline || 'Tendencias actuales de calle y pasarela',
      trends:
        Array.isArray(parsedTrends.trends) && parsedTrends.trends.length > 0
          ? parsedTrends.trends.slice(0, 4)
          : [
              {
                title: 'Siluetas limpias y capas estructuradas',
                aesthetic: 'Minimalismo editorial',
                keyPieces: ['Blazer amplio', 'Denim recto', 'Mocasines'],
                whyNow: rawText.slice(0, 220) || 'Combinaciones prácticas con proporciones relajadas.',
              },
            ],
      sources: Array.from(sourcesMap.values()).slice(0, 6),
    });
  } catch (err) {
    const parsed = parseGeminiError(err);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

// 4. Analyze Whole Closet -> Style DNA + Wardrobe Gaps ("Qué me falta")
app.post('/api/style/profile', async (req, res) => {
  try {
    const body = req.body as {
      closetItems?: Array<{
        id: string;
        name: string;
        category: string;
        subCategory: string;
        primaryColor: string;
        primaryColorHex: string;
        styles: string[];
        weatherSuitability: string;
        formality: string;
        fabricFeel: string;
      }>;
    };

    const items = body.closetItems ?? [];
    if (items.length === 0) {
      res.status(400).json({ error: 'Agrega al menos una prenda a tu clóset para analizar tu estilo.' });
      return;
    }

    const ai = getGeminiClient();
    const compactCloset = items.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      subCategory: i.subCategory,
      color: i.primaryColor,
      hex: i.primaryColorHex,
      styles: i.styles,
      weather: i.weatherSuitability,
      formality: i.formality,
      fabric: i.fabricFeel,
    }));

    const interaction = await runWithModelFallback((model) =>
      ai.interactions.create({
        model,
        input:
          `Eres el estilista personal de OUT. Analiza TODO este clóset real del usuario y responde en español: \n` +
          `${JSON.stringify(compactCloset)}\n\n` +
          `Define: 1) archetypeTitle (título editorial de su estilo personal), 2) summary (análisis claro de cómo se viste y qué siluetas/colores favorecen sus combinaciones), ` +
          `3) dominantPalette (3-5 colores predominantes con name y hex), 4) bestCombinations (3 fórmulas concretas con title y formula usando sus prendas reales), ` +
          `5) wardrobeGaps (3 prendas específicas que le faltan para multiplicar combinaciones, cada una con item, reason, priority "alta"|"media", unlocksCount número aproximado de nuevos outfits).`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              archetypeTitle: { type: 'string' },
              summary: { type: 'string' },
              dominantPalette: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    hex: { type: 'string' },
                  },
                  required: ['name', 'hex'],
                },
              },
              bestCombinations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    formula: { type: 'string' },
                  },
                  required: ['title', 'formula'],
                },
              },
              wardrobeGaps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    item: { type: 'string' },
                    reason: { type: 'string' },
                    priority: { type: 'string', enum: ['alta', 'media'] },
                    unlocksCount: { type: 'number' },
                  },
                  required: ['item', 'reason', 'priority', 'unlocksCount'],
                },
              },
            },
            required: ['archetypeTitle', 'summary', 'dominantPalette', 'bestCombinations', 'wardrobeGaps'],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text || '{}');
    res.json(parsed);
  } catch (err) {
    const parsed = parseGeminiError(err);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

// 5. Generate 3 Daily or Occasion Outfits Strictly from User's Closet
app.post('/api/outfits/generate', async (req, res) => {
  try {
    const body = req.body as {
      closetItems?: Array<{
        id: string;
        name: string;
        category: string;
        subCategory: string;
        primaryColor: string;
        styles: string[];
        weatherSuitability: string;
        tempMinC: number;
        tempMaxC: number;
        rainSafe: boolean;
        formality: string;
        fabricFeel: string;
        wearCount?: number;
        lastWornAt?: string;
      }>;
      weather?: {
        tempC: number;
        feelsLikeC: number;
        tempMinC: number;
        tempMaxC: number;
        rainProbability: number;
        label: string;
        city: string;
      };
      trends?: Array<{ title: string; aesthetic: string; keyPieces: string[] }>;
      occasion?: string;
      recentItemCombinations?: string[][];
      styleSummary?: string;
    };

    const closetItems = body.closetItems ?? [];
    if (closetItems.length < 2) {
      res.status(400).json({ error: 'Necesitas al menos 2 prendas en tu clóset para armar outfits.' });
      return;
    }

    const validIds = new Set(closetItems.map((c) => c.id));
    const ai = getGeminiClient();

    const prompt =
      `Eres el estilista integrado de OUT. Arma EXACTAMENTE 3 outfits distintos para hoy usando ÚNICAMENTE prendas existentes en el clóset del usuario (usando sus "id" exactos). ` +
      `REGLA CRÍTICA: Jamás inventes IDs ni prendas externas. Cada outfit debe incluir entre 2 y 5 itemIds reales del clóset (idealmente prenda superior + inferior o pieza única + calzado + abrigo si el clima lo pide).\n\n` +
      `Clima hoy: ${JSON.stringify(body.weather ?? { tempC: 18, rainProbability: 10, label: 'Templado' })}\n` +
      `Ocasión / Plan: ${body.occasion || 'Día normal (trabajo, calle, café)'}\n` +
      `Tendencias del día: ${JSON.stringify(body.trends ?? [])}\n` +
      `Estilo del usuario: ${body.styleSummary || 'Versátil y práctico'}\n` +
      `Combinaciones usadas recientemente (EVITA repetirlas exactamente): ${JSON.stringify(body.recentItemCombinations ?? [])}\n\n` +
      `Clóset disponible:\n${JSON.stringify(closetItems)}\n\n` +
      `Responde en español con 3 opciones bien diferenciadas (ej. una más relajada, una más pulida o con capas, una alineada a tendencia o al plan).`;

    const interaction = await runWithModelFallback((model) =>
      ai.interactions.create({
        model,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              outfits: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    vibe: { type: 'string' },
                    itemIds: { type: 'array', items: { type: 'string' } },
                    whyItWorks: { type: 'string' },
                    stylingTip: { type: 'string' },
                    weatherMatchNote: { type: 'string' },
                  },
                  required: ['title', 'vibe', 'itemIds', 'whyItWorks', 'stylingTip', 'weatherMatchNote'],
                },
              },
            },
            required: ['outfits'],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text || '{"outfits":[]}') as {
      outfits?: Array<{
        title: string;
        vibe: string;
        itemIds: string[];
        whyItWorks: string;
        stylingTip: string;
        weatherMatchNote: string;
      }>;
    };

    const sanitized = (parsed.outfits ?? [])
      .map((o) => ({
        ...o,
        itemIds: Array.from(new Set((o.itemIds ?? []).filter((id) => validIds.has(id)))),
      }))
      .filter((o) => o.itemIds.length > 0)
      .slice(0, 3);

    res.json({ outfits: sanitized });
  } catch (err) {
    const parsed = parseGeminiError(err);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`OUT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

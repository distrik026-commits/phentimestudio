import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'phentime-store.json');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const PHENTIME_COMPLIANCE_RULES = `
ATURAN WAJIB PHENTIME AI CONTENT STUDIO:
- Gunakan Bahasa Indonesia yang profesional, elegan, lugas, dan ramah untuk tim konten jam tangan PHENTIME.
- JP dan SW adalah kategori internal kualitas produk PHENTIME, BUKAN bukti negara asal atau sertifikasi resmi produk. Jangan mengklaim "made in Japan", "Swiss made", atau sertifikasi teknis tanpa bukti tertulis dari pengguna.
- Hindari klaim teknis tanpa bukti (misalnya ketahanan air spesifik, material safir/titanium, atau garansi pabrik jika tidak disebutkan oleh pengguna).
- Jangan pernah menjanjikan video pasti viral atau pasti masuk FYP. Fokus pada kualitas hook 0-3 detik, retensi penonton, kejelasan visual, dan relevansi audiens.
- Jangan mengarang isi video atau percakapan yang tidak terlihat/terdeteksi pada frame atau konteks yang diberikan.
`.trim();

function ensureStoreFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readPersistedStore(): Record<string, unknown> | null {
  try {
    ensureStoreFile();
    if (!fs.existsSync(STORE_PATH)) return null;
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (err) {
    console.error('Failed to read store file:', err);
    return null;
  }
}

function writePersistedStore(data: Record<string, unknown>) {
  ensureStoreFile();
  const safePath = path.resolve(STORE_PATH);
  if (!safePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  const tmpPath = safePath + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, safePath);
}

function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; statusCode?: number; message?: string; error?: { message?: string; code?: number } };
  const rawMessage = e?.error?.message || e?.message || 'Terjadi kesalahan saat menghubungi layanan Gemini.';
  const status = e?.status || e?.statusCode || e?.error?.code || 500;

  if (rawMessage.includes('API_KEY_INVALID') || status === 400 && rawMessage.toLowerCase().includes('api key')) {
    return { status: 400, message: 'API key Gemini tidak valid. Periksa pengaturan di panel Settings > Secrets.' };
  }
  if (rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    return { status: 403, message: 'Akses Gemini ditolak. Pastikan API key sudah aktif di panel Settings > Secrets.' };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return { status: 429, message: 'Kuota Gemini sedang penuh. Tunggu beberapa saat atau coba lagi nanti.' };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

function extractSourcesFromInteraction(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              try {
                const parsed = new URL(ann.url);
                if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                  seen.add(ann.url);
                  sources.push({ url: ann.url, title: ann.title });
                }
              } catch {
                // skip invalid URLs
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

function sanitizeJsonText(raw?: string): string {
  if (!raw) return '{}';
  const fenced = raw.match(/```json\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return trimmed;
  const objMatch = trimmed.match(/(\{[\s\S]*\})/);
  return objMatch?.[1] || '{}';
}

function safeModel(requested?: unknown): 'gemini-helium' | 'gemini-3.5-flash-lite' {
  if (requested === 'gemini-3.5-flash-lite') return 'gemini-3.5-flash-lite';
  return 'gemini-helium';
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const e = err as { status?: number; statusCode?: number; message?: string; error?: { code?: number; message?: string } };
      const status = e?.status || e?.statusCode || e?.error?.code || 0;
      const msg = String(e?.error?.message || e?.message || '');
      const isTransient = status === 429 || status === 503 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('UNAVAILABLE');
      if (!isTransient || attempt >= maxRetries) throw err;
      attempt += 1;
      await new Promise((r) => setTimeout(r, 900 * Math.pow(2, attempt - 1)));
    }
  }
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '18mb' }));

  // --- Studio Health & Capabilities (never exposes API key) ---
  app.get('/api/status', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: isGeminiConfigured(),
      availableModels: ['gemini-helium', 'gemini-3.5-flash-lite'],
      searchGroundingEnabled: isGeminiConfigured(),
      storageMode: 'server-json-and-indexeddb',
      directPublishEnabled: false,
    });
  });

  // --- Persistent Store Endpoints ---
  app.get('/api/store', (_req, res) => {
    const data = readPersistedStore();
    res.json({ data });
  });

  app.put('/api/store', (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        res.status(400).json({ error: 'Format data penyimpanan tidak valid.' });
        return;
      }
      if (!Array.isArray(payload.projects)) {
        res.status(400).json({ error: 'Daftar project tidak valid.' });
        return;
      }
      writePersistedStore(payload);
      res.json({ ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      console.error('Store save failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan data studio ke server.' });
    }
  });

  // --- Real Gemini Video Frame Analyzer ---
  app.post('/api/ai/analyze', async (req, res) => {
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia di panel Settings > Secrets.',
      });
      return;
    }

    try {
      const {
        productName = 'Produk Jam Tangan',
        qualityTier = 'Umum',
        videoSource = 'Video lainnya',
        durationSec = 0,
        notes = '',
        transcriptHint = '',
        frames = [],
      } = req.body ?? {};

      const validFrames: Array<{ timestampSec: number; dataUrl: string }> = Array.isArray(frames)
        ? frames
            .filter(
              (f: unknown): f is { timestampSec: number; dataUrl: string } =>
                Boolean(f) &&
                typeof f === 'object' &&
                typeof (f as { timestampSec?: unknown }).timestampSec === 'number' &&
                typeof (f as { dataUrl?: unknown }).dataUrl === 'string' &&
                (f as { dataUrl: string }).dataUrl.startsWith('data:image/')
            )
            .slice(0, 12)
        : [];

      const safeDuration = Math.max(0, Number(durationSec) || 0);
      const frameDescriptions = validFrames.map((f) => `${f.timestampSec.toFixed(1)}s`).join(', ');

      const inputBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      for (const frame of validFrames) {
        const match = frame.dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (match) {
          inputBlocks.push({
            type: 'text',
            text: `Frame pada detik ${frame.timestampSec.toFixed(1)}s:`,
          });
          inputBlocks.push({
            type: 'image',
            mime_type: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
            data: match[2],
          });
        }
      }

      const instructionText = `
Analisis video berikut untuk PHENTIME AI Content Studio.
Informasi dari pengguna:
- Nama produk: ${String(productName).slice(0, 120)}
- Kategori internal: ${String(qualityTier).slice(0, 20)}
- Sumber video: ${String(videoSource).slice(0, 60)}
- Durasi total video: ${safeDuration > 0 ? `${safeDuration.toFixed(1)} detik` : 'Tidak diketahui'}
- Catatan tambahan pengguna: ${String(notes || '-').slice(0, 600)}
- Transkrip/ringkasan audio yang diberikan pengguna: ${String(transcriptHint || 'Tidak tersedia (hanya analisis visual frame)').slice(0, 1200)}
- Timestamp frame yang dikirim: ${frameDescriptions || 'Tidak ada frame visual yang dikirim'}

Tugas:
1. Analisis HANYA apa yang benar-benar terlihat di frame atau disebutkan pengguna. JANGAN mengarang dialog, harga, merek, atau fitur teknis yang tidak terdeteksi.
2. Jika hanya frame visual yang tersedia tanpa transkrip audio, nyatakan keterbatasan tersebut di field limitationsNote dan keyConversations.
3. Rekomendasikan 2-4 potongan momen terbaik dengan timestamp startSec dan endSec yang berada di dalam rentang 0 sampai ${Math.max(safeDuration, 30).toFixed(1)} detik.
4. Buat 3 alternatif hook 0-3 detik dalam Bahasa Indonesia yang elegan tanpa menjanjikan viral/FYP.
5. Jelaskan alasan pemilihan momen secara objektif berdasarkan komposisi visual, kejelasan produk, atau konteks yang tersedia.
      `.trim();

      inputBlocks.push({ type: 'text', text: instructionText });

      const interaction = await callGeminiWithRetry(() => ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: PHENTIME_COMPLIANCE_RULES,
        input: inputBlocks,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              detectedMoments: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    startSec: { type: 'number' },
                    endSec: { type: 'number' },
                    momentType: { type: 'string' },
                    reason: { type: 'string' },
                    transcriptSnippet: { type: 'string' },
                    confidenceNote: { type: 'string' },
                  },
                  required: ['title', 'startSec', 'endSec', 'momentType', 'reason', 'transcriptSnippet', 'confidenceNote'],
                },
              },
              keyConversations: { type: 'array', items: { type: 'string' } },
              productAppearances: { type: 'array', items: { type: 'string' } },
              recommendedDurationSec: { type: 'number' },
              hookAlternatives: { type: 'array', items: { type: 'string' } },
              selectionReasoning: { type: 'string' },
              limitationsNote: { type: 'string' },
            },
            required: [
              'summary',
              'detectedMoments',
              'keyConversations',
              'productAppearances',
              'recommendedDurationSec',
              'hookAlternatives',
              'selectionReasoning',
              'limitationsNote',
            ],
          },
        },
      }));

      const parsed = JSON.parse(sanitizeJsonText(interaction.output_text));
      const maxDur = safeDuration > 0 ? safeDuration : 60;
      const moments = Array.isArray(parsed.detectedMoments)
        ? parsed.detectedMoments.map((m: Record<string, unknown>, idx: number) => {
            const start = Math.max(0, Math.min(maxDur - 1, Number(m.startSec) || 0));
            const end = Math.max(start + 1, Math.min(maxDur, Number(m.endSec) || start + 8));
            return {
              id: `moment-${Date.now()}-${idx}`,
              title: String(m.title || `Momen ${idx + 1}`),
              startSec: Number(start.toFixed(1)),
              endSec: Number(end.toFixed(1)),
              durationSec: Number((end - start).toFixed(1)),
              momentType: String(m.momentType || 'Sorotan Visual'),
              reason: String(m.reason || ''),
              transcriptSnippet: String(m.transcriptSnippet || 'Tidak ada transkrip terdeteksi.'),
              confidenceNote: String(m.confidenceNote || 'Berdasarkan frame visual'),
            };
          })
        : [];

      res.json({
        analyzedAt: new Date().toISOString(),
        modelUsed: 'gemini-helium',
        frameCountAnalyzed: validFrames.length,
        summary: String(parsed.summary || ''),
        detectedMoments: moments,
        keyConversations: Array.isArray(parsed.keyConversations) ? parsed.keyConversations.map(String) : [],
        productAppearances: Array.isArray(parsed.productAppearances) ? parsed.productAppearances.map(String) : [],
        recommendedDurationSec: Math.max(5, Math.min(180, Number(parsed.recommendedDurationSec) || 18)),
        hookAlternatives: Array.isArray(parsed.hookAlternatives) ? parsed.hookAlternatives.slice(0, 3).map(String) : [],
        selectionReasoning: String(parsed.selectionReasoning || ''),
        limitationsNote: String(parsed.limitationsNote || ''),
      });
    } catch (err) {
      const info = extractGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // --- Auto Content & Hook Generator ---
  app.post('/api/ai/generate-content', async (req, res) => {
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia di panel Settings > Secrets.',
      });
      return;
    }

    try {
      const {
        productName = 'Koleksi PHENTIME',
        qualityTier = 'Umum',
        categoryName = 'Product Detail',
        videoSource = 'Video produk',
        durationSec = 20,
        analysisSummary = '',
        selectedHook = '',
        notes = '',
        model = 'gemini-helium',
      } = req.body ?? {};

      const chosenModel = safeModel(model);
      const safeDuration = Math.max(5, Math.min(180, Number(durationSec) || 20));

      const prompt = `
Susun paket konten video pendek siap edit untuk PHENTIME berdasarkan data nyata berikut:
- Nama produk: ${String(productName).slice(0, 120)}
- Kategori internal kualitas: ${String(qualityTier).slice(0, 20)} (INGAT: kategori internal, bukan negara asal/sertifikasi)
- Kategori konten: ${String(categoryName).slice(0, 80)}
- Sumber video: ${String(videoSource).slice(0, 60)}
- Target durasi: ${safeDuration} detik
- Ringkasan analisis video: ${String(analysisSummary || 'Belum dianalisis visual; buat struktur umum tanpa mengarang detail teknis.').slice(0, 1000)}
- Hook pilihan pengguna: ${String(selectedHook || '-').slice(0, 300)}
- Catatan tambahan: ${String(notes || '-').slice(0, 600)}

Buat:
- title (judul singkat profesional)
- hook0to3s (kalimat pembuka 0-3 detik untuk menjaga retensi)
- bodyScript (isi video ringkas)
- closing (kalimat penutup elegan)
- cta (ajakan bertindak natural)
- screenText (3-5 baris teks singkat di layar)
- caption (caption TikTok/Reels natural, tanpa janji viral/FYP)
- hashtags (6-8 hashtag relevan tanpa simbol # ganda)
- coverHeadline (3-6 kata untuk cover video)
- fileName (format snake_case rapi tanpa ekstensi, contoh: phentime_detail_koleksi_01)
- recommendedPlatforms (misalnya ["TikTok", "Instagram Reels"])
- recommendedDurationSec (angka detik)
- subtitles (3-5 segmen subtitle berurutan dengan startSec, endSec, text dalam rentang 0-${safeDuration} detik)
      `.trim();

      const interaction = await callGeminiWithRetry(() => ai.interactions.create({
        model: chosenModel,
        system_instruction: PHENTIME_COMPLIANCE_RULES,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              hook0to3s: { type: 'string' },
              bodyScript: { type: 'string' },
              closing: { type: 'string' },
              cta: { type: 'string' },
              screenText: { type: 'array', items: { type: 'string' } },
              caption: { type: 'string' },
              hashtags: { type: 'array', items: { type: 'string' } },
              coverHeadline: { type: 'string' },
              fileName: { type: 'string' },
              recommendedPlatforms: { type: 'array', items: { type: 'string' } },
              recommendedDurationSec: { type: 'number' },
              subtitles: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    startSec: { type: 'number' },
                    endSec: { type: 'number' },
                    text: { type: 'string' },
                  },
                  required: ['startSec', 'endSec', 'text'],
                },
              },
            },
            required: [
              'title',
              'hook0to3s',
              'bodyScript',
              'closing',
              'cta',
              'screenText',
              'caption',
              'hashtags',
              'coverHeadline',
              'fileName',
              'recommendedPlatforms',
              'recommendedDurationSec',
              'subtitles',
            ],
          },
        },
      }));

      const parsed = JSON.parse(sanitizeJsonText(interaction.output_text));
      const cleanHashtags = Array.isArray(parsed.hashtags)
        ? parsed.hashtags.map((h: unknown) => {
            const s = String(h || '').trim().replace(/^#+/, '');
            return s ? `#${s.replace(/\s+/g, '')}` : '';
          }).filter(Boolean)
        : [];

      const subtitles = Array.isArray(parsed.subtitles)
        ? parsed.subtitles.map((cue: Record<string, unknown>, idx: number) => ({
            id: `sub-${Date.now()}-${idx}`,
            startSec: Math.max(0, Number(cue.startSec) || 0),
            endSec: Math.max(0.5, Number(cue.endSec) || 4),
            text: String(cue.text || ''),
          }))
        : [];

      res.json({
        title: String(parsed.title || ''),
        hook0to3s: String(parsed.hook0to3s || ''),
        bodyScript: String(parsed.bodyScript || ''),
        closing: String(parsed.closing || ''),
        cta: String(parsed.cta || ''),
        screenText: Array.isArray(parsed.screenText) ? parsed.screenText.map(String) : [],
        caption: String(parsed.caption || ''),
        hashtags: cleanHashtags,
        coverHeadline: String(parsed.coverHeadline || ''),
        fileName: String(parsed.fileName || 'phentime_video')
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '_')
          .slice(0, 64),
        recommendedPlatforms: Array.isArray(parsed.recommendedPlatforms)
          ? parsed.recommendedPlatforms.map(String)
          : ['TikTok', 'Instagram Reels'],
        recommendedDurationSec: Math.max(5, Math.min(180, Number(parsed.recommendedDurationSec) || safeDuration)),
        subtitles,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const info = extractGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // --- Google Search Grounding Research Endpoint (gemini-helium + google_search) ---
  app.post('/api/ai/research', async (req, res) => {
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia di panel Settings > Secrets.',
      });
      return;
    }

    try {
      const { query = '' } = req.body ?? {};
      const cleanQuery = String(query || '').trim().slice(0, 400);
      if (!cleanQuery) {
        res.status(400).json({ error: 'Masukkan topik riset yang ingin dicari.' });
        return;
      }

      const interaction = await callGeminiWithRetry(() => ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `${PHENTIME_COMPLIANCE_RULES}\nGunakan hasil pencarian Google untuk memberikan riset tren konten video pendek, format storytelling, atau referensi industri jam tangan yang akurat dan terkini. Tulis dengan struktur ringkas yang mudah dibaca (poin-poin jelas) dalam Bahasa Indonesia.`,
        input: `Lakukan riset terkini menggunakan Google Search tentang: ${cleanQuery}`,
        tools: [{ type: 'google_search' }],
        store: false,
      }));

      const sources = extractSourcesFromInteraction(interaction as never);
      res.json({
        answer: interaction.output_text || 'Tidak ada ringkasan yang dapat ditampilkan.',
        sources,
        modelUsed: 'gemini-helium',
        searchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const info = extractGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // --- Multi-Turn Studio AI Chatbot ---
  app.post('/api/ai/chat', async (req, res) => {
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia di panel Settings > Secrets.',
      });
      return;
    }

    try {
      const {
        messages = [],
        persona = 'creative-director',
        model = 'gemini-helium',
        useSearch = false,
        projectContext = '',
      } = req.body ?? {};

      const personaInstructions: Record<string, string> = {
        'creative-director':
          'Anda adalah Direktur Kreatif PHENTIME. Fokus pada estetika dark luxury, pacing sinematik, komposisi visual jam tangan, pemilihan font/warna, dan arahan produksi video elegan.',
        'content-strategist':
          'Anda adalah Strategis Konten TikTok & Reels untuk PHENTIME. Fokus pada hook 0-3 detik, struktur retensi, CTA natural, dan jadwal konten mingguan tanpa menjanjikan viral/FYP.',
        'technical-editor':
          'Anda adalah Editor Video Teknis untuk studio PHENTIME. Bantu tim mengatur durasi potong, transisi, rasio 9:16/1:1/16:9, posisi teks aman dari UI TikTok, subtitle, dan pencahayaan warna.',
        'market-researcher':
          'Anda adalah Peneliti Tren & Pasar jam tangan untuk PHENTIME. Berikan insight objektif berbasis fakta terbaru dan ide angle konten yang relevan dengan kolektor Indonesia.',
      };

      const rolePrompt = personaInstructions[String(persona)] || personaInstructions['creative-director'];
      const chosenModel = useSearch ? 'gemini-helium' : safeModel(model);

      const safeMessages = Array.isArray(messages)
        ? messages
            .filter(
              (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
                Boolean(m) &&
                typeof m === 'object' &&
                ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant') &&
                typeof (m as { content?: unknown }).content === 'string' &&
                (m as { content: string }).content.trim().length > 0
            )
            .slice(-16)
        : [];

      if (safeMessages.length === 0) {
        res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
        return;
      }

      const inputSteps = safeMessages.map((m) =>
        m.role === 'user'
          ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 2000) }] }
          : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 3000) }] }
      );

      const systemInstruction = [
        PHENTIME_COMPLIANCE_RULES,
        rolePrompt,
        projectContext ? `Konteks proyek yang sedang dibuka: ${String(projectContext).slice(0, 800)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await callGeminiWithRetry(() => ai.interactions.create({
        model: chosenModel,
        system_instruction: systemInstruction,
        input: inputSteps,
        ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
        store: false,
      }));

      const sources = useSearch ? extractSourcesFromInteraction(interaction as never) : [];

      res.json({
        reply: interaction.output_text || 'Maaf, tidak ada respons yang dihasilkan.',
        modelUsed: chosenModel,
        sources,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      const info = extractGeminiError(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // --- Vite Dev Middleware / Production Static Serve ---
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PHENTIME AI Content Studio server running at http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

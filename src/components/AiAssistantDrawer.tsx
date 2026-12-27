import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import type { ChatMessage, ChatPersonaId, StudioProject } from '../types/studio';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  activeProject: StudioProject | null;
  defaultModel: 'gemini-helium' | 'gemini-3.5-flash-lite';
}

const PERSONAS: Array<{ id: ChatPersonaId; label: string; intro: string }> = [
  {
    id: 'creative-director',
    label: 'Direktur Kreatif',
    intro: 'Bantu arah estetika dark luxury, pacing visual, komposisi cahaya, dan pemilihan template.',
  },
  {
    id: 'content-strategist',
    label: 'Strategis Konten',
    intro: 'Susun hook 0–3 detik, retensi cerita, CTA natural, dan jadwal konten mingguan.',
  },
  {
    id: 'technical-editor',
    label: 'Editor Teknis',
    intro: 'Panduan potong segmen, transisi, rasio 9:16/1:1/16:9, posisi teks aman, dan color grading.',
  },
  {
    id: 'market-researcher',
    label: 'Peneliti Pasar',
    intro: 'Riset tren konten jam tangan terbaru dengan dukungan sumber Google Search.',
  },
];

const QUICK_PROMPTS = [
  'Beri 3 ide hook elegan untuk replay LIVE jam tangan gelap.',
  'Template mana yang cocok untuk close-up detail dial?',
  'Cek tren format video pendek jam tangan di TikTok saat ini.',
];

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  onClose,
  activeProject,
  defaultModel,
}) => {
  const [persona, setPersona] = useState<ChatPersonaId>('creative-director');
  const [model, setModel] = useState<'gemini-helium' | 'gemini-3.5-flash-lite'>(defaultModel);
  const [useSearch, setUseSearch] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      content:
        'Halo tim PHENTIME. Saya asisten produksi AI studio Anda. Pilih peran di atas atau ajukan pertanyaan seputar hook, pemilihan momen replay LIVE, template editing, maupun riset tren terkini.',
      timestamp: new Date().toISOString(),
      model: defaultModel,
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  if (!open) return null;

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    setInput('');
    setError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const projectContext = activeProject
        ? `Produk: ${activeProject.productName}, Kategori internal: ${activeProject.qualityTier}, Sumber: ${activeProject.videoSource}, Status: ${activeProject.status}, Durasi: ${activeProject.videoMeta.durationSec}s.`
        : '';

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.filter((m) => m.id !== 'welcome-1').map((m) => ({
            role: m.role,
            content: m.content,
          })),
          persona,
          model: useSearch ? 'gemini-helium' : model,
          useSearch,
          projectContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal mendapatkan balasan asisten.');

      const replyMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: data.timestamp || new Date().toISOString(),
        model: data.modelUsed,
        sources: Array.isArray(data.sources) ? data.sources : [],
      };
      setMessages((prev) => [...prev, replyMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kendala saat menghubungi Gemini.');
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setError(null);
    setMessages([
      {
        id: 'welcome-1',
        role: 'assistant',
        content: 'Percakapan dimulai ulang. Ada hal yang bisa saya bantu untuk produksi konten PHENTIME hari ini?',
        timestamp: new Date().toISOString(),
        model,
      },
    ]);
  };

  const currentPersona = PERSONAS.find((p) => p.id === persona);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
      <aside className="w-full max-w-md bg-[#0E1014] border-l border-white/[0.1] h-full flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquare className="w-4 h-4 text-[#50E8F4] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#F4F6F8] truncate">Asisten Studio PHENTIME</h2>
              <p className="text-[11px] text-[#667085] truncate">{currentPersona?.label}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={resetChat}
              className="p-2 text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
              title="Reset percakapan"
              aria-label="Reset percakapan"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
              title="Tutup panel"
              aria-label="Tutup panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Persona & Model Controls */}
        <div className="px-5 py-3 border-b border-white/[0.06] space-y-2.5 bg-[#121418]">
          <div className="grid grid-cols-2 gap-1.5">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setPersona(p.id);
                  if (p.id === 'market-researcher') setUseSearch(true);
                }}
                className={`px-2 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer truncate ${
                  persona === p.id
                    ? 'border-[#50E8F4] bg-[#50E8F4]/12 text-[#50E8F4]'
                    : 'border-white/[0.08] text-[#98A2B3] hover:text-[#F4F6F8]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value as 'gemini-helium' | 'gemini-3.5-flash-lite')}
              disabled={useSearch}
              className="px-2 py-1 bg-[#0B0C0E] border border-white/12 text-[#F4F6F8] outline-none disabled:opacity-50"
              aria-label="Pilih model asisten"
            >
              <option value="gemini-helium" className="bg-[#121418]">Gemini Helium (Umum)</option>
              <option value="gemini-3.5-flash-lite" className="bg-[#121418]">Flash Lite (Cepat)</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-[#98A2B3] cursor-pointer">
              <input
                type="checkbox"
                checked={useSearch}
                onChange={(e) => setUseSearch(e.target.checked)}
                className="accent-[#50E8F4]"
              />
              <Globe className="w-3.5 h-3.5 text-[#50E8F4]" />
              <span>Google Search</span>
            </label>
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#50E8F4] text-[#0B0C0E] font-medium'
                    : 'bg-[#161920] border border-white/[0.08] text-[#E4E7EC]'
                }`}
              >
                {msg.content}
              </div>
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-1.5 max-w-[88%] space-y-1">
                  {msg.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[10px] text-[#50E8F4] hover:underline truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{src.title || src.url}</span>
                    </a>
                  ))}
                </div>
              )}
              <span className="font-mono-tabular text-[10px] text-[#667085] mt-1">
                {msg.role === 'assistant' ? `${msg.model || model} · ` : ''}
                {new Date(msg.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="px-3.5 py-2.5 bg-[#161920] border border-white/[0.08] text-xs text-[#98A2B3]">
                {useSearch ? 'Mencari referensi & menyusun jawaban...' : 'Menyusun jawaban...'}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 border border-red-500/40 bg-red-500/10 text-xs text-red-200">
              {error}
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Quick Prompts */}
        {messages.length <= 2 && (
          <div className="px-5 py-2 border-t border-white/[0.06] flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                onClick={() => void sendMessage(qp)}
                className="text-left text-[11px] px-2.5 py-1.5 bg-[#121418] border border-white/10 text-[#98A2B3] hover:text-[#F4F6F8] hover:border-[#50E8F4]/50 cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-4 border-t border-white/[0.08] bg-[#121418] flex items-end gap-2"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder="Tanyakan ide hook, arahan visual, atau riset tren..."
            className="flex-1 px-3 py-2 bg-[#0B0C0E] border border-white/15 text-xs text-[#F4F6F8] placeholder-[#667085] outline-none focus:border-[#50E8F4] resize-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="p-2.5 bg-[#50E8F4] text-[#0B0C0E] hover:bg-[#7af0f9] disabled:opacity-40 cursor-pointer shrink-0"
            aria-label="Kirim pesan"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
};

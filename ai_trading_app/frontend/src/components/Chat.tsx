import { useState } from 'react';
import { Send, Bot, User, BrainCircuit } from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
  agentName?: string;
}

interface ChatProps {
  activeSymbol: string;
}

export function Chat({ activeSymbol }: ChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'ai',
      content: 'こんにちは。AIトレーディングチームです。分析したい銘柄や市場の動向について質問してください。',
      agentName: 'System Orchestrator'
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [provider, setProvider] = useState('local');

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // 実際のリクエスト履歴を作成
      const requestMessages = [...messages, userMsg].map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content
      }));

      const res = await fetch('http://127.0.0.1:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: requestMessages,
          symbol: activeSymbol, // Dynamically use the active symbol
          provider: provider
        })
      });

      const data = await res.json();

      if (data.status === 'success') {
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: 'ai',
          content: data.response,
          agentName: `AI Team (${data.provider})` // Show which LLM answered
        };
        setMessages(prev => [...prev, aiMsg]);
      } else {
        throw new Error(data.message);
      }
    } catch (error: any) {
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: `【エラーが発生しました】\nバックエンド通信に失敗しました。ローカルLLM(Ollama)が起動していないか、APIキーが未設定の可能性があります。\n詳細: ${error.message}`,
        agentName: 'System'
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--color-premium-card)] border-l border-[var(--color-premium-border)]">
      {/* Header */}
      <div className="p-4 border-b border-[var(--color-premium-border)] flex items-center gap-3">
        <div className="p-2 bg-[var(--color-premium-card)] rounded-lg">
          <BrainCircuit size={20} className="text-[var(--color-premium-accent)]" />
        </div>
        <div className="flex-1">
          <h2 className="text-md font-semibold text-[var(--color-premium-text)] leading-tight">AI Trading Team</h2>
          <span className="text-xs text-[var(--color-premium-success)] flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-premium-success)]"></span>
            Online
          </span>
        </div>
        
        {/* Provider Switcher */}
        <select 
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="bg-[var(--color-premium-bg)] border border-[var(--color-premium-border)] text-[var(--color-premium-text)] text-xs rounded-md p-1.5 focus:outline-none focus:border-[var(--color-premium-accent)]"
        >
          <option value="local">Ollama (Local)</option>
          <option value="openai">OpenAI (GPT-4o)</option>
          <option value="gemini">Gemini 1.5</option>
        </select>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.map(msg => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-[var(--color-premium-accent)]' : 'bg-[var(--color-premium-bg)] border border-[var(--color-premium-border)]'}`}>
              {msg.role === 'user' ? <User size={16} className="text-white" /> : <Bot size={16} className="text-[var(--color-premium-accent)]" />}
            </div>
            <div className={`flex flex-col max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              {msg.role === 'ai' && (
                <span className="text-xs text-[var(--color-premium-muted)] mb-1 ml-1">{msg.agentName}</span>
              )}
              <div className={`p-3 rounded-2xl text-sm ${
                msg.role === 'user' 
                  ? 'bg-[var(--color-premium-accent)] text-white rounded-tr-none' 
                  : 'bg-[var(--color-premium-bg)] text-[var(--color-premium-text)] border border-[var(--color-premium-border)] rounded-tl-none shadow-sm'
              }`}>
                {msg.content}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-[var(--color-premium-border)] bg-[var(--color-premium-card)]">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="銘柄コードや会社名を入力..."
            className="w-full bg-[var(--color-premium-bg)] border border-[var(--color-premium-border)] text-[var(--color-premium-text)] rounded-full py-3 pl-4 pr-12 focus:outline-none focus:border-[var(--color-premium-accent)] transition-colors text-sm"
          />
          <button 
            onClick={handleSend}
            className="absolute right-2 p-2 rounded-full bg-[var(--color-premium-accent)] text-white hover:bg-[var(--color-premium-accent-hover)] transition-colors"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

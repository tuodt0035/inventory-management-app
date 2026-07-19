import { useState, useCallback, useEffect } from 'react';
import { Dashboard } from './components/Dashboard';
import { Chat } from './components/Chat';

function App() {
  const [activeSymbol, setActiveSymbol] = useState(() => {
    return localStorage.getItem('ai_trading_app_active_symbol') || 'SOXL';
  });
  const [chatWidth, setChatWidth] = useState(400);

  useEffect(() => {
    localStorage.setItem('ai_trading_app_active_symbol', activeSymbol);
  }, [activeSymbol]);

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startWidth = chatWidth;
    const startX = e.clientX;

    const doDrag = (dragEvent: MouseEvent) => {
      setChatWidth(Math.max(300, Math.min(800, startWidth - (dragEvent.clientX - startX))));
    };

    const stopDrag = () => {
      document.removeEventListener('mousemove', doDrag);
      document.removeEventListener('mouseup', stopDrag);
    };

    document.addEventListener('mousemove', doDrag);
    document.addEventListener('mouseup', stopDrag);
  }, [chatWidth]);

  return (
    <div className="flex h-screen bg-[var(--color-premium-bg)] overflow-hidden">
      {/* Left side: Dashboard */}
      <div className="flex-1 min-w-0 flex">
        <Dashboard activeSymbol={activeSymbol} setActiveSymbol={setActiveSymbol} />
      </div>
      
      {/* Resizer */}
      <div 
        className="w-1 cursor-col-resize bg-[var(--color-premium-border)] hover:bg-[var(--color-premium-accent)] transition-colors shrink-0 z-50"
        onMouseDown={startResizing}
      />

      {/* Right side: Chat */}
      <div style={{ width: chatWidth }} className="shrink-0 flex flex-col">
        <Chat activeSymbol={activeSymbol} />
      </div>
    </div>
  );
}

export default App;

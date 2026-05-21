import React, { useState, useRef, useEffect, memo } from 'react';
import { useChatStore } from '../../store/useChatStore';
import { chatApi, type Message } from '../../api/chat';
import { Send, Sparkles } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useAuthStore } from '../../store/useAuthStore';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MessageItem = memo(({ msg }: { msg: Message }) => {
  return (
    <div
      className={cn(
        "flex gap-4 max-w-3xl w-full",
        msg.sender === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
      )}
    >
      {
        msg.sender === 'ai' &&
        <div className={cn("h-8 w-8 rounded-lg shrink-0 flex items-center justify-center",)}>
          <Sparkles className="h-6 w-6 text-primary-foreground" />
        </div>
      }
      <div className={cn(
        "px-4 py-3 rounded-2xl leading-relaxed shadow-sm min-h-[38px] flex items-center max-w-[calc(100%-3rem)]",
        msg.sender === 'ai'
          ? "bg-muted text-primary rounded-tl-none border border-border"
          : "bg-primary text-primary-foreground rounded-tr-none"
      )}>
        {msg.text ? (
          <div className="w-full wrap-break-word">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ children }) => <h1 className={cn("text-xl font-semibold mt-4 mb-2 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</h1>,
                h2: ({ children }) => <h2 className={cn("text-xl font-semibold mt-3 mb-2 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</h2>,
                h3: ({ children }) => <h3 className={cn("text-xl font-semibold mt-2 mb-1 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</h3>,
                strong: ({ children }) => <strong className={cn("text-lg font-semibold mt-2 mb-1 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</strong>,
                p: ({ children }) => <p className={cn("text-lg mb-2 last:mb-0 leading-relaxed", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</p>,
                em: ({ children }) => <em className={cn("text-lg mb-2 last:mb-0 leading-relaxed", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</em>,
                ul: ({ children }) => <ul className={cn("list-disc pl-5 mb-2 space-y-1", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</ul>,
                ol: ({ children }) => <ol className={cn("list-decimal pl-5 mb-2 space-y-1", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</ol>,
                li: ({ children }) => <li className={cn("text-lg", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</li>,
                code: ({ node, className, children, ...props }) => {
                  const match = /language-(\w+)/.exec(className || '');
                  const isInline = !match;
                  return isInline ? (
                    <code className={cn("px-1.5 py-0.5 rounded text-sm font-mono font-medium mx-0.5", msg.sender === 'user' ? "bg-primary-foreground/20 text-primary-foreground" : "bg-primary/10 text-primary")} {...props}>
                      {children}
                    </code>
                  ) : (
                    <pre className="bg-layout text-primary p-4 rounded-xl text-sm font-mono my-3 overflow-x-auto  w-full">
                      <code className={cn("text-primary font-mono", className)} {...props}>
                        {children}
                      </code>
                    </pre>
                  );
                },
                a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className={cn("underline hover:opacity-85 font-medium", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</a>,
                blockquote: ({ children }) => <blockquote className={cn("border-l-4 pl-4 italic my-2", msg.sender === 'user' ? "border-primary-foreground/30 text-primary-foreground/80" : "border-primary/20 text-primary/80")}>{children}</blockquote>,
                table: ({ children }) => <div className="overflow-x-auto my-3 border border-border rounded-xl"><table className="w-full text-xs text-left border-collapse">{children}</table></div>,
                thead: ({ children }) => <thead className="bg-muted border-b border-border">{children}</thead>,
                tbody: ({ children }) => <tbody>{children}</tbody>,
                tr: ({ children }) => <tr className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors">{children}</tr>,
                th: ({ children }) => <th className={cn("px-4 py-2 font-semibold", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</th>,
                td: ({ children }) => <td className="px-4 py-2 text-muted-foreground">{children}</td>,
              }}
            >
              {msg.text}
            </ReactMarkdown>
          </div>
        ) : (//Chõ này là hiển thị bóng nổi
          <div className="flex gap-2 items-baseline py-1 px-1">
            <div className=" text-muted-foreground text-sm italic">
              AI đang suy nghĩ
            </div>
            <div className='flex items-center gap-1'>
              <span className="h-1 w-1 rounded-full bg-primary/50 animate-bounce [animation-delay:-0.3s]" />
              <span className="h-1 w-1 rounded-full bg-primary/50 animate-bounce [animation-delay:-0.15s]" />
              <span className="h-1 w-1 rounded-full bg-primary/50 animate-bounce" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

MessageItem.displayName = 'MessageItem';

export const ChatArea: React.FC = () => {
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const activeConversation = useChatStore((state) =>
    state.conversations.find((c) => c.id === state.activeConversationId)
  );
  const user = useAuthStore((state) => state.user);
  const addMessage = useChatStore((state) => state.addMessage);
  const updateLastAIMessage = useChatStore((state) => state.updateLastAIMessage);
  const setApiConversationId = useChatStore((state) => state.setApiConversationId);

  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [inputText]);

  useEffect(() => {
    window.addEventListener('resize', adjustHeight);
    return () => window.removeEventListener('resize', adjustHeight);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (activeConversation?.messages?.length) {
      scrollToBottom();
    }
  }, [activeConversation?.messages?.length]);

  const handleSend = async () => {
    const trimmedInput = inputText.trim();
    if (!trimmedInput || !activeConversationId || isTyping || !user) return;

    // Clear input immediately so user cannot double-submit and the field clears instantly
    setInputText('');

    // Add user message
    addMessage(activeConversationId, {
      text: trimmedInput,
      sender: 'user',
    });

    setIsTyping(true);
    let hasStartedStreaming = false;
    let accumulatedAnswer = '';

    try {
      // Add empty placeholder message first for the AI
      addMessage(activeConversationId, {
        text: '',
        sender: 'ai',
      });

      await chatApi.getChatResponseStream(
        user.userId,
        trimmedInput,
        activeConversation?.apiConversationId || null,
        (chunk) => {
          if (!hasStartedStreaming) {
            hasStartedStreaming = true;
            setIsTyping(false);
          }
          accumulatedAnswer += chunk;
          updateLastAIMessage(activeConversationId, accumulatedAnswer);
        },
        (difyId) => {
          setApiConversationId(activeConversationId, difyId);
        }
      );
    } catch (error) {
      console.error('Streaming error:', error);
      if (accumulatedAnswer) {
        // We already have some response, just append error text or keep it
        updateLastAIMessage(
          activeConversationId,
          accumulatedAnswer + "\n\n[Đã xảy ra lỗi kết nối mất luồng stream]"
        );
      } else {
        updateLastAIMessage(
          activeConversationId,
          "Xin lỗi, đã có lỗi xảy ra. Vui lòng thử lại."
        );
      }
    } finally {
      setIsTyping(false);
    }
  };

  if (!activeConversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-background text-muted-foreground p-8 text-center">
        <div className="h-16 w-16 bg-surface rounded-2xl flex items-center justify-center mb-6 shadow-sm border border-border">
          <Sparkles className="h-8 w-8 text-border" />
        </div>
        <h3 className="text-xl font-semibold text-primary mb-2">Chọn một cuộc hội thoại</h3>
        <p className="max-w-xs text-sm">Chọn một đoạn chat từ sidebar hoặc bắt đầu mới để trò chuyện với AI.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-background relative">
      {/* Header */}
      <header className="h-16 flex items-center px-6 sticky top-0  backdrop-blur-md z-10">
        <h2 className="font-semibold text-primary text-lg">{activeConversation.name || 'Hội thoại'}</h2>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 w-[90%] self-center scrollbar-none space-y-6">
        {activeConversation.messages?.map((msg) => (
          <MessageItem key={msg.id} msg={msg} />
        ))}
        {/* {isTyping && (
          <div className="flex gap-4 max-w-3xl mr-auto animate-pulse">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="px-4 py-3 rounded-2xl bg-muted text-muted-foreground text-sm italic border border-border rounded-tl-none">
              AI đang suy nghĩ...
            </div>
          </div>
        )} */}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-6 pt-0 relative bg-background">
        <div className='mask-t-from-60% blur-md w-full h-10 bg-background absolute -top-6' />
        <div className='mask-t-from-50% blur-md w-full h-12 bg-background absolute -top-8' />
        <div className='mask-t-from-40% blur-md w-full h-14 bg-background absolute -top-10' />
        <div className="max-w-3xl mx-auto relative group">
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!isTyping) {
                  handleSend();
                }
              }
            }}
            placeholder="Nhập tin nhắn ở đây..."
            className="w-full bg-background border border-border rounded-2xl px-5 py-4 pr-14 focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all resize-none shadow-sm text-sm max-h-[140px] overflow-y-auto scrollbar-none"
          />
          <button
            onClick={handleSend}
            disabled={!inputText.trim() || isTyping}
            className="absolute right-3 bottom-[6px] h-10 w-10 flex items-center justify-center bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition-colors disabled:opacity-30 disabled:hover:bg-primary"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="text-tiny text-muted-foreground text-center mt-3 tracking-wide">
          ChatAssistant có thể mắc sai sót. Hãy kiểm tra lại các thông tin quan trọng.
        </p>
      </div>
    </div>
  );
};

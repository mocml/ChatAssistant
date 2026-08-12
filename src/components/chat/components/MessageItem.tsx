import { memo, useMemo, useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkBreaks from 'remark-breaks';
import rehypeExternalLinks from 'rehype-external-links';
import remarkEmoji from 'remark-emoji';
import 'katex/dist/katex.min.css';
import { Tooltip } from '@fluentui/react-components';
import { type Message, type AgentThought } from '../../../api/chat';
import { CodeBlock } from './CodeBlock';
import { ChatChart } from './ChatChart';
import { Loader2, CheckCircle2, FileText, Copy, Volume2, VolumeX, Play, Pause, Square } from 'lucide-react';
import { showToast } from '../../ui/Toast';
import { cn } from '../../../utils/cn';
import { preprocessMath } from '../../../utils/helpers';
import { useAuthStore } from '../../../store/useAuthStore';
import { API_BASE_URL } from '../../../api/client';


// 1. Memoized CopyButton inside the same file for clean structure and optimal re-renders
const CopyButton = memo(({ text }: { text: string }) => {
  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      showToast('Đã sao chép vào bảng nhớ tạm');
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  return (
    <Tooltip content="Sao chép" relationship="label" positioning="above" showDelay={300}>
      <button
        onClick={handleCopy}
        className="p-1 rounded-md text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted transition-colors cursor-pointer inline-flex items-center justify-center focus:outline-none"
      >
        <Copy className="size-4.5 stroke-1.5" />
      </button>
    </Tooltip>
  );
});
CopyButton.displayName = 'CopyButton';

// 2. Memoized TTSButton (Text to Speech) inside the same file with a premium mini-player view
const TTSButton = memo(({ messageId, text, onActiveStateChange }: { messageId: string; text: string; onActiveStateChange?: (active: boolean) => void }) => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Notify parent component about player active/idle state
  useEffect(() => {
    onActiveStateChange?.(status !== 'idle');
  }, [status, onActiveStateChange]);

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setStatus('idle');
    setCurrentTime(0);
    setDuration(0);
  };

  // Clean up audio and fetch on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  // Register global stop event listener to cancel this playback when another TTS starts
  useEffect(() => {
    const handleGlobalStop = (e: Event) => {
      const customEvent = e as CustomEvent<{ exceptId?: string }>;
      if (customEvent.detail?.exceptId !== messageId) {
        handleStop();
      }
    };
    window.addEventListener('stop-all-tts', handleGlobalStop);
    return () => {
      window.removeEventListener('stop-all-tts', handleGlobalStop);
    };
  }, [messageId]);

  const handlePlayTTS = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (status === 'playing') {
      audioRef.current?.pause();
      setStatus('paused');
      return;
    }

    if (status === 'paused') {
      // Stop all other active playbacks
      window.dispatchEvent(new CustomEvent('stop-all-tts', { detail: { exceptId: messageId } }));
      audioRef.current?.play();
      setStatus('playing');
      return;
    }

    // Stop all other active playbacks
    window.dispatchEvent(new CustomEvent('stop-all-tts', { detail: { exceptId: messageId } }));
    setStatus('loading');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      let token = '';
      const authStorage = localStorage.getItem('auth-storage');
      if (authStorage) {
        try {
          const { state } = JSON.parse(authStorage);
          token = state?.user?.token || '';
        } catch (err) {
          console.error('Error parsing token:', err);
        }
      }

      const userId = useAuthStore.getState().user?.userId || '';
      const realMessageId = messageId.replace(/-user$|-ai$/, '');

      const response = await fetch(`${API_BASE_URL}/audio/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          message_id: realMessageId,
          text: text,
          streaming: true,
          user: userId,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`TTS server responded with status: ${response.status}`);
      }

      const blob = await response.blob();

      // If aborted during download, stop execution
      if (controller.signal.aborted) return;

      const audioUrl = URL.createObjectURL(blob);
      audioUrlRef.current = audioUrl;

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onloadedmetadata = () => {
        setDuration(audio.duration);
      };

      audio.ontimeupdate = () => {
        setCurrentTime(audio.currentTime);
      };

      audio.onended = () => {
        setStatus('idle');
        setCurrentTime(0);
        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
          audioUrlRef.current = null;
        }
      };

      audio.onerror = (err) => {
        console.error('Audio playback error:', err);
        setStatus('idle');
        showToast('Không thể phát âm thanh');
      };

      await audio.play();
      setStatus('playing');
    } catch (err: any) {
      if (controller.signal.aborted || err.name === 'AbortError') {
        console.log('TTS playback aborted successfully.');
        return;
      }
      console.error('TTS execution failed:', err);
      setStatus('idle');
      showToast('Lỗi đọc tin nhắn');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const newTime = (clickX / width) * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleStopClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleStop();
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || !isFinite(secs)) return '0:00';
    const minutes = Math.floor(secs / 60);
    const seconds = Math.floor(secs % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  if (status === 'loading') {
    return (
      <div className="flex items-center gap-2 p-1 bg-muted/60 border border-border/40 rounded-full text-xs text-muted-foreground animate-pulse select-none shrink-0">
        <Loader2 className="size-4 animate-spin text-primary shrink-0" />
      </div>
    );
  }

  if (status === 'playing' || status === 'paused') {
    return (
      <div className="flex items-center gap-2.5 px-3 py-1 bg-surface dark:bg-zinc-900 border border-border/50 rounded-full text-xs text-primary animate-in zoom-in-95 duration-200 select-none pointer-events-auto shrink-0">
        {/* Play/Pause Button */}
        <button
          onClick={handlePlayTTS}
          className="p-0.5 rounded-full text-primary hover:bg-muted transition-colors cursor-pointer flex items-center justify-center shrink-0 focus:outline-none"
        >
          {status === 'playing' ? (
            <Pause className="size-3.5 text-primary fill-primary" />
          ) : (
            <Play className="size-3.5 text-primary fill-primary" />
          )}
        </button>

        {/* Progress Track */}
        <div
          onClick={handleProgressClick}
          className="w-20 h-1 bg-muted hover:bg-muted-foreground/20 rounded-full cursor-pointer relative transition-colors shrink-0 group/track"
        >
          <div
            className="absolute top-0 left-0 h-full bg-emerald-500 rounded-full transition-all"
            style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
          />
        </div>

        {/* Remaining Time Display */}
        <span className="text-[10px] font-semibold text-muted-foreground/80 tabular-nums min-w-[36px] text-right shrink-0">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        {/* Stop / Close Player */}
        <button
          onClick={handleStopClick}
          className="p-0.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer flex items-center justify-center shrink-0 focus:outline-none"
          title="Đóng trình phát"
        >
          <Square className="size-3 text-muted-foreground fill-muted-foreground" />
        </button>
      </div>
    );
  }

  // Idle status - Show standard small volume button
  return (
    <Tooltip content="Đọc tin nhắn" relationship="label" positioning="above" showDelay={300}>
      <button
        onClick={handlePlayTTS}
        className="p-1 rounded-md text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted transition-colors cursor-pointer inline-flex items-center justify-center focus:outline-none"
      >
        <Volume2 className="size-4.5 stroke-1.5" />
      </button>
    </Tooltip>
  );
});
TTSButton.displayName = 'TTSButton';

// 3. Memoized ThoughtsSummary inside the same file to isolate agent thoughts logic
const ThoughtsSummary = memo(({ thoughts }: { thoughts: AgentThought[] }) => {
  if (!thoughts || thoughts.length === 0) return null;

  const isRunning = thoughts.some((t) => t.status === 'running');
  const runningNode = thoughts.find((t) => t.status === 'running');

  return (
    <div className="w-full mb-3 bg-muted/40 border border-border/40 rounded-2xl overflow-hidden text-sm">
      <div className="flex items-center gap-2 p-3 px-4 select-none">
        {isRunning ? (
          <Loader2 className="size-4 text-secondary animate-spin shrink-0" />
        ) : (
          <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
        )}
        <span className="font-medium text-muted-foreground flex items-center gap-1.5">
          {isRunning
            ? `${runningNode?.title || 'Đang xử lý'} ...`
            : 'Quá trình suy nghĩ hoàn tất'}
        </span>
      </div>
    </div>
  );
});

// 3. Main MessageItem Component
export const MessageItem = memo(({ msg }: { msg: Message }) => {
  const isUser = msg.sender === 'user';
  const [isTTSActive, setIsTTSActive] = useState(false);

  // Performance optimization: Memoize custom markdown renderers to prevent DOM destruction/creation during text stream updates
  const markdownComponents = useMemo(() => {
    const textClass = isUser ? "text-primary-foreground" : "text-primary";

    return {
      h1: ({ children }: any) => <h1 className={cn("text-xl font-semibold mt-4 mb-2 first:mt-0", textClass)}>{children}</h1>,
      h2: ({ children }: any) => <h2 className={cn("text-lg font-semibold mt-3 mb-2 first:mt-0", textClass)}>{children}</h2>,
      h3: ({ children }: any) => <h3 className={cn("text-base font-semibold mt-2 mb-1 first:mt-0", textClass)}>{children}</h3>,
      strong: ({ children }: any) => <strong className={cn("text-lg font-semibold mt-2 mb-1 first:mt-0", textClass)}>{children}</strong>,
      p: ({ children }: any) => <p className={cn("text-lg mb-2 last:mb-0 leading-relaxed", textClass)}>{children}</p>,
      em: ({ children }: any) => <em className={cn("text-lg mb-2 last:mb-0 leading-relaxed", textClass)}>{children}</em>,
      ul: ({ children }: any) => <ul className={cn("list-disc pl-5 mb-2 space-y-1", textClass)}>{children}</ul>,
      ol: ({ children }: any) => <ol className={cn("list-decimal pl-5 mb-2 space-y-1", textClass)}>{children}</ol>,
      li: ({ children }: any) => <li className={cn("text-lg", textClass)}>{children}</li>,
      code: ({ className, children, ...props }: any) => {
        const match = /language-(\w+)/.exec(className || '');
        const isInline = !match;
        if (isInline) {
          return (
            <code className={cn("px-1.5 py-0.5 rounded text-lg font-mono font-medium mx-0.5", isUser ? "bg-primary-foreground/20 text-primary-foreground" : "bg-primary/10 text-primary")} {...props}>
              {children}
            </code>
          );
        }

        const language = (match ? match[1] : '').toLowerCase();
        if (language === 'chart' || language === 'chartjs') {
          return <ChatChart value={String(children)} />;
        }

        return (
          <CodeBlock language={language} value={String(children).replace(/\n$/, '')} />
        );
      },
      a: ({ href, children }: any) => <a href={href} target="_blank" rel="noopener noreferrer" className={cn("underline hover:opacity-85 font-medium", textClass)}>{children}</a>,
      blockquote: ({ children }: any) => <blockquote className={cn("border-l-4 pl-4 italic my-2", isUser ? "border-primary-foreground/30 text-primary-foreground/80" : "border-primary/20 text-primary/80")}>{children}</blockquote>,
      table: ({ children }: any) => <div className="overflow-x-auto my-3 border border-border rounded-xl"><table className="w-full text-xs text-left border-collapse">{children}</table></div>,
      thead: ({ children }: any) => <thead className="bg-muted border-b border-border">{children}</thead>,
      tbody: ({ children }: any) => <tbody>{children}</tbody>,
      tr: ({ children }: any) => <tr className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors">{children}</tr>,
      th: ({ children }: any) => <th className={cn("px-4 py-2 font-semibold", textClass)}>{children}</th>,
      td: ({ children }: any) => <td className="px-4 py-2 text-muted-foreground">{children}</td>,
    };
  }, [isUser]);

  return (
    <div
      className={cn(
        "flex gap-4 w-full group relative",
        isUser ? "ml-auto flex-row-reverse" : "mr-auto"
      )}
    >
      <div className={cn(
        "flex flex-col gap-2 max-w-[80%]",
        isUser ? "items-end" : "items-start w-full"
      )}>
        {/* 1. Render Message Attachments (OUTSIDE the bubble) */}
        {msg.files && msg.files.length > 0 && (
          <div className={cn(
            "flex flex-wrap gap-2 shrink-0 mb-1",
            isUser ? "justify-end" : "justify-start"
          )}>
            {msg.files.map((file) => (
              <div key={file.id} className="flex items-center gap-2 max-w-full">
                {file.type === 'image' && file.url ? (
                  <div className="relative rounded-2xl overflow-hidden border border-border/20 shadow-sm max-w-26 max-h-20 bg-muted/20 hover:opacity-95 transition-opacity">
                    <img
                      src={file.url}
                      alt={file.name}
                      className="w-full h-full object-contain cursor-pointer max-w-26 max-h-20"
                      onClick={() => window.open(file.url, '_blank')}
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 border border-border rounded-2xl p-2 px-3 text-xs font-medium max-w-70 bg-surface text-primary shadow-sm hover:bg-muted/40 transition-colors">
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate flex-1 max-w-50 text-muted-foreground font-medium">{file.name}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 2. Render Text Bubble / Typing Indicator */}
        {(msg.text || (!isUser && (!msg.thoughts || msg.thoughts.length === 0))) && (
          <div className={cn(
            "flex flex-col gap-1 w-full",
            isUser ? "items-end" : "items-start"
          )}>
            <div className={cn(
              "px-4 py-3 rounded-3xl leading-relaxed min-h-9.5 flex flex-col justify-center",
              isUser
                ? "bg-secondary text-primary-foreground rounded-tr-none"
                : "text-primary rounded-tl-none w-full"
            )}>
              {msg.text ? (
                <div className="w-full wrap-break-word">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath, remarkBreaks, remarkEmoji]}
                    rehypePlugins={[
                      [rehypeKatex, { throwOnError: false, errorColor: '#cc0000', strict: 'ignore' }],
                      [rehypeExternalLinks, { target: '_blank', rel: ['noopener', 'noreferrer'] }]
                    ]}
                    components={markdownComponents}
                  >
                    {preprocessMath(msg.text)}
                  </ReactMarkdown>
                </div>
              ) : (
                <div className="flex gap-2 items-baseline py-1 px-1">
                  <div className="flex items-center gap-1.25">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-custom-bounce delay-1" />
                    <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-custom-bounce delay-2" />
                    <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-custom-bounce" />
                  </div>
                </div>
              )}
            </div>

            {msg.text && (
              <div className={cn(
                "flex items-center gap-2 px-1 select-none transition-opacity duration-200",
                isTTSActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}>
                <CopyButton text={msg.text} />
                {!isUser && <TTSButton messageId={msg.id} text={msg.text} onActiveStateChange={setIsTTSActive} />}
              </div>
            )}
          </div>
        )}

        {/* 3. Render thoughts if text is empty and there are thoughts */}
        {!msg.text && !isUser && msg.thoughts && msg.thoughts.length > 0 && (
          <ThoughtsSummary thoughts={msg.thoughts} />
        )}
      </div>
    </div>
  );
});


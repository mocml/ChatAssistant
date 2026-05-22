import React, { useState, useRef, useEffect } from 'react';
import { useChatStore } from '../../store/useChatStore';
import { chatApi } from '../../api/chat';
import { ArrowUp, Mic, Paperclip, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { MessageItem } from './components/MessageItem';

export const ChatArea: React.FC = () => {
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const activeConversation = useChatStore((state) =>
    state.conversations.find((c) => c.id === state.activeConversationId)
  );
  const user = useAuthStore((state) => state.user);
  const addMessage = useChatStore((state) => state.addMessage);
  const updateLastAIMessage = useChatStore((state) => state.updateLastAIMessage);
  const setApiConversationId = useChatStore((state) => state.setApiConversationId);
  const fetchHistory = useChatStore((state) => state.fetchHistory);
  const addConversation = useChatStore((state) => state.addConversation);
  const promoteTempConversation = useChatStore((state) => state.promoteTempConversation);

  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const apiConversationId = activeConversation?.apiConversationId;
  const historyLoaded = activeConversation?.historyLoaded;
  const userId = user?.userId;

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      if (!activeConversationId || !userId) return;

      const apiId = apiConversationId ||
        (activeConversationId.includes('-') && activeConversationId.length === 36 ? activeConversationId : null);

      if (apiId && !historyLoaded) {
        setIsLoadingHistory(true);
        try {
          await fetchHistory(userId, activeConversationId, apiId);
        } catch (error) {
          console.error("Failed to load chat history:", error);
        } finally {
          if (active) {
            setIsLoadingHistory(false);
          }
        }
      } else {
        setIsLoadingHistory(false);
      }
    };

    loadHistory();
    return () => {
      active = false;
    };
  }, [activeConversationId, userId, apiConversationId, historyLoaded, fetchHistory]);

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

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (activeConversation?.messages?.length) {
      scrollToBottom('smooth');
    }
  }, [activeConversation?.messages?.length]);

  const lastMessageText = activeConversation?.messages?.[activeConversation.messages.length - 1]?.text;
  const lastMessageSender = activeConversation?.messages?.[activeConversation.messages.length - 1]?.sender;

  useEffect(() => {
    if (activeConversation?.messages?.length && lastMessageSender === 'ai') {
      scrollToBottom('auto');
    }
  }, [lastMessageText, lastMessageSender, activeConversation?.messages?.length]);

  const handleSend = async () => {
    const trimmedInput = inputText.trim();
    if (!trimmedInput || isTyping || !user) return;

    let targetConvId = activeConversationId;
    const isNewChat = !targetConvId || !activeConversation;
    if (isNewChat) {
      // Use the first 25 characters of the input as the title
      const title = trimmedInput.length > 25 ? `${trimmedInput.slice(0, 25)}...` : trimmedInput;
      targetConvId = addConversation(title);
    }

    // Clear input immediately so user cannot double-submit and the field clears instantly
    setInputText('');

    // Add user message
    addMessage(targetConvId, {
      text: trimmedInput,
      sender: 'user',
    });

    setIsTyping(true);
    let hasStartedStreaming = false;
    let accumulatedAnswer = '';
    let receivedDifyId = '';

    try {
      // Add empty placeholder message first for the AI
      addMessage(targetConvId, {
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
          updateLastAIMessage(targetConvId!, accumulatedAnswer);
        },
        (difyId) => {
          setApiConversationId(targetConvId!, difyId);
          receivedDifyId = difyId;
        }
      );

      if (isNewChat && receivedDifyId) {
        await promoteTempConversation(targetConvId!, receivedDifyId, user.userId);
      }
    } catch (error) {
      console.error('Streaming error:', error);
      if (accumulatedAnswer) {
        // We already have some response, just append error text or keep it
        updateLastAIMessage(
          targetConvId!,
          accumulatedAnswer + "\n\n[Đã xảy ra lỗi kết nối mất luồng stream]"
        );
      } else {
        updateLastAIMessage(
          targetConvId!,
          "Xin lỗi, đã có lỗi xảy ra. Vui lòng thử lại."
        );
      }
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background relative">
      {isLoadingHistory && <div className="progress-bar-line" />}

      <header className=' relative'>
        <div className='mask-b-from-60% blur-md w-full h-10 bg-background absolute -bottom-6' />
        <div className='mask-b-from-50% blur-md w-full h-12 bg-background absolute -bottom-8' />
        <div className='mask-b-from-40% blur-md w-full h-14 bg-background absolute -bottom-10' />
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 w-full">
        {!activeConversation || !activeConversation.messages || activeConversation.messages.length === 0 ? (
          <div className="h-full w-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-12">
            <div className="h-16 w-16 bg-muted/30 rounded-2xl flex items-center justify-center mb-6 shadow-sm border border-border/20">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-3xl font-semibold tracking-tight text-primary mb-3">
              Tôi có thể giúp gì cho bạn hôm nay?
            </h2>
            <p className="text-muted-foreground text-sm max-w-md">
              Bắt đầu cuộc trò chuyện mới bằng cách gửi một tin nhắn bên dưới. Tôi có thể hỗ trợ bạn soạn thảo, giải đáp thắc mắc hoặc phân tích dữ liệu.
            </p>
          </div>
        ) : (
          <div className="w-[70%] mx-auto space-y-6 pt-3">
            {activeConversation.messages.map((msg) => (
              <MessageItem key={msg.id} msg={msg} />
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-6 pb-4 pt-0 relative bg-background w-[80%] self-center">
        <div className='mask-t-from-60% blur-md w-full h-10 bg-background absolute -top-2' />
        <div className='mask-t-from-50% blur-md w-full h-12 bg-background absolute -top-4' />
        <div className='mask-t-from-40% blur-md w-full h-14 bg-background absolute -top-6' />
        <div className="max-w-4xl mx-auto p-3 relative group  rounded-3xl border border-border/40 shadow-sm ">
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!isTyping && inputText.trim()) {
                  handleSend();
                }
              }
            }}
            placeholder="Nhập tin nhắn ở đây..."
            className="w-full p-2 pr-16 outline-none transition-all resize-none text-lg min-h-10 max-h-40 overflow-y-auto scrollbar-none"
          />
          <div className='flex justify-between items-center'>
            <button

              disabled={!inputText.trim() || isTyping}
              className=" p-3 text-primary-foreground cursor-pointer"
            >
              <Paperclip className="size-7 stroke-1.5" />
            </button>
            {
              isTyping
                ?
                <button
                  disabled
                  className="size-11 bg-gray-200 flex items-center justify-center text-primary-foreground rounded-3xl"
                >
                  <div className='size-5 rounded-lg bg-secondary' />
                </button>
                : (
                  <>
                    {!inputText.trim() ? <button
                      disabled
                      className="size-11 flex items-center justify-center cursor-pointer"
                    >
                      <Mic className="size-7 stroke-2 " />
                    </button>
                      :
                      <button
                        onClick={handleSend}
                        disabled={!inputText.trim() || !isTyping}
                        className="size-11 bg-secondary flex items-center cursor-pointer justify-center text-primary-foreground rounded-2xl"
                      >
                        <ArrowUp className="size-7 stroke-2" color='white' />
                      </button>
                    }
                  </>
                )
            }
          </div>
        </div>
        <p className="text-tiny text-muted-foreground text-center mt-1 tracking-wide">
          ChatAssistant có thể mắc sai sót. Hãy kiểm tra lại các thông tin quan trọng.
        </p>
      </div>
    </div>
  );
};

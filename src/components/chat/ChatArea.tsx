import React, { useState, useRef, useEffect } from 'react';
import { useChatStore } from '../../store/useChatStore';
import { chatApi } from '../../api/chat';
import { ArrowUp, Mic, Paperclip, Sparkles, FileText, X, Loader2 } from 'lucide-react';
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
  const addNodeStarted = useChatStore((state) => state.addNodeStarted);
  const addNodeFinished = useChatStore((state) => state.addNodeFinished);

  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  interface UploadedFile {
    id: string;
    name: string;
    type: string;
    size: number;
    url?: string;
  }

  interface UploadingFile {
    tempId: string;
    name: string;
  }

  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [uploadingQueue, setUploadingQueue] = useState<UploadingFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const currentTaskIdRef = useRef<string | null>(null);
  const lastMessageIdRef = useRef<string | null>(null);
  const lastFetchedMessageIdRef = useRef<string | null>(null);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);

  const handleCancel = async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsTyping(false);
      setSuggestedQuestions([]);
    }

    const taskId = currentTaskIdRef.current;
    if (taskId && user?.userId) {
      try {
        console.log('Stopping backend task:', taskId);
        await chatApi.stopChatResponse(taskId, user.userId);
      } catch (error) {
        console.error('Failed to stop chat response on backend:', error);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !user?.userId) return;

    const fileList = Array.from(files);

    // 1. Create temporary queue items to show dashed loaders immediately
    const newUploadingItems = fileList.map((f, index) => ({
      tempId: `${Date.now()}-${index}-${Math.random().toString(36).substring(2, 6)}`,
      name: f.name,
    }));

    setUploadingQueue((prev) => [...prev, ...newUploadingItems]);

    // Reset the file input immediately so the user can select more files if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    // 2. Upload files one-by-one sequentially
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const tempItem = newUploadingItems[i];

      try {
        let fileType = 'document';
        if (file.type.startsWith('image/')) {
          fileType = 'image';
        } else if (file.type.startsWith('audio/')) {
          fileType = 'audio';
        } else if (file.type.startsWith('video/')) {
          fileType = 'video';
        }

        const result = await chatApi.uploadFile(user.userId, file);

        let previewUrl = undefined;
        if (fileType === 'image') {
          previewUrl = URL.createObjectURL(file);
        }

        setUploadedFiles((prev) => [
          ...prev,
          {
            id: result.id,
            name: file.name,
            type: fileType,
            size: file.size,
            url: previewUrl,
          },
        ]);
      } catch (error) {
        console.error('File upload failed for', file.name, error);
        alert(`Không thể tải file "${file.name}" lên. Vui lòng thử lại!`);
      } finally {
        // Remove this specific file from the uploading queue
        setUploadingQueue((prev) => prev.filter((item) => item.tempId !== tempItem.tempId));
      }
    }
  };

  const handleRemoveFile = (index: number) => {
    setUploadedFiles((prev) => {
      const target = prev[index];
      if (target.url) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const apiConversationId = activeConversation?.apiConversationId;
  const historyLoaded = activeConversation?.historyLoaded;
  const userId = user?.userId;

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      if (!activeConversationId || !userId) return;

      const apiId = apiConversationId ||
        (activeConversationId && !activeConversationId.startsWith('temp-') ? activeConversationId : null);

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

  useEffect(() => {
    setSuggestedQuestions([]);
  }, [activeConversationId]);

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

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText && typeof overrideText === 'string') ? overrideText : inputText;
    const trimmedInput = textToSend.trim();
    if ((!trimmedInput && uploadedFiles.length === 0) || isTyping || !user) return;

    let targetConvId = activeConversationId;
    const isNewChat = !targetConvId || !activeConversation;
    if (isNewChat) {
      const title = trimmedInput
        ? (trimmedInput.length > 25 ? `${trimmedInput.slice(0, 25)}...` : trimmedInput)
        : (uploadedFiles[0]?.name || 'Hội thoại mới');
      targetConvId = addConversation(title);
    }

    if (overrideText === undefined) {
      setInputText('');
    }
    const sentFiles = [...uploadedFiles];
    setUploadedFiles([]);
    setSuggestedQuestions([]);

    // Add user message
    addMessage(targetConvId, {
      text: trimmedInput,
      sender: 'user',
      files: sentFiles,
    });

    setIsTyping(true);
    let hasStartedStreaming = false;
    let accumulatedAnswer = '';
    let receivedDifyId = '';

    // Cancel any ongoing streaming request before starting a new one
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    currentTaskIdRef.current = null;
    lastMessageIdRef.current = null;
    lastFetchedMessageIdRef.current = null;

    // Helper to safely trigger suggestion fetching when both message_id is known AND AI finished thinking and started typing
    const fetchSuggestionsIfNeeded = (msgId: string) => {
      if (msgId && hasStartedStreaming && msgId !== lastFetchedMessageIdRef.current && user?.userId) {
        lastFetchedMessageIdRef.current = msgId;
        console.log('Pre-fetching suggested questions in background:', msgId);
        chatApi.getSuggestedQuestions(msgId, user.userId)
          .then((suggestions) => {
            // Guard against race conditions where the user has cancelled the stream in the meantime
            if (!controller.signal.aborted) {
              setSuggestedQuestions(suggestions);
            }
          })
          .catch((err) => {
            console.error('Background pre-fetching of suggestions failed:', err);
          });
      }
    };

    try {
      // Add empty placeholder message first for the AI
      addMessage(targetConvId, {
        text: '',
        sender: 'ai',
      });
      const difyConversationId = activeConversation?.apiConversationId ||
        (activeConversationId && !activeConversationId.startsWith('temp-') ? activeConversationId : null);
      const difyFiles = sentFiles.map(f => ({
        type: f.type,
        transfer_method: 'local_file' as const,
        url: '',
        upload_file_id: f.id,
      }));

      await chatApi.getChatResponseStream(
        user.userId,
        trimmedInput,
        difyConversationId,
        difyFiles,

        (chunk) => {
          if (!hasStartedStreaming) {
            hasStartedStreaming = true;
            setIsTyping(false);
            // Trigger pre-fetching if messageId is already parsed/known
            if (lastMessageIdRef.current) {
              fetchSuggestionsIfNeeded(lastMessageIdRef.current);
            }
          }
          accumulatedAnswer += chunk;
          updateLastAIMessage(targetConvId!, accumulatedAnswer);
        },
        (difyId) => {
          setApiConversationId(targetConvId!, difyId);
          receivedDifyId = difyId;
        },
        (nodeData) => {
          addNodeStarted(targetConvId!, nodeData);
        },
        (nodeData) => {
          addNodeFinished(targetConvId!, nodeData);
        },
        (taskId) => {
          currentTaskIdRef.current = taskId;
        },
        (messageId) => {
          lastMessageIdRef.current = messageId;
          // Trigger pre-fetching, which checks if thinking is also finished
          fetchSuggestionsIfNeeded(messageId);
        },
        controller.signal
      );

      if (isNewChat && receivedDifyId) {
        await promoteTempConversation(targetConvId!, receivedDifyId, user.userId);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('Stream request was aborted by user');
        if (accumulatedAnswer) {
          updateLastAIMessage(targetConvId!, accumulatedAnswer + "\n\n*[Đã dừng phản hồi]*");
        } else {
          updateLastAIMessage(targetConvId!, "*[Đã dừng phản hồi]*");
        }
        return;
      }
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
      abortControllerRef.current = null;
    }
  };

  const handleSuggestionClick = (question: string) => {
    setSuggestedQuestions([]);
    handleSend(question);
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

        {/* Suggestion Chips */}
        {suggestedQuestions.length > 0 && !isTyping && (
          <div className="max-w-4xl flex justify-center mx-auto w-full my-2 animate-in fade-in slide-in-from-bottom-2 duration-300 relative z-10">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2 justify-start">
                {suggestedQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSuggestionClick(q)}
                    className="text-left font-normal px-4 py-2.5 rounded-2xl bg-muted hover:bg-muted border border-border/40 shadow-xs hover:border-border text-primary transition-all duration-200 cursor-pointer active:scale-[0.98] animate-in fade-in"
                    style={{ animationDelay: `${idx * 50}ms` }}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Input Text Box Container */}
        <div className="max-w-4xl mx-auto p-3 relative group w-full rounded-3xl border border-border/40 bg-surface shadow-sm flex flex-col gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!isTyping && uploadingQueue.length === 0 && (inputText.trim() || uploadedFiles.length > 0)) {
                  handleSend();
                }
              }
            }}
            placeholder="Nhập tin nhắn ở đây..."
            className="w-full p-2 outline-none transition-all resize-none text-lg min-h-10 max-h-40 overflow-y-auto scrollbar-none bg-transparent"
          />

          {/* File Attachment Previews (INSIDE the boxchat border) */}
          {(uploadedFiles.length > 0 || uploadingQueue.length > 0) && (
            <div className="flex flex-wrap gap-2 px-2 w-full animate-in fade-in duration-200 z-10 border-t border-border/10">
              {uploadedFiles.map((file, idx) => (
                <div
                  key={file.id}
                  className="flex items-center gap-2 bg-muted/60 hover:bg-muted border border-border/40 rounded-xl p-1.5 pr-2.5 max-w-50 text-xs font-medium relative group/chip transition-all shrink-0"
                >
                  {file.type === 'image' && file.url ? (
                    <img
                      src={file.url}
                      alt={file.name}
                      className="size-7 rounded-lg object-cover bg-surface"
                    />
                  ) : (
                    <div className="size-7 rounded-lg bg-surface flex items-center justify-center border border-border/30">
                      <FileText className="size-4 text-muted-foreground" />
                    </div>
                  )}
                  <span className="truncate flex-1 max-w-30 text-muted-foreground">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(idx)}
                    className="p-0.5 rounded-full hover:bg-muted-foreground/20 text-muted-foreground cursor-pointer flex items-center justify-center transition-colors shrink-0"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {uploadingQueue.map((item) => (
                <div key={item.tempId} className="flex items-center gap-2 bg-muted/30 border border-border/20 border-dashed rounded-xl p-1.5 pr-3 max-w-[180px] text-xs font-medium transition-all shrink-0 select-none">
                  <div className="size-7 rounded-lg bg-surface flex items-center justify-center">
                    <Loader2 className="size-4 text-secondary animate-spin" />
                  </div>
                  <span className="text-muted-foreground truncate max-w-25">{item.name}</span>
                </div>
              ))}
            </div>
          )}

          <div className='flex justify-between items-center'>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isTyping}
              className="p-3 text-muted-foreground hover:text-primary transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Paperclip className="size-5 stroke-1.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              className="hidden"
              accept="*/*"
              multiple
            />
            {
              isTyping
                ?
                <button
                  onClick={handleCancel}
                  type="button"
                  className="size-10 bg-secondary flex items-center justify-center text-primary-foreground rounded-2xl cursor-pointer hover:scale-[1.03] transition-all hover:bg-secondary/90 shrink-0 shadow-sm"
                  title="Dừng phản hồi"
                >
                  <div className='size-3.5 bg-white rounded-[2px]' />
                </button>
                : (
                  <>
                    {(!inputText.trim() && uploadedFiles.length === 0) ? (
                      <button
                        disabled
                        className="size-11 flex items-center justify-center cursor-pointer text-muted-foreground/45"
                      >
                        <Mic className="size-6 stroke-2 " />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleSend()}
                        disabled={isTyping || uploadingQueue.length > 0}
                        className="size-10 bg-secondary flex items-center cursor-pointer justify-center text-primary-foreground rounded-2xl transition-all hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="size-6 stroke-2" color='white' />
                      </button>
                    )}
                  </>
                )
            }
          </div>
        </div>
      </div>
    </div>
  );
};

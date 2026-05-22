import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { type Message } from '../../../api/chat';
import { CodeBlock } from './CodeBlock';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const MessageItem = memo(({ msg }: { msg: Message }) => {
  return (
    <div
      className={cn(
        "flex gap-4 w-full",
        msg.sender === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
      )}
    >
      <div className={cn(
        "px-4 py-3 rounded-3xl leading-relaxed min-h-9.5 flex items-center",
        msg.sender === 'ai'
          ? "text-primary rounded-tl-none w-full"
          : "bg-secondary text-primary-foreground rounded-tr-none max-w-[80%]"
      )}>
        {msg.text ? (
          <div className="w-full wrap-break-word">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ children }) => <h1 className={cn("text-xl font-semibold mt-4 mb-2 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</h1>,
                h2: ({ children }) => <h2 className={cn("text-lg font-semibold mt-3 mb-2 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</h2>,
                h3: ({ children }) => <h3 className={cn("text-base font-semibold mt-2 mb-1 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</h3>,
                strong: ({ children }) => <strong className={cn("text-lg font-semibold mt-2 mb-1 first:mt-0", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</strong>,
                p: ({ children }) => <p className={cn("text-lg mb-2 last:mb-0 leading-relaxed", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</p>,
                em: ({ children }) => <em className={cn("text-lg mb-2 last:mb-0 leading-relaxed", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</em>,
                ul: ({ children }) => <ul className={cn("list-disc pl-5 mb-2 space-y-1", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</ul>,
                ol: ({ children }) => <ol className={cn("list-decimal pl-5 mb-2 space-y-1", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</ol>,
                li: ({ children }) => <li className={cn("text-lg", msg.sender === 'user' ? "text-primary-foreground" : "text-primary")}>{children}</li>,
                code: ({ className, children, ...props }) => {
                  const match = /language-(\w+)/.exec(className || '');
                  const isInline = !match;
                  return isInline ? (
                    <code className={cn("px-1.5 py-0.5 rounded text-lg font-mono font-medium mx-0.5", msg.sender === 'user' ? "bg-primary-foreground/20 text-primary-foreground" : "bg-primary/10 text-primary")} {...props}>
                      {children}
                    </code>
                  ) : (
                    <CodeBlock language={match ? match[1] : ''} value={String(children).replace(/\n$/, '')} />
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
        ) : (
          <div className="flex gap-2 items-baseline py-1 px-1">
            <div className=" text-muted-foreground text-sm italic">
              AI đang suy nghĩ
            </div>
            <div className='flex items-center gap-1'>
              <span className="h-1.5 w-1.5 rounded-full bg-primary/50 animate-bounce [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-primary/50 animate-bounce [animation-delay:-0.1.55s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-primary/50 animate-bounce" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

MessageItem.displayName = 'MessageItem';

import { useState, useEffect, memo } from 'react';
import { Check, Copy } from 'lucide-react';
import { createHighlighter, type Highlighter } from 'shiki';

let shikiHighlighter: Highlighter | null = null;
let shikiPromise: Promise<Highlighter> | null = null;

const SUPPORTED_LANGS = [
  'javascript', 'typescript', 'python', 'bash', 'sh',
  'html', 'css', 'json', 'markdown', 'text', 'sql',
  'go', 'rust', 'c', 'cpp', 'java', 'ruby', 'php',
  'yaml', 'toml', 'dockerfile'
];

const getShikiHighlighter = (): Promise<Highlighter> => {
  if (shikiHighlighter) return Promise.resolve(shikiHighlighter);
  if (!shikiPromise) {
    shikiPromise = createHighlighter({
      themes: ['one-light', 'synthwave-84'],
      langs: SUPPORTED_LANGS,
    }).then((hl) => {
      shikiHighlighter = hl;
      return hl;
    });
  }
  return shikiPromise;
};

// Start preloading Shiki immediately in the background
getShikiHighlighter().catch((err) => {
  console.error('Failed to pre-load Shiki:', err);
});

export const CodeBlock = memo(({ language, value }: { language: string; value: string }) => {
  const [copied, setCopied] = useState(false);

  // Normalize language name
  const normalizedLang = (language || 'text').toLowerCase();
  const langMap: Record<string, string> = {
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    sh: 'bash',
    bash: 'bash',
    html: 'html',
    css: 'css',
    json: 'json',
    md: 'markdown',
  };
  const lang = langMap[normalizedLang] || normalizedLang;

  // Keep track of loaded languages to force re-render when a new language is dynamically loaded
  const [loadedLangs, setLoadedLangs] = useState<string[]>(() =>
    shikiHighlighter ? shikiHighlighter.getLoadedLanguages() : []
  );

  // Synchronous highlighting inside the render cycle if Shiki highlighter is ready and the language is loaded
  let syncHtml = '';
  let isHighlighted = false;

  if (shikiHighlighter && loadedLangs.includes(lang)) {
    try {
      syncHtml = shikiHighlighter.codeToHtml(value, {
        lang,
        theme: 'one-light',
      });
      isHighlighted = true;
    } catch (e) {
      console.error('Synchronous Shiki highlight error:', e);
    }
  }

  // Fallback state for asynchronous highlighting (used only when highlighter/language is loading)
  const [asyncHtml, setAsyncHtml] = useState('');

  const finalHtml = isHighlighted ? syncHtml : asyncHtml;

  // Extract foreground color synchronously from the active HTML
  let fgColor = '#383638';

  if (finalHtml) {
    const fgMatch = finalHtml.match(/color:\s*([^;"]+)/i);
    if (fgMatch) fgColor = fgMatch[1];
  }

  // Asynchronous effect to handle initial highlighter loading and dynamic language requests
  useEffect(() => {
    let active = true;

    const runHighlight = async () => {
      try {
        const hl = await getShikiHighlighter();
        if (!active) return;

        // Keep local state in sync with loaded languages
        setLoadedLangs(hl.getLoadedLanguages());

        // Load language dynamically if it's not preloaded
        if (!hl.getLoadedLanguages().includes(lang)) {
          try {
            await hl.loadLanguage(lang as any);
            if (!active) return;
            setLoadedLangs(hl.getLoadedLanguages());
          } catch (e) {
            console.warn(`Failed to load language: ${lang}, falling back to text`, e);
          }
        }

        // Highlight asynchronously as fallback
        const highlightedHtml = hl.codeToHtml(value, {
          lang: hl.getLoadedLanguages().includes(lang) ? lang : 'text',
          theme: 'one-light',
        });

        if (!active) return;
        setAsyncHtml(highlightedHtml);
      } catch (err) {
        console.error('Shiki async rendering error:', err);
      }
    };

    runHighlight();

    return () => {
      active = false;
    };
  }, [value, lang]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  return (
    <div className="my-3 rounded-4xl overflow-hidden border border-black/8 text-left w-full transition-all duration-300 bg-[#f3f3f3]">
      <div
        className="flex items-center justify-between px-6 py-3 border-b border-black/8 bg-black/8 text-xs font-semibold"
        style={{ color: fgColor }}
      >
        <span className="uppercase tracking-wider opacity-85 font-medium">{language || 'code'}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 hover:opacity-100 py-0.5 px-1.5 rounded cursor-pointer transition-opacity"
          style={{ color: fgColor }}
        >
          {copied ? (
            <>
              <Check className="size-4" />
              <span className='font-normal'>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="size-4" />
              <span className='font-normal'>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="text-lg leading-relaxed overflow-x-auto w-full p-4">
        {!finalHtml ? (
          <pre className="scrollbar-none m-0 p-0 text-sm font-mono opacity-80" style={{ color: fgColor }}>
            <code>{value}</code>
          </pre>
        ) : (
          <div
            className="shiki-container text-sm font-mono"
            dangerouslySetInnerHTML={{ __html: finalHtml }}
          />
        )}
      </div>
    </div>
  );
});

CodeBlock.displayName = 'CodeBlock';

import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { downloadTextFile } from '../utils/crypto';

interface CodeBlockProps {
  title?: string;
  code: string;
  language?: string;
  filename?: string;
  showLineNumbers?: boolean;
  maxHeightClass?: string;
}

export function CodeBlock({
  title,
  code,
  language = 'rust',
  filename,
  showLineNumbers = true,
  maxHeightClass = '',
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    if (!filename) return;
    const base = filename.split('/').pop() ?? filename;
    downloadTextFile(base, code);
  };

  const lines = code.split('\n');

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
      {(title || filename) && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[12.5px] font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
              {title ?? filename}
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono whitespace-nowrap shrink-0">
              {language}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {filename && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Download file"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
      <div className={`overflow-auto ${maxHeightClass}`}>
        <pre className="py-3.5 text-[12.5px] leading-[1.6] font-mono text-slate-800 dark:text-slate-200">
          {showLineNumbers ? (
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50">
                    <td className="select-none text-right pr-4 pl-4 w-12 text-slate-400 dark:text-slate-600 align-top tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="pr-4 whitespace-pre">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <code className="block px-4 whitespace-pre">{code}</code>
          )}
        </pre>
      </div>
    </div>
  );
}

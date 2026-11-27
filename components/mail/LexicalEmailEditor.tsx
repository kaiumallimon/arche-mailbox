"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  COMMAND_PRIORITY_LOW,
  FORMAT_TEXT_COMMAND,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type LexicalNode,
} from "lexical";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { HorizontalRulePlugin } from "@lexical/react/LexicalHorizontalRulePlugin";
import {
  HorizontalRuleNode,
  INSERT_HORIZONTAL_RULE_COMMAND,
} from "@lexical/react/LexicalHorizontalRuleNode";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import {
  $createHeadingNode,
  $createQuoteNode,
  $isHeadingNode,
  $isQuoteNode,
  HeadingNode,
  QuoteNode,
} from "@lexical/rich-text";
import { $createCodeNode, $isCodeNode, CodeNode } from "@lexical/code";
import {
  $isListNode,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  ListItemNode,
  ListNode,
  REMOVE_LIST_COMMAND,
} from "@lexical/list";
import { $isLinkNode, AutoLinkNode, LinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import { $setBlocksType } from "@lexical/selection";
import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import { TRANSFORMERS } from "@lexical/markdown";
import { $getNearestNodeOfType, mergeRegister } from "@lexical/utils";
import {
  Bold,
  Italic,
  Underline,
  Code,
  List,
  ListOrdered,
  Link2,
  Undo2,
  Redo2,
  Heading1,
  Heading2,
  Quote,
  Minus,
  Pilcrow,
  FileCode2,
} from "lucide-react";

const EDITOR_THEME = {
  paragraph: "mb-1.5 last:mb-0",
  quote:
    "border-s-2 border-[#123D35] dark:border-[#00F5A0] ps-3 text-[var(--text-secondary)] italic my-2",
  heading: {
    h1: "text-xl font-bold tracking-tight mb-2 mt-1",
    h2: "text-base font-semibold tracking-tight mb-1.5 mt-1",
    h3: "text-sm font-semibold mb-1",
  },
  code: "block font-mono text-xs bg-[var(--bg-app)] border border-[var(--border-hairline)] rounded-lg p-3 my-2 overflow-x-auto",
  list: {
    ul: "list-disc ms-5 my-1.5",
    ol: "list-decimal ms-5 my-1.5",
    listitem: "my-0.5",
    nested: {
      listitem: "list-none",
    },
  },
  link: "text-[#123D35] dark:text-[#00F5A0] underline cursor-pointer",
  text: {
    bold: "font-semibold",
    italic: "italic",
    underline: "underline",
    strikethrough: "line-through",
    code: "font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-surface-hover)] text-[#123D35] dark:text-[#00F5A0]",
  },
};

type BlockType = "paragraph" | "h1" | "h2" | "quote" | "code" | "bullet" | "number";

interface SlashOption {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string }>;
  run: (editor: ReturnType<typeof useLexicalComposerContext>[0]) => void;
}

const SLASH_OPTIONS: SlashOption[] = [
  {
    id: "text",
    title: "Text",
    description: "Plain paragraph block",
    keywords: ["text", "paragraph", "p"],
    icon: Pilcrow,
    run: (editor) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createParagraphNode());
        }
      });
    },
  },
  {
    id: "h1",
    title: "Heading 1",
    description: "Large section heading",
    keywords: ["h1", "heading", "title", "large"],
    icon: Heading1,
    run: (editor) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createHeadingNode("h1"));
        }
      });
    },
  },
  {
    id: "h2",
    title: "Heading 2",
    description: "Medium section heading",
    keywords: ["h2", "heading", "subtitle", "medium"],
    icon: Heading2,
    run: (editor) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createHeadingNode("h2"));
        }
      });
    },
  },
  {
    id: "bullet",
    title: "Bulleted list",
    description: "Create a simple bulleted list",
    keywords: ["bullet", "list", "ul", "unordered"],
    icon: List,
    run: (editor) => {
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
    },
  },
  {
    id: "number",
    title: "Numbered list",
    description: "Create a list with numbering",
    keywords: ["number", "ordered", "list", "ol"],
    icon: ListOrdered,
    run: (editor) => {
      editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
    },
  },
  {
    id: "quote",
    title: "Quote",
    description: "Capture a quote or callout",
    keywords: ["quote", "blockquote", "callout"],
    icon: Quote,
    run: (editor) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createQuoteNode());
        }
      });
    },
  },
  {
    id: "code",
    title: "Code block",
    description: "Capture a code snippet",
    keywords: ["code", "snippet", "pre"],
    icon: FileCode2,
    run: (editor) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          $setBlocksType(selection, () => $createCodeNode());
        }
      });
    },
  },
  {
    id: "divider",
    title: "Divider",
    description: "Visually divide blocks",
    keywords: ["divider", "hr", "line", "separator"],
    icon: Minus,
    run: (editor) => {
      editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined);
    },
  },
];

function SlashCommandPlugin({
  containerRef,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [editor] = useLexicalComposerContext();
  const [query, setQuery] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const filtered = useMemo(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    if (!q) return SLASH_OPTIONS;
    return SLASH_OPTIONS.filter(
      (opt) =>
        opt.title.toLowerCase().includes(q) ||
        opt.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  const selectOption = useCallback(
    (option: SlashOption) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection) && selection.isCollapsed()) {
          const anchor = selection.anchor;
          const node = anchor.getNode();
          const text = node.getTextContent();
          const offset = anchor.offset;
          const before = text.slice(0, offset);
          const slashMatch = before.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
          if (slashMatch) {
            const matchStart = offset - slashMatch[1].length - 1;
            selection.setTextNodeRange(
              node as never,
              matchStart,
              node as never,
              offset
            );
            selection.removeText();
          }
        }
      });
      option.run(editor);
      setQuery(null);
      setSelectedIndex(0);
    },
    [editor]
  );

  useEffect(() => {
    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          const selection = $getSelection();
          if (!$isRangeSelection(selection) || !selection.isCollapsed()) {
            setQuery(null);
            return;
          }
          const node = selection.anchor.getNode();
          const text = node.getTextContent();
          const before = text.slice(0, selection.anchor.offset);
          const match = before.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
          if (!match) {
            setQuery(null);
            return;
          }
          setQuery(match[1]);
          setSelectedIndex(0);

          const domSel = window.getSelection();
          const container = containerRef.current;
          if (domSel && domSel.rangeCount > 0 && container) {
            const range = domSel.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            const cRect = container.getBoundingClientRect();
            setCoords({
              top: rect.bottom - cRect.top + container.scrollTop + 6,
              left: Math.max(8, Math.min(rect.left - cRect.left, cRect.width - 240)),
            });
          }
        });
      }),
      editor.registerCommand(
        KEY_ARROW_DOWN_COMMAND,
        (e) => {
          if (query === null || filtered.length === 0) return false;
          e.preventDefault();
          setSelectedIndex((i) => (i + 1) % filtered.length);
          return true;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_ARROW_UP_COMMAND,
        (e) => {
          if (query === null || filtered.length === 0) return false;
          e.preventDefault();
          setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length);
          return true;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        (e) => {
          if (query === null || filtered.length === 0) return false;
          e?.preventDefault();
          selectOption(filtered[selectedIndex] || filtered[0]);
          return true;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_ESCAPE_COMMAND,
        () => {
          if (query === null) return false;
          setQuery(null);
          return true;
        },
        COMMAND_PRIORITY_LOW
      )
    );
  }, [editor, containerRef, query, filtered, selectedIndex, selectOption]);

  if (query === null || !coords || filtered.length === 0) return null;

  return (
    <div
      style={{ top: coords.top, left: coords.left }}
      className="absolute z-50 w-60 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-dropdown p-1.5"
      onMouseDown={(e) => e.preventDefault()}
    >
      <p className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
        Insert block
      </p>
      <div className="max-h-56 overflow-y-auto space-y-0.5">
        {filtered.map((opt, idx) => {
          const Icon = opt.icon;
          const active = idx === selectedIndex;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => selectOption(opt)}
              className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0]"
                  : "text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              }`}
            >
              <span className="size-7 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-app)] flex items-center justify-center shrink-0">
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium leading-tight">{opt.title}</span>
                <span className="block text-[10px] text-[var(--text-muted)] truncate">
                  {opt.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const [blockType, setBlockType] = useState<BlockType>("paragraph");
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isCode, setIsCode] = useState(false);
  const [isLink, setIsLink] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const updateToolbar = useCallback(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      setIsBold(selection.hasFormat("bold"));
      setIsItalic(selection.hasFormat("italic"));
      setIsUnderline(selection.hasFormat("underline"));
      setIsCode(selection.hasFormat("code"));

      const anchorNode = selection.anchor.getNode();
      const element =
        anchorNode.getKey() === "root"
          ? anchorNode
          : anchorNode.getTopLevelElementOrThrow();

      if ($isListNode(element)) {
        const parentList = $getNearestNodeOfType<ListNode>(anchorNode, ListNode);
        const type = parentList ? parentList.getListType() : element.getListType();
        setBlockType(type === "number" ? "number" : "bullet");
      } else if ($isHeadingNode(element)) {
        const tag = element.getTag();
        setBlockType(tag === "h1" ? "h1" : "h2");
      } else if ($isQuoteNode(element)) {
        setBlockType("quote");
      } else if ($isCodeNode(element)) {
        setBlockType("code");
      } else {
        setBlockType("paragraph");
      }

      const parent = anchorNode.getParent();
      setIsLink($isLinkNode(parent) || $isLinkNode(anchorNode));
    }
  }, []);

  useEffect(() => {
    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          updateToolbar();
        });
      }),
      editor.registerCommand(
        CAN_UNDO_COMMAND,
        (payload) => {
          setCanUndo(payload);
          return false;
        },
        COMMAND_PRIORITY_CRITICAL
      ),
      editor.registerCommand(
        CAN_REDO_COMMAND,
        (payload) => {
          setCanRedo(payload);
          return false;
        },
        COMMAND_PRIORITY_CRITICAL
      )
    );
  }, [editor, updateToolbar]);

  function toggleHeading(tag: "h1" | "h2") {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        if (blockType === tag) {
          $setBlocksType(selection, () => $createParagraphNode());
        } else {
          $setBlocksType(selection, () => $createHeadingNode(tag));
        }
      }
    });
  }

  function toggleQuote() {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        if (blockType === "quote") {
          $setBlocksType(selection, () => $createParagraphNode());
        } else {
          $setBlocksType(selection, () => $createQuoteNode());
        }
      }
    });
  }

  function toggleBulletList() {
    if (blockType === "bullet") {
      editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
    } else {
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
    }
  }

  function toggleNumberList() {
    if (blockType === "number") {
      editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
    } else {
      editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
    }
  }

  function handleInsertLink() {
    if (isLink) {
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
      return;
    }
    const url = window.prompt("Enter URL (https://...)");
    if (url && /^https?:\/\//i.test(url.trim())) {
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, url.trim());
    }
  }

  const btnClass = (active: boolean, disabled = false) =>
    `p-1.5 rounded transition-colors ${
      disabled
        ? "opacity-40 cursor-not-allowed text-[var(--text-muted)]"
        : active
          ? "bg-[var(--bg-surface-tinted)] text-[#123D35] dark:text-[#00F5A0] cursor-pointer"
          : "hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] cursor-pointer"
    }`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 border-y border-[var(--border-hairline)] bg-[var(--bg-app)]">
      <div className="flex flex-wrap items-center gap-0.5">
        <button
          type="button"
          disabled={!canUndo}
          onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
          className={btnClass(false, !canUndo)}
          title="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
          className={btnClass(false, !canRedo)}
          title="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => toggleHeading("h1")}
          className={btnClass(blockType === "h1")}
          title="Heading 1 (#)"
        >
          <Heading1 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => toggleHeading("h2")}
          className={btnClass(blockType === "h2")}
          title="Heading 2 (##)"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleQuote}
          className={btnClass(blockType === "quote")}
          title="Quote (>)"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold")}
          className={btnClass(isBold)}
          title="Bold (**text**)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic")}
          className={btnClass(isItalic)}
          title="Italic (*text*)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline")}
          className={btnClass(isUnderline)}
          title="Underline"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "code")}
          className={btnClass(isCode)}
          title="Inline code (`code`)"
        >
          <Code className="w-3.5 h-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" aria-hidden="true" />

        <button
          type="button"
          onClick={toggleBulletList}
          className={btnClass(blockType === "bullet")}
          title="Bulleted list (-)"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleNumberList}
          className={btnClass(blockType === "number")}
          title="Numbered list (1.)"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleInsertLink}
          className={btnClass(isLink)}
          title={isLink ? "Remove link" : "Insert link"}
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined)}
          className={btnClass(false)}
          title="Divider"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      </div>

      <span className="hidden sm:inline font-mono text-[10px] text-[var(--text-muted)]">
        Type <kbd className="px-1 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)]">/</kbd> for blocks
      </span>
    </div>
  );
}

function InitialHtmlPlugin({ initialHtml }: { initialHtml: string }) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    editor.update(() => {
      const root = $getRoot();
      root.clear();

      const trimmed = initialHtml.trim();
      if (!trimmed) {
        const p = $createParagraphNode();
        root.append(p);
        p.select();
        return;
      }

      const parser = new DOMParser();
      const dom = parser.parseFromString(trimmed, "text/html");
      const nodes = $generateNodesFromDOM(editor, dom);

      const topParagraph = $createParagraphNode();
      root.append(topParagraph);

      const safeNodes: LexicalNode[] = [];
      let pendingInline: LexicalNode[] = [];

      const flushInline = () => {
        if (pendingInline.length > 0) {
          const p = $createParagraphNode();
          p.append(...pendingInline);
          safeNodes.push(p);
          pendingInline = [];
        }
      };

      for (const node of nodes) {
        if ($isElementNode(node) && !node.isInline()) {
          flushInline();
          safeNodes.push(node);
        } else {
          pendingInline.push(node);
        }
      }
      flushInline();

      if (safeNodes.length > 0) {
        root.append(...safeNodes);
      }

      topParagraph.selectStart();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  return null;
}

export interface LexicalEmailEditorProps {
  editorKey: string;
  initialHtml: string;
  onChange: (html: string, text: string) => void;
}

export function LexicalEmailEditor({
  editorKey,
  initialHtml,
  onChange,
}: LexicalEmailEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const initialConfig = {
    namespace: "ArcheEmailComposer",
    theme: EDITOR_THEME,
    nodes: [
      HeadingNode,
      QuoteNode,
      CodeNode,
      ListNode,
      ListItemNode,
      LinkNode,
      AutoLinkNode,
      HorizontalRuleNode,
    ],
    onError(error: Error) {
      console.error("Lexical editor error:", error);
    },
  };

  return (
    <LexicalComposer key={editorKey} initialConfig={initialConfig}>
      <ToolbarPlugin />
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[220px] overflow-y-auto scrollbar-slim px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]"
      >
        <RichTextPlugin
          contentEditable={
            <ContentEditable className="min-h-[196px] outline-none focus:outline-none" />
          }
          placeholder={
            <div className="pointer-events-none absolute top-3 start-4 text-sm text-[var(--text-muted)] select-none">
              Type &lsquo;/&rsquo; for commands, or start writing…
            </div>
          }
          ErrorBoundary={LexicalErrorBoundary}
        />
        <HistoryPlugin />
        <ListPlugin />
        <LinkPlugin />
        <HorizontalRulePlugin />
        <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
        <SlashCommandPlugin containerRef={containerRef} />
        <InitialHtmlPlugin initialHtml={initialHtml} />
        <OnChangePlugin
          ignoreSelectionChange
          onChange={(editorState, editor) => {
            editorState.read(() => {
              const html = $generateHtmlFromNodes(editor, null);
              const text = $getRoot().getTextContent();
              onChange(html, text);
            });
          }}
        />
      </div>
    </LexicalComposer>
  );
}

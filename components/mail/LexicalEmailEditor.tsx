"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  FORMAT_TEXT_COMMAND,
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
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import {
  $isListNode,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  ListItemNode,
  ListNode,
  REMOVE_LIST_COMMAND,
} from "@lexical/list";
import { $isLinkNode, AutoLinkNode, LinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import { $getNearestNodeOfType, mergeRegister } from "@lexical/utils";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link2,
  Undo2,
  Redo2,
} from "lucide-react";

const EDITOR_THEME = {
  paragraph: "mb-1.5 last:mb-0",
  quote:
    "border-s-2 border-[var(--border-strong)] ps-3 text-[var(--text-secondary)] my-2",
  heading: {
    h1: "text-lg font-semibold mb-2",
    h2: "text-base font-semibold mb-1.5",
    h3: "text-sm font-semibold mb-1",
  },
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
    code: "font-mono text-xs px-1 py-0.5 rounded bg-[var(--bg-surface-hover)]",
  },
};

function ToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [listType, setListType] = useState<"bullet" | "number" | null>(null);
  const [isLink, setIsLink] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const updateToolbar = useCallback(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      setIsBold(selection.hasFormat("bold"));
      setIsItalic(selection.hasFormat("italic"));
      setIsUnderline(selection.hasFormat("underline"));

      const anchorNode = selection.anchor.getNode();
      const element =
        anchorNode.getKey() === "root"
          ? anchorNode
          : anchorNode.getTopLevelElementOrThrow();

      if ($isListNode(element)) {
        const parentList = $getNearestNodeOfType<ListNode>(anchorNode, ListNode);
        const type = parentList ? parentList.getListType() : element.getListType();
        setListType(type === "number" ? "number" : "bullet");
      } else {
        setListType(null);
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

  function toggleBulletList() {
    if (listType === "bullet") {
      editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
    } else {
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
    }
  }

  function toggleNumberList() {
    if (listType === "number") {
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
    <div className="flex items-center gap-1 px-4 py-1.5 border-y border-[var(--border-hairline)] bg-[var(--bg-app)]">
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
        onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold")}
        className={btnClass(isBold)}
        title="Bold"
      >
        <Bold className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic")}
        className={btnClass(isItalic)}
        title="Italic"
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

      <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" aria-hidden="true" />

      <button
        type="button"
        onClick={toggleBulletList}
        className={btnClass(listType === "bullet")}
        title="Bulleted list"
      >
        <List className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={toggleNumberList}
        className={btnClass(listType === "number")}
        title="Numbered list"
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

      // Ensure an empty editable paragraph sits at the top before signature/quote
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
    // Only run on mount (parent passes a fresh `key` per compose session)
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
  const initialConfig = {
    namespace: "ArcheEmailComposer",
    theme: EDITOR_THEME,
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode, AutoLinkNode],
    onError(error: Error) {
      console.error("Lexical editor error:", error);
    },
  };

  return (
    <LexicalComposer key={editorKey} initialConfig={initialConfig}>
      <ToolbarPlugin />
      <div className="relative flex-1 min-h-[220px] max-h-[42vh] overflow-y-auto px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]">
        <RichTextPlugin
          contentEditable={
            <ContentEditable className="min-h-[196px] outline-none focus:outline-none" />
          }
          placeholder={
            <div className="pointer-events-none absolute top-3 start-4 text-sm text-[var(--text-muted)] select-none">
              Write your message…
            </div>
          }
          ErrorBoundary={LexicalErrorBoundary}
        />
        <HistoryPlugin />
        <ListPlugin />
        <LinkPlugin />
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

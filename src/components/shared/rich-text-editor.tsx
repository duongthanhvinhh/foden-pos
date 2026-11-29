"use client";

import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { useTranslations } from "next-intl";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Table as TableIcon,
  Undo2,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { cn } from "@/core/utils";
import { uploadErrorMessage, uploadToStorage } from "@/infrastructure/supabase/upload";

function ToolButton({ onClick, active, label, children, disabled }: { onClick: () => void; active?: boolean; label: string; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40 [&_svg]:size-4",
        active && "bg-secondary text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor, onImage, uploading }: { editor: Editor; onImage?: () => void; uploading: boolean }) {
  const t = useTranslations("editor");
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  return (
    <div className="sticky top-14 z-10 flex flex-wrap gap-0.5 border-b bg-card/95 p-1.5 backdrop-blur" role="toolbar" aria-label={t("toolbar")}>
      <ToolButton label={t("bold")} active={s.bold} onClick={() => chain().toggleBold().run()}><Bold /></ToolButton>
      <ToolButton label={t("italic")} active={s.italic} onClick={() => chain().toggleItalic().run()}><Italic /></ToolButton>
      <ToolButton label={t("strike")} active={s.strike} onClick={() => chain().toggleStrike().run()}><Strikethrough /></ToolButton>
      <ToolButton label={t("inlineCode")} active={s.code} onClick={() => chain().toggleCode().run()}><Code /></ToolButton>
      <span className="mx-1 w-px bg-border" />
      <ToolButton label={t("heading2")} active={s.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}><Heading2 /></ToolButton>
      <ToolButton label={t("heading3")} active={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}><Heading3 /></ToolButton>
      <ToolButton label={t("bulletList")} active={s.bullet} onClick={() => chain().toggleBulletList().run()}><List /></ToolButton>
      <ToolButton label={t("orderedList")} active={s.ordered} onClick={() => chain().toggleOrderedList().run()}><ListOrdered /></ToolButton>
      <ToolButton label={t("quote")} active={s.quote} onClick={() => chain().toggleBlockquote().run()}><Quote /></ToolButton>
      <ToolButton label={t("codeBlock")} active={s.codeBlock} onClick={() => chain().toggleCodeBlock().run()}><SquareCode /></ToolButton>
      <ToolButton label={t("divider")} onClick={() => chain().setHorizontalRule().run()}><Minus /></ToolButton>
      <span className="mx-1 w-px bg-border" />
      <ToolButton
        label={t("link")}
        active={s.link}
        onClick={() => {
          const previous = editor.getAttributes("link").href as string | undefined;
          const url = window.prompt(t("linkPrompt"), previous ?? "https://");
          if (url === null) return;
          if (url === "") chain().unsetLink().run();
          else if (/^(https?:|mailto:)/.test(url)) chain().extendMarkRange("link").setLink({ href: url }).run();
        }}
      >
        <Link2 />
      </ToolButton>
      <ToolButton label={t("table")} onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon /></ToolButton>
      {onImage ? (
        <ToolButton label={t("image")} onClick={onImage} disabled={uploading}><ImagePlus /></ToolButton>
      ) : null}
      <span className="ml-auto" />
      <ToolButton label={t("undo")} disabled={!s.canUndo} onClick={() => chain().undo().run()}><Undo2 /></ToolButton>
      <ToolButton label={t("redo")} disabled={!s.canRedo} onClick={() => chain().redo().run()}><Redo2 /></ToolButton>
    </div>
  );
}

/**
 * Tiptap editor with Markdown input rules (##, -, 1., >, ```, **bold**), tables,
 * code blocks and direct-to-Storage image upload. Serialises into hidden inputs so
 * it works inside any Server Action form.
 */
export function RichTextEditor({
  name,
  jsonName,
  initialHtml,
  placeholder,
  upload,
  onImageUploaded,
}: {
  name: string;
  jsonName?: string;
  initialHtml: string;
  placeholder?: string;
  upload?: { userId: string; folder: string };
  onImageUploaded?: (image: { url: string; path: string }) => void;
}) {
  const t = useTranslations("editor");
  const tu = useTranslations("upload");
  const [html, setHtml] = useState(initialHtml);
  const [json, setJson] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, autolink: true } }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: placeholder ?? t("placeholder") }),
    ],
    content: initialHtml,
    editorProps: { attributes: { class: "tiptap prose-pos px-4 py-3", "aria-label": t("content"), role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: e }) => {
      setHtml(e.getHTML());
      setJson(JSON.stringify(e.getJSON()));
    },
  });

  async function handleImage(file: File | undefined) {
    if (!file || !editor || !upload) return;
    setUploading(true);
    try {
      const result = await uploadToStorage("blog-images", upload.userId, file, upload.folder);
      editor.chain().focus().setImage({ src: result.url, alt: file.name.replace(/\.[^.]+$/, "") }).run();
      onImageUploaded?.(result);
    } catch (e) {
      toast.error(uploadErrorMessage(e, tu));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    // overflow-clip, not overflow-hidden: hidden makes this box the sticky toolbar's scroll container, so
    // `top-14` pushed the toolbar 56px down over the first lines of text.
    <div className="overflow-clip rounded-xl border bg-card">
      {editor ? <Toolbar editor={editor} uploading={uploading} onImage={upload ? () => fileInput.current?.click() : undefined} /> : <div className="h-11 border-b" />}
      <EditorContent editor={editor} />
      <input type="hidden" name={name} value={html} />
      {jsonName ? <input type="hidden" name={jsonName} value={json} /> : null}
      {upload ? <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => handleImage(e.target.files?.[0])} /> : null}
    </div>
  );
}

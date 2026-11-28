import "server-only";
import sanitizeHtml from "sanitize-html";

/** Allow-list sanitiser for rich text produced by Tiptap (blog + knowledge base). */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h1", "h2", "h3", "h4", "blockquote", "pre", "code", "strong", "b", "em", "i", "u", "s",
      "mark", "a", "ul", "ol", "li", "img", "figure", "figcaption", "table", "thead", "tbody", "tr", "th", "td",
      "colgroup", "col", "span", "sub", "sup",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      code: ["class"],
      pre: ["class"],
      span: ["class"],
      th: ["colspan", "rowspan", "colwidth"],
      td: ["colspan", "rowspan", "colwidth"],
      col: ["style"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https", "data"] },
    allowedStyles: { col: { "min-width": [/^\d+px$/], width: [/^\d+px$/] } },
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer nofollow", target: "_blank" }),
    },
  });
}

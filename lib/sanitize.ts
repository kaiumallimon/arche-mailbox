import sanitizeHtml from "sanitize-html";

export interface SanitizeEmailResult {
  html: string;
  hasRemoteImages: boolean;
}

export function sanitizeEmailHtml(
  rawHtml: string,
  options: {
    blockRemoteImages?: boolean;
    cidMap?: Map<string, string>;
  } = {}
): SanitizeEmailResult {
  const blockRemoteImages = options.blockRemoteImages ?? true;
  const cidMap = options.cidMap ?? new Map<string, string>();
  let hasRemoteImages = false;

  const cleaned = sanitizeHtml(rawHtml, {
    allowedTags: [
      "a", "abbr", "address", "article", "aside", "b", "bdi", "bdo", "blockquote",
      "br", "caption", "cite", "code", "col", "colgroup", "dd", "del", "details",
      "dfn", "div", "dl", "dt", "em", "figcaption", "figure", "footer", "h1", "h2",
      "h3", "h4", "h5", "h6", "header", "hr", "i", "img", "ins", "kbd", "li",
      "main", "mark", "nav", "ol", "p", "pre", "q", "rp", "rt", "ruby", "s",
      "samp", "section", "small", "span", "strong", "sub", "summary", "sup",
      "table", "tbody", "td", "tfoot", "th", "thead", "time", "tr", "u", "ul",
      "var", "wbr",
    ],
    disallowedTagsMode: "discard",
    allowedAttributes: {
      "*": ["style", "class", "dir", "lang", "title", "align", "valign"],
      a: ["href", "name", "target", "rel"],
      img: ["src", "alt", "width", "height", "data-blocked-src"],
      table: ["border", "cellpadding", "cellspacing", "width"],
      td: ["colspan", "rowspan", "width", "height", "bgcolor"],
      th: ["colspan", "rowspan", "width", "height", "bgcolor"],
    },
    allowedSchemes: ["http", "https", "mailto", "cid", "data"],
    allowedSchemesByTag: {
      a: ["http", "https", "mailto"],
      img: ["http", "https", "cid", "data"],
    },
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || "";
        // Reject dangerous schemes if any slipped through
        const safeHref = /^(https?:|mailto:)/i.test(href.trim()) ? href.trim() : "#";
        return {
          tagName,
          attribs: {
            ...attribs,
            href: safeHref,
            target: "_blank",
            rel: "noopener noreferrer nofollow",
          },
        };
      },
      img: (tagName, attribs) => {
        const src = (attribs.src || "").trim();
        if (src.toLowerCase().startsWith("cid:")) {
          const cid = src.slice(4).replace(/^<|>$/g, "");
          const resolved = cidMap.get(cid);
          if (resolved) {
            return {
              tagName,
              attribs: {
                ...attribs,
                src: resolved,
              },
            };
          }
          return {
            tagName,
            attribs: { alt: attribs.alt || "[Inline image]" },
          };
        }

        if (src.toLowerCase().startsWith("data:")) {
          // Only allow safe raster data:image/png|jpeg|gif|webp
          if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(src)) {
            return { tagName, attribs };
          }
          return { tagName, attribs: { alt: attribs.alt || "" } };
        }

        if (/^https?:\/\//i.test(src)) {
          if (blockRemoteImages) {
            hasRemoteImages = true;
            return {
              tagName,
              attribs: {
                alt: attribs.alt || "Blocked remote image",
                "data-blocked-src": src,
                width: attribs.width || "",
                height: attribs.height || "",
              },
            };
          }
          return { tagName, attribs };
        }

        return { tagName, attribs: { alt: attribs.alt || "" } };
      },
    },
  });

  return { html: cleaned, hasRemoteImages };
}

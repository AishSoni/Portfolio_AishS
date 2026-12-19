import type { ComponentType } from "react";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

function isSanitySource(source: string) {
  return /^https:\/\/cdn\.sanity\.io\/(?:images|files)\/[a-z0-9]+\/[a-z0-9_-]+\/[a-z0-9.-]+$/i.test(source);
}

function Figure({ src, alt, caption, kind }: { src: string; alt: string; caption: string; kind?: "video" }) {
  return (
    <figure>
      {kind === "video" ? <video src={src} controls preload="none" aria-label={alt} />
        : <img src={src} alt={alt} loading="lazy" />}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const components = { Figure };
type Node = {
  type: string;
  name?: string;
  url?: string;
  children?: Node[];
  attributes?: { name: string; type: string; value: unknown }[];
};

const literalElements = new Set(["mdxJsxFlowElement", "mdxJsxTextElement"]);

/** Reject executable MDX and arbitrary HTML before the trusted compiler's output is evaluated. */
export function validateEditorial() {
  return function visit(node: Node) {
    if (node.type === "html" || node.type === "mdxjsEsm" || node.type.endsWith("Expression")) {
      throw new Error("Published MDX may not contain executable expressions or arbitrary HTML.");
    }
    if (literalElements.has(node.type)) {
      const attributes = new Map<string, string>();
      for (const attribute of node.attributes ?? []) {
        if (attribute.type !== "mdxJsxAttribute" || typeof attribute.value !== "string" ||
          !["src", "alt", "caption", "kind"].includes(attribute.name) || attributes.has(attribute.name)) {
          throw new Error("Figure accepts literal src, alt, caption, and optional kind attributes.");
        }
        attributes.set(attribute.name, attribute.value);
      }
      const kind = attributes.get("kind");
      if (node.name !== "Figure" || node.children?.length || !isSanitySource(attributes.get("src") ?? "") ||
        !attributes.get("caption")?.trim() || !attributes.has("alt") || (kind && kind !== "video")) {
        throw new Error("Use a Figure with a Sanity CDN source, alternative text, and a caption.");
      }
    }
    if (node.type === "image" || node.type === "imageReference") {
      throw new Error("Use Figure to reference published Sanity photos and videos.");
    }
    if (node.url !== undefined) {
      const url = new URL(node.url, "https://portfolio.invalid");
      if (!["http:", "https:", "mailto:"].includes(url.protocol)) throw new Error("Unsupported editorial link URL.");
    }
    node.children?.forEach(visit);
  };
}

export function renderEditorialBody(compiled: string) {
  if (!compiled) return "";
  const { default: Body } = new Function(compiled)(jsx) as {
    default: ComponentType<{ components: typeof components }>;
  };
  return renderToStaticMarkup(<Body components={components} />);
}

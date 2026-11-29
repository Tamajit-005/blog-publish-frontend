import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";

type Block = Record<string, unknown>;
type Child = { _type: "span"; text: string; marks: string[]; _key: string };
type MdNode = { type: string; [key: string]: any };
type Ctx = {
  source: string;
  inlineAssetMap: Map<string, string>;
  definitions: Map<string, string>;
};

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkBreaks);

const HTML_MARKS: Record<string, string> = {
  u: "underline",
  strong: "strong",
  b: "strong",
  em: "em",
  i: "em",
  del: "strike-through",
  s: "strike-through",
  code: "code",
};

function genKey(): string {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
}

function span(text: string, marks: string[]): Child {
  return { _key: genKey(), _type: "span", text, marks: [...marks] };
}

function imageBlock(assetId: string, alt: string = ""): Block {
  return { _key: genKey(), _type: "image", asset: { _type: "reference", _ref: assetId }, alt };
}

function makeBlockFor(
  children: Child[],
  style: string = "normal",
  markDefs: unknown[] = [],
  extra: Record<string, unknown> = {},
): Block {
  return {
    _key: genKey(),
    _type: "block",
    style,
    markDefs,
    children: children.length ? children : [span("", [])],
    ...extra,
  };
}

function rawOf(node: MdNode, ctx: Ctx): string {
  const start = node.position?.start?.offset;
  const end = node.position?.end?.offset;
  return typeof start === "number" && typeof end === "number"
    ? ctx.source.slice(start, end)
    : String(node.value ?? "");
}

function imageAlt(node: MdNode): string {
  const alt = String(node.alt ?? "");
  return alt.startsWith("image-") ? "" : alt;
}

function imageAsset(node: MdNode, ctx: Ctx): string | undefined {
  const alt = String(node.alt ?? "");
  const url = String(node.url ?? "");
  for (const key of [`![${alt}](${url})`, `![${alt}]`, url, alt]) {
    const assetId = ctx.inlineAssetMap.get(key);
    if (assetId) return assetId;
  }
  return undefined;
}

function inlineChildren(
  nodes: MdNode[],
  marks: string[],
  markDefs: unknown[],
  ctx: Ctx,
): Child[] {
  const out: Child[] = [];
  let htmlMarks: string[] = [];

  for (const node of nodes) {
    const active = [...marks, ...htmlMarks];
    switch (node.type) {
      case "text":
        out.push(span(String(node.value ?? ""), active));
        break;
      case "break":
        out.push(span("\n", active));
        break;
      case "strong":
        out.push(...inlineChildren(node.children ?? [], [...active, "strong"], markDefs, ctx));
        break;
      case "emphasis":
        out.push(...inlineChildren(node.children ?? [], [...active, "em"], markDefs, ctx));
        break;
      case "delete":
        out.push(...inlineChildren(node.children ?? [], [...active, "strike-through"], markDefs, ctx));
        break;
      case "inlineCode":
        out.push(span(String(node.value ?? ""), [...active, "code"]));
        break;
      case "link":
      case "linkReference": {
        const href =
          node.type === "link"
            ? String(node.url ?? "")
            : ctx.definitions.get(String(node.identifier ?? "").toLowerCase()) ?? "";
        const key = `link-${markDefs.length}-${genKey()}`;
        markDefs.push({ _key: key, _type: "link", href });
        out.push(...inlineChildren(node.children ?? [], [...active, key], markDefs, ctx));
        break;
      }
      case "footnoteReference":
        out.push(span(`[^${String(node.identifier ?? "")}]`, active));
        break;
      case "image":
        out.push(span(String(node.alt ?? ""), active));
        break;
      case "html": {
        const value = String(node.value ?? "");
        const open = value.match(/^<([a-z]+)>$/i);
        const close = value.match(/^<\/([a-z]+)>$/i);
        const openMark = open ? HTML_MARKS[open[1].toLowerCase()] : undefined;
        const closeMark = close ? HTML_MARKS[close[1].toLowerCase()] : undefined;
        if (openMark) htmlMarks.push(openMark);
        else if (closeMark) htmlMarks = htmlMarks.filter((mark) => mark !== closeMark);
        else if (/^<br\s*\/?>$/i.test(value)) out.push(span("\n", active));
        else out.push(span(value, active));
        break;
      }
      default:
        if (Array.isArray(node.children)) {
          out.push(...inlineChildren(node.children, active, markDefs, ctx));
        } else if (node.value != null) {
          out.push(span(String(node.value), active));
        }
    }
  }
  return out;
}

function nodesToBlocks(
  nodes: MdNode[],
  style: string,
  ctx: Ctx,
  extra: Record<string, unknown> = {},
): Block[] {
  const blocks: Block[] = [];
  let buffer: MdNode[] = [];

  const flush = () => {
    if (!buffer.length) return;
    const markDefs: unknown[] = [];
    const children = inlineChildren(buffer, [], markDefs, ctx);
    if (children.length) {
      children[0].text = children[0].text.trimStart();
      children[children.length - 1].text = children[children.length - 1].text.trimEnd();
      blocks.push(makeBlockFor(children, style, markDefs, extra));
    }
    buffer = [];
  };

  for (const node of nodes) {
    if (node.type === "image") {
      flush();
      const assetId = imageAsset(node, ctx);
      if (assetId) blocks.push(imageBlock(assetId, imageAlt(node)));
      else blocks.push({ _key: genKey(), _type: "html", html: rawOf(node, ctx) });
    } else {
      buffer.push(node);
    }
  }
  flush();
  return blocks;
}

function listBlocks(node: MdNode, ctx: Ctx, level: number): Block[] {
  const blocks: Block[] = [];
  for (const item of node.children ?? []) {
    const listItem = node.ordered ? "number" : "bullet";
    const checked = item.checked;
    (item.children ?? []).forEach((child: MdNode, index: number) => {
      if (child.type === "list") {
        blocks.push(...listBlocks(child, ctx, level + 1));
      } else if (child.type === "paragraph") {
        const nodes =
          typeof checked === "boolean" && index === 0
            ? [{ type: "text", value: checked ? "[x] " : "[ ] " }, ...(child.children ?? [])]
            : child.children ?? [];
        blocks.push(...nodesToBlocks(nodes, "normal", ctx, { listItem, level }));
      } else {
        blocks.push(...convertNode(child, ctx));
      }
    });
  }
  return blocks;
}

function convertNode(node: MdNode, ctx: Ctx, styleOverride?: string): Block[] {
  switch (node.type) {
    case "root":
      return (node.children ?? []).flatMap((child: MdNode) => convertNode(child, ctx));
    case "heading": {
      const markDefs: unknown[] = [];
      return [
        makeBlockFor(
          inlineChildren(node.children ?? [], [], markDefs, ctx),
          styleOverride ?? `h${node.depth}`,
          markDefs,
        ),
      ];
    }
    case "paragraph":
      return nodesToBlocks(node.children ?? [], styleOverride ?? "normal", ctx);
    case "blockquote":
      return (node.children ?? []).flatMap((child: MdNode) => convertNode(child, ctx, "blockquote"));
    case "code":
      return [{ _key: genKey(), _type: "code", code: String(node.value ?? "") }];
    case "thematicBreak":
      return [makeBlockFor([span("—", [])], "normal")];
    case "list":
      return listBlocks(node, ctx, 1);
    case "table": {
      const rows: string[][] = (node.children ?? []).map((row: MdNode) =>
        (row.children ?? []).map((cell: MdNode) => rawOf(cell, ctx).replace(/^\||\|$/g, "").trim()),
      );
      return rows.length ? [{ _key: genKey(), _type: "table", rows }] : [];
    }
    case "image": {
      const assetId = imageAsset(node, ctx);
      return assetId
        ? [imageBlock(assetId, imageAlt(node))]
        : [{ _key: genKey(), _type: "html", html: rawOf(node, ctx) }];
    }
    case "html":
      return [{ _key: genKey(), _type: "html", html: String(node.value ?? "") }];
    case "definition":
      return [];
    case "footnoteDefinition":
      return (node.children ?? []).flatMap((child: MdNode) => convertNode(child, ctx));
    default:
      if (Array.isArray(node.children)) {
        return node.children.flatMap((child: MdNode) => convertNode(child, ctx));
      }
      return node.value != null
        ? nodesToBlocks([{ type: "text", value: String(node.value) }], "normal", ctx)
        : [];
  }
}

export function markdownToBlocks(content: string, inlineAssetMap: Map<string, string>): Block[] {
  if (!content?.trim()) return [];

  // Writer placeholders can be bare ![image-1]; normalize them to markdown image syntax.
  const source = content.replace(/!\[([^\]]+)\](?![\(\[])/g, (_match, alt: string) => `![${alt}](${alt})`);
  const tree = processor.parse(source) as unknown as MdNode;
  const definitions = new Map<string, string>();
  for (const node of tree.children ?? []) {
    if (node.type === "definition") {
      definitions.set(String(node.identifier ?? "").toLowerCase(), String(node.url ?? ""));
    }
  }
  return convertNode(tree, { source, inlineAssetMap, definitions });
}

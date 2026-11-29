import { markdownToBlocks } from "./markdownToBlocks";

const textOf = (block: Record<string, unknown>) =>
  ((block.children as { text: string }[] | undefined) ?? [])
    .map((child) => child.text)
    .join("");

describe("markdownToBlocks", () => {
  it("returns no blocks for empty content", () => {
    expect(markdownToBlocks("", new Map())).toEqual([]);
    expect(markdownToBlocks("   \n ", new Map())).toEqual([]);
  });

  it("converts headings h1 through h6", () => {
    const content = ["# One", "## Two", "### Three", "#### Four", "##### Five", "###### Six"].join("\n\n");
    const blocks = markdownToBlocks(content, new Map());
    expect(blocks.map((block) => block.style)).toEqual(["h1", "h2", "h3", "h4", "h5", "h6"]);
    expect(textOf(blocks[0])).toBe("One");
  });

  it("parses inline marks and links", () => {
    const blocks = markdownToBlocks(
      "**bold** _em_ ~~gone~~ <u>under</u> `code` [site](https://example.com)",
      new Map(),
    );
    expect(blocks).toHaveLength(1);
    const block = blocks[0];
    const marks = ((block.children as { marks: string[] }[]) ?? []).flatMap(
      (child) => child.marks,
    );
    expect(marks).toEqual(
      expect.arrayContaining(["strong", "em", "strike-through", "underline", "code"]),
    );
    const markDefs = block.markDefs as { href: string }[];
    expect(markDefs[0].href).toBe("https://example.com");
  });

  it("makes each list item its own block", () => {
    const blocks = markdownToBlocks("- first\n- second\n1. third", new Map());
    expect(blocks).toHaveLength(3);
    expect(blocks[0].listItem).toBe("bullet");
    expect(blocks[1].listItem).toBe("bullet");
    expect(blocks[2].listItem).toBe("number");
    expect(blocks.map((block) => block.level)).toEqual([1, 1, 1]);
    expect(textOf(blocks[2])).toBe("third");
  });

  it("converts blockquotes, fenced code and horizontal rules", () => {
    const blocks = markdownToBlocks("> quoted\n\n```js\nconst x = 1;\n```\n\n---", new Map());
    expect(blocks[0].style).toBe("blockquote");
    expect(textOf(blocks[0])).toBe("quoted");
    expect(blocks[1]._type).toBe("code");
    expect(blocks[1].code).toBe("const x = 1;");
    expect(blocks[2].style).toBe("normal");
    expect(textOf(blocks[2])).toBe("—");
  });

  it("turns a standalone placeholder into an image block", () => {
    const map = new Map([["![image-1]", "asset-abc"]]);
    const blocks = markdownToBlocks("![image-1]", map);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]._type).toBe("image");
    expect(blocks[0].asset).toEqual({ _type: "reference", _ref: "asset-abc" });
    expect(blocks[0].alt).toBe("");
  });

  it("uses alt text from a placeholder with parentheses", () => {
    const map = new Map([["hero-key", "asset-hero"]]);
    const blocks = markdownToBlocks("![Hero](hero-key)", map);
    expect(blocks[0]._type).toBe("image");
    expect(blocks[0].alt).toBe("Hero");
    expect((blocks[0].asset as { _ref: string })._ref).toBe("asset-hero");
  });

  it("splits an image placeholder glued into a paragraph", () => {
    const map = new Map([["![image-1]", "asset-abc"]]);
    const blocks = markdownToBlocks("Before ![image-1] after", map);
    expect(blocks.map((block) => block._type)).toEqual(["block", "image", "block"]);
    expect(textOf(blocks[0])).toBe("Before");
    expect(textOf(blocks[2])).toBe("after");
  });

  it("keeps an unresolved external image as markdown instead of dropping it", () => {
    const blocks = markdownToBlocks("See ![missing](https://x.dev/a.png)", new Map());
    expect(blocks.map((block) => block._type)).toEqual(["block", "html"]);
    expect(textOf(blocks[0])).toBe("See");
    expect(blocks[1].html).toBe("![missing](https://x.dev/a.png)");
  });

  it("keeps newline-separated lines in one paragraph", () => {
    const blocks = markdownToBlocks("first line\nsecond line", new Map());
    expect(blocks).toHaveLength(1);
    expect(textOf(blocks[0])).toBe("first line\nsecond line");
  });

  it("converts a GFM table into a table block", () => {
    const markdown = [
      "| Milestone | East Bengal | Mohun Bagan |",
      "|---|---|---|",
      "| Founded | 1920 | 1889 |",
      "| Colors | Red & Gold | Green & Maroon |",
    ].join("\n");
    const blocks = markdownToBlocks(markdown, new Map());
    expect(blocks).toHaveLength(1);
    expect(blocks[0]._type).toBe("table");
    expect(blocks[0].rows).toEqual([
      ["Milestone", "East Bengal", "Mohun Bagan"],
      ["Founded", "1920", "1889"],
      ["Colors", "Red & Gold", "Green & Maroon"],
    ]);
  });

  it("keeps pipe characters in ordinary paragraphs as text", () => {
    const blocks = markdownToBlocks("Red | Gold is our color\nnext line", new Map());
    expect(blocks).toHaveLength(1);
    expect(blocks[0]._type).toBe("block");
    expect(textOf(blocks[0])).toBe("Red | Gold is our color\nnext line");
  });

  it("keeps nested list levels", () => {
    const blocks = markdownToBlocks("- parent\n  - child\n1. another", new Map());
    expect(blocks.map((block) => block.level)).toEqual([1, 2, 1]);
    expect(blocks.map((block) => block.listItem)).toEqual(["bullet", "bullet", "number"]);
  });

  it("keeps task-list state and autolinks", () => {
    const blocks = markdownToBlocks("- [x] done\n\nhttps://example.com", new Map());
    expect(textOf(blocks[0])).toBe("[x] done");
    expect((blocks[1].markDefs as { href: string }[])[0].href).toBe("https://example.com");
  });

  it("resolves reference links and keeps footnote markers", () => {
    const blocks = markdownToBlocks(
      "A [site][ref] and a note[^1].\n\n[ref]: https://example.com\n\n[^1]: the note",
      new Map(),
    );
    expect((blocks[0].markDefs as { href: string }[])[0].href).toBe("https://example.com");
    expect(textOf(blocks[0])).toContain("[^1]");
  });

  it("preserves raw HTML and inline marks inside table cells", () => {
    const blocks = markdownToBlocks(
      "<div class=\"note\">raw</div>\n\n| Cell |\n| --- |\n| **bold** |",
      new Map(),
    );
    expect(blocks[0]._type).toBe("html");
    expect(blocks[0].html).toBe('<div class="note">raw</div>');
    expect(blocks[1].rows).toEqual([["Cell"], ["**bold**"]]);
  });
});

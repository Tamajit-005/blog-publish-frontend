jest.mock("react-hot-toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "react-hot-toast";
import MarkdownContent from "./MarkdownContent";

const toastMock = jest.mocked(toast);

const pasted = [
  "# Title",
  "",
  "> a quote",
  "",
  "| A | B |",
  "| --- | --- |",
  "| 1 | 2 |",
  "",
  "[link](https://example.com)",
  "",
  "![Pic](https://example.com/p.png)",
  "",
  "- one",
  "- two",
  "",
  "**bold** and `code` and ~~gone~~",
  "",
  "```js",
  "const x = 1;",
  "```",
].join("\n");

describe("MarkdownContent", () => {
  it("renders a pasted document as real HTML", () => {
    render(<MarkdownContent content={pasted} />);
    expect(screen.getByRole("heading", { level: 1, name: "Title" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "A" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "link" })).toHaveAttribute(
      "href",
      "https://example.com",
    );
    expect(screen.getByRole("img", { name: "Pic" })).toHaveAttribute(
      "src",
      "https://example.com/p.png",
    );
    expect(screen.getByText("one")).toBeInTheDocument();
    expect(screen.getByText("gone")).toBeInTheDocument();
    expect(screen.getByText("const x = 1;")).toBeInTheDocument();
  });

  it("keeps attributes on inlined raw HTML images", () => {
    render(
      <MarkdownContent
        content={'<img src="/x.png" class="custom" alt="Inline Image" />'}
      />,
    );
    expect(screen.getByRole("img", { name: "Inline Image" })).toHaveAttribute(
      "class",
      "custom",
    );
  });

  it("uses the compact heading size only when asked", () => {
    const { rerender } = render(<MarkdownContent content="# Title" />);
    expect(screen.getByRole("heading", { level: 1 }).className).toContain("text-4xl");

    rerender(<MarkdownContent content="# Title" compact />);
    expect(screen.getByRole("heading", { level: 1 }).className).toContain("text-3xl");
  });

  it("copies a code block to the clipboard", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<MarkdownContent content={pasted} />);

    fireEvent.click(screen.getByText("const x = 1;").closest("pre")!);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("const x = 1;\n"));
    expect(toastMock.success).toHaveBeenCalledWith("Code copied!");
  });

  it("reports a failed clipboard write", async () => {
    const writeText = jest.fn().mockRejectedValue(new Error("denied"));
    Object.assign(navigator, { clipboard: { writeText } });
    render(<MarkdownContent content={pasted} />);

    fireEvent.click(screen.getByText("const x = 1;").closest("pre")!);
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith("Copy failed"));
  });
});

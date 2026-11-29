import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AiAssistButton from "./AiAssistButton";

const fetchMock = jest.fn();
const originalFetch = global.fetch;

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ text: "Generated text" }),
  });
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

const FIELD_LABELS = { title: "Title", description: "Description", body: "Content" };

function open(field: "title" | "description" | "body" = "title") {
  const onGenerate = jest.fn();
  render(<AiAssistButton field={field} onGenerate={onGenerate} />);
  fireEvent.click(
    screen.getByRole("button", {
      name: new RegExp(`generate ${FIELD_LABELS[field]} with ai`, "i"),
    }),
  );
  return { onGenerate };
}

describe("AiAssistButton", () => {
  it("opens a popover with a labelled topic box", () => {
    open();
    expect(screen.getByLabelText("What is it about?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /generate$/i })).toBeDisabled();
  });

  it("posts the field and topic, applies the result, then closes", async () => {
    const { onGenerate } = open();
    fireEvent.change(screen.getByLabelText("What is it about?"), {
      target: { value: "home gardening" },
    });
    fireEvent.click(screen.getByRole("button", { name: /generate$/i }));

    await waitFor(() => expect(onGenerate).toHaveBeenCalledWith("Generated text"));
    expect(fetchMock).toHaveBeenCalledWith("/api/ai/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ field: "title", topic: "home gardening" }),
    });
    expect(screen.queryByLabelText("What is it about?")).not.toBeInTheDocument();
  });

  it("shows a server error and does not apply anything", async () => {
    const { onGenerate } = open("description");
    fetchMock.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: "AI is not configured." }),
    });
    fireEvent.change(screen.getByLabelText("What is it about?"), {
      target: { value: "topic" },
    });
    fireEvent.click(screen.getByRole("button", { name: /generate$/i }));

    expect(await screen.findByText("AI is not configured.")).toBeInTheDocument();
    expect(onGenerate).not.toHaveBeenCalled();
    expect(screen.getByLabelText("What is it about?")).toBeInTheDocument();
  });

  it("closes on the close button", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /close ai box/i }));
    expect(screen.queryByLabelText("What is it about?")).not.toBeInTheDocument();
  });

  it("closes on an outside click", () => {
    open();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByLabelText("What is it about?")).not.toBeInTheDocument();
  });

  it("closes on Escape", () => {
    open();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByLabelText("What is it about?")).not.toBeInTheDocument();
  });

  it("disables Generate while the request is in flight", async () => {
    let resolve!: (value: unknown) => void;
    fetchMock.mockReturnValue(new Promise((r) => { resolve = r; }));
    open();
    fireEvent.change(screen.getByLabelText("What is it about?"), {
      target: { value: "topic" },
    });
    fireEvent.click(screen.getByRole("button", { name: /generate$/i }));

    expect(screen.getByRole("button", { name: /generating/i })).toBeDisabled();
    resolve({ ok: true, json: () => Promise.resolve({ text: "done" }) });
    await waitFor(() =>
      expect(screen.queryByLabelText("What is it about?")).not.toBeInTheDocument(),
    );
  });
});

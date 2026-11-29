jest.mock("@/components/CinematicLoader", () => () => null);
jest.mock("@/components/SecondaryLoader", () => () => null);

import { act, render, screen } from "@testing-library/react";
import HomePage from "./page";

beforeEach(() => {
  sessionStorage.setItem("home-loader-shown", "true");
  global.fetch = jest.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch;
});

afterEach(() => {
  sessionStorage.clear();
  jest.restoreAllMocks();
});

describe("landing page", () => {
  it("links to the public Post Palette reading site", async () => {
    await act(async () => {
      render(<HomePage />);
    });

    const link = screen.getByRole("link", { name: /visit post palette/i });
    expect(link).toHaveAttribute("href", "https://postpalette.online");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("postpalette.online")).toBeInTheDocument();
  });
});

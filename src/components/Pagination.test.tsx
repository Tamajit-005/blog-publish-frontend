import { fireEvent, render, screen } from "@testing-library/react";
import BlogPagination from "./Pagination";

describe("BlogPagination", () => {
  it("links each page using the base path", () => {
    render(<BlogPagination currentPage={2} totalPages={3} basePath="/admin/blogs" />);
    expect(screen.getByRole("link", { name: "1" })).toHaveAttribute(
      "href",
      "/admin/blogs?page=1",
    );
    expect(screen.getByRole("link", { name: "2" })).toHaveAttribute(
      "href",
      "/admin/blogs?page=2",
    );
  });

  it("disables Previous on the first page and Next on the last", () => {
    const { rerender } = render(<BlogPagination currentPage={1} totalPages={3} />);
    expect(screen.getByRole("link", { name: /previous/i }).className).toContain(
      "pointer-events-none",
    );
    expect(screen.getByRole("link", { name: /next/i }).className).not.toContain(
      "pointer-events-none",
    );

    rerender(<BlogPagination currentPage={3} totalPages={3} />);
    expect(screen.getByRole("link", { name: /next/i }).className).toContain(
      "pointer-events-none",
    );
  });

  it("reports page clicks through the callback", () => {
    const onPageChange = jest.fn();
    render(
      <BlogPagination currentPage={2} totalPages={3} onPageChange={onPageChange} />,
    );
    fireEvent.click(screen.getByRole("link", { name: "3" }));
    fireEvent.click(screen.getByRole("link", { name: /previous/i }));
    fireEvent.click(screen.getByRole("link", { name: /next/i }));
    expect(onPageChange.mock.calls.map((call) => call[0])).toEqual([3, 1, 3]);
  });

  it("does nothing without a callback", () => {
    render(<BlogPagination currentPage={2} totalPages={3} />);
    expect(() =>
      fireEvent.click(screen.getByRole("link", { name: "1" })),
    ).not.toThrow();
  });
});

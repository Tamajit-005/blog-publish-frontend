jest.mock("@/sanity/image", () => ({
  urlFor: () => ({ width: () => ({ url: () => "" }) }),
}));

import { PortableText } from "@portabletext/react";
import { render, screen } from "@testing-library/react";
import { portableComponents } from "./portableComponents";

describe("portableComponents", () => {
  it("renders a stored table block as a real table", () => {
    render(
      <PortableText
        value={
          [
            {
              _key: "t1",
              _type: "table",
              rows: [
                ["Milestone", "Wins"],
                ["1920", "145"],
              ],
            },
          ] as any
        }
        components={portableComponents}
      />,
    );

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Milestone" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "145" })).toBeInTheDocument();
  });
});

// @vitest-environment jsdom
// Présentation : l'écran du socle n'a que son en-tête ; son contenu arrive au lot 1.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Page from "@/app/page";

describe("l'écran du cockpit", () => {
  it("porte le titre du cockpit", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: "Cockpit" })).toBeTruthy();
    expect(screen.getByText("Couvrir or not")).toBeTruthy();
  });
});

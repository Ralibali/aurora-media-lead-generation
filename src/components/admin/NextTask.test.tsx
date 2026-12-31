import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import type { Task } from "@/lib/adminBase";
import NextTask from "./NextTask";

const task = (id: string): Task => ({ id, rank: 1, tone: "neutral", title: `Svara ${id}`, detail: "Har väntat.", to: `/admin/leads?lead=${id}` });
const show = (tasks: Task[]) => render(<MemoryRouter><NextTask tasks={tasks} empty="Inget väntar på dig just nu." /></MemoryRouter>);
afterEach(cleanup);

describe("next task", () => {
  it("links to the task it shows and starts over after the last one", () => {
    show([task("a"), task("b")]);
    fireEvent.click(screen.getByRole("button", { name: "Visa nästa" }));
    expect(screen.getByText("2 av 2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Öppna" })).toHaveAttribute("href", "/admin/leads?lead=b");
    fireEvent.click(screen.getByRole("button", { name: "Visa nästa" }));
    expect(screen.getByText("1 av 2")).toBeInTheDocument();
  });
  it("says so when nothing is waiting", () => {
    show([]);
    expect(screen.getByText("Inget väntar på dig just nu.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

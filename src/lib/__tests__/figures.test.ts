import { describe, expect, it } from "vitest";
import { buildAltText, buildCaption, buildLatex, figureProblems, missingParts, safeFileName, type FigureText } from "@/lib/figures";

const fig = (over: Partial<FigureText> = {}): FigureText => ({
  name: "Loss curve", chartType: "", what: "", dataset: "", metric: "", takeaway: "", altText: "", label: "", fileName: "", width: "", placement: "", ...over,
});
const line = (f: Partial<FigureText>, start: string) => buildLatex(fig(f)).split("\n").find((l) => l.trim().startsWith(start))?.trim();

describe("buildCaption", () => {
  const cap = (what: string) => buildCaption(fig({ what }));
  it("joins the parts in order as sentences", () => {
    expect(buildCaption(fig({ what: "loss over time", dataset: "Set A, 40 samples", metric: "Cross-entropy", takeaway: "It falls" })))
      .toBe("Loss over time. Dataset: Set A, 40 samples. Metric: Cross-entropy. It falls.");
  });
  it("skips empty and wordless parts", () => {
    expect(buildCaption(fig({ what: "  ", dataset: ".", takeaway: "It falls." }))).toBe("It falls.");
    expect(buildCaption(fig())).toBe("");
  });
  it.each([
    ["Done.", "Done."],
    ["Done..", "Done."],
    ["Done...", "Done..."],
    ["Done?", "Done?"],
    ["Done!.", "Done!"],
    ["Done,", "Done."],
    ["Done;  ", "Done."],
    ["He said “done.”", "He said “done.”"],
    ["Loss (log scale)", "Loss (log scale)."],
    ["Loss (really?)", "Loss (really?)."],
    ["(Best viewed large.)", "(Best viewed large.)"],
    ["ফলাফল।", "ফলাফল।"],
    ["Accuracy is 0.92", "Accuracy is 0.92."],
  ])("ends %j correctly", (input, expected) => expect(cap(input)).toBe(expected));
  it.each([
    ["accuracy by epoch", "Accuracy by epoch."],
    ["a comparison", "A comparison."],
    ["p-values by gene", "p-values by gene."],
    ["mAP by epoch", "mAP by epoch."],
    ["x against y", "x against y."],
  ])("capitalises %j only when safe", (input, expected) => expect(cap(input)).toBe(expected));
  it("puts everything on one line", () => expect(cap("one\n\ntwo\tthree")).toBe("One two three."));
});

describe("buildAltText", () => {
  it("uses chart type, what, metric and takeaway, and nothing else", () => {
    expect(buildAltText(fig({ chartType: "Line chart", what: "loss by epoch", dataset: "Secret set", metric: "Loss", takeaway: "It falls" })))
      .toBe("Line chart: loss by epoch. Metric: Loss. It falls.");
  });
  it("does not repeat a chart type already in the description", () => {
    expect(buildAltText(fig({ chartType: "Confusion matrix", what: "confusion matrix of the model" }))).toBe("Confusion matrix of the model.");
  });
  it("copes with missing parts", () => {
    expect(buildAltText(fig({ chartType: "heatmap" }))).toBe("Heatmap.");
    expect(buildAltText(fig({ name: "Named only" }))).toBe("");
  });
});

describe("missingParts", () => {
  it("lists what is empty", () => {
    expect(missingParts(fig())).toEqual(["what the figure shows", "dataset", "metric", "takeaway", "alt text"]);
    expect(missingParts(fig({ what: "a", dataset: "b", metric: " ", takeaway: "c", altText: "d" }))).toEqual(["metric"]);
  });
});

describe("buildLatex", () => {
  it("writes a complete figure", () => {
    expect(buildLatex(fig({ what: "Loss", altText: "A falling line", width: "8cm", placement: "ht", label: "fig:loss", fileName: "figs/loss.pdf" }))).toBe(
      [
        "% Needs \\usepackage{graphicx}.",
        "% The alt key needs a graphicx version that supports it. Remove alt={...} if yours does not.",
        "\\begin{figure}[ht]",
        "  \\centering",
        "  \\includegraphics[width=8cm, alt={A falling line}]{figs/loss.pdf}",
        "  \\caption{Loss.}",
        "  \\label{fig:loss}",
        "\\end{figure}",
        "",
      ].join("\n"),
    );
  });
  it("uses the documented defaults and reports nothing for empty fields", () => {
    const tex = buildLatex(fig());
    expect(tex).toContain("\\begin{figure}[t]");
    expect(tex).toContain("\\includegraphics[width=0.8\\linewidth]{loss-curve.pdf}");
    expect(tex).toContain("\\label{fig:loss-curve}");
    expect(tex).not.toContain("alt=");
    expect(figureProblems(fig())).toEqual([]);
  });
  it("escapes every special character in caption and alt text", () => {
    const raw = "X \\ { } $ & # _ % ~ ^";
    const safe = "X \\textbackslash{} \\{ \\} \\$ \\& \\# \\_ \\% \\textasciitilde{} \\textasciicircum{}";
    expect(line({ what: raw }, "\\caption")).toBe(`\\caption{${safe}.}`);
    expect(line({ altText: raw }, "\\includegraphics")).toContain(`alt={${safe}}`);
  });
  it("neutralises injection through every field", () => {
    const attack = "x}\n\n\\input{/etc/passwd}%";
    const f = fig({ name: attack, what: attack, dataset: attack, metric: attack, takeaway: attack, altText: attack, label: attack, fileName: attack, width: attack, placement: attack });
    const tex = buildLatex(f);
    expect(tex).not.toContain("\\input");
    expect(tex.trimEnd().split("\n")).toHaveLength(8);
    const bare = tex.replace(/^%.*$/gm, "").replace(/\\[{}]/g, "");
    expect(bare.split("{").length).toBe(bare.split("}").length);
    expect(figureProblems(f)).toHaveLength(4);
  });
  it.each([
    ["0.8\\linewidth", "0.8\\linewidth"],
    ["\\textwidth", "\\textwidth"],
    [".5 \\columnwidth", ".5\\columnwidth"],
    ["8cm", "8cm"],
    ["3.5 in", "3.5in"],
  ])("accepts width %j", (width, out) => {
    expect(line({ width }, "\\includegraphics")).toContain(`[width=${out}]`);
    expect(figureProblems(fig({ width }))).toEqual([]);
  });
  it.each(["80%", "8", "cm", "0cm", "-2cm", "0\\linewidth", "\\linewidth]{x}", "\\textwidthx", "8cm,angle=90", "wide"])("rejects width %j", (width) => {
    expect(line({ width }, "\\includegraphics")).toContain("[width=0.8\\linewidth]");
    expect(figureProblems(fig({ width }))).toHaveLength(1);
  });
  it.each(["t", "htbp", "!ht", "H"])("accepts placement %j", (placement) => {
    expect(buildLatex(fig({ placement }))).toContain(`\\begin{figure}[${placement}]`);
    expect(figureProblems(fig({ placement }))).toEqual([]);
  });
  it.each(["x", "!", "Ht", "tt", "t]", "h t"])("rejects placement %j", (placement) => {
    expect(buildLatex(fig({ placement }))).toContain("\\begin{figure}[t]");
    expect(figureProblems(fig({ placement }))).toHaveLength(1);
  });
  it("mentions the float package only for H", () => {
    expect(buildLatex(fig({ placement: "H" }))).toContain("\\usepackage{float}");
    expect(buildLatex(fig({ placement: "h" }))).not.toContain("float}");
  });
  it.each([
    ["fig:my plot", "fig:my-plot"],
    ["fig:a{b}\\c%#,", "fig:abc"],
    ["{}", "fig:loss-curve"],
  ])("cleans label %j", (label, out) => {
    expect(line({ label }, "\\label")).toBe(`\\label{${out}}`);
    expect(figureProblems(fig({ label }))).toHaveLength(1);
  });
  it("still names a figure whose title has no Latin letters", () => {
    expect(line({ name: "漢字" }, "\\label")).toBe("\\label{fig:figure}");
    expect(line({ name: "漢字" }, "\\includegraphics")).toContain("{figure.pdf}");
  });
});

describe("file names", () => {
  it.each([
    ["figures/roc_1.pdf", "figures/roc_1.pdf"],
    ["../../etc/x.pdf", "etc/x.pdf"],
    ["/abs/x.pdf", "abs/x.pdf"],
    ["C:\\Users\\me\\x.png", "Users/me/x.png"],
    ["my plot (1).png", "my-plot-1.png"],
    ["a}b%c$~.pdf", "abc.pdf"],
    ["résumé.pdf", "resume.pdf"],
    [".pdf", ""],
    ["..", ""],
    ["{}", ""],
  ])("turns %j into %j", (input, out) => expect(safeFileName(input)).toBe(out));
  it("reports a changed name and falls back when nothing is left", () => {
    expect(figureProblems(fig({ fileName: "my plot.png" }))[0]).toContain("my-plot.png");
    expect(line({ fileName: "../.." }, "\\includegraphics")).toContain("{loss-curve.pdf}");
  });
  it.each(["a.svg", "a.gif", "a.WEBP"])("warns that LaTeX cannot load %s", (fileName) => {
    expect(figureProblems(fig({ fileName }))).toHaveLength(1);
  });
  it.each(["a.pdf", "a.png", "a.jpg"])("accepts %s", (fileName) => expect(figureProblems(fig({ fileName }))).toEqual([]));
});

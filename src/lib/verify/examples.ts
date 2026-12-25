import type { Input } from "./index";

export type Example = { id: string; title: string; about: string; input: Input };

/** Teaching inputs. All counts are made up. */
export const EXAMPLES: Example[] = [
  {
    id: "binary",
    title: "Binary, consistent",
    about: "Every reported value follows from the four counts.",
    input: {
      mode: "matrix",
      text: "188 12\n20 180",
      orientation: "actual-rows",
      positiveIndex: 1,
      reported: "Accuracy: 0.92\nPrecision: 0.938\nRecall: 0.90\nSpecificity: 0.94\nF1: 0.918",
    },
  },
  {
    id: "inconsistent",
    title: "Binary, deliberately inconsistent",
    about: "Same counts, but accuracy and F1 were altered and the AUC is impossible.",
    input: {
      mode: "matrix",
      text: "188 12\n20 180",
      orientation: "actual-rows",
      positiveIndex: 1,
      reported: "Accuracy: 0.947\nPrecision: 0.937\nRecall: 0.90\nF1: 0.941\nAUC: 0.998",
    },
  },
  {
    id: "multiclass",
    title: "Three classes",
    about: "Macro and weighted averages, one of them mislabelled.",
    input: {
      mode: "matrix",
      text: "        Healthy  Rust  Blight\nHealthy 90       6     4\nRust    5        40    5\nBlight  2        3     45",
      orientation: "actual-rows",
      positiveIndex: 0,
      reported: "Accuracy: 87.5%\nMacro F1: 0.875\nCohen's kappa: 0.80\nRecall (Rust): 0.80",
    },
  },
  {
    id: "table",
    title: "Classification report",
    about: "No counts, yet one F1 and one recall cannot be right.",
    input: {
      mode: "table",
      text: "Class       Precision  Recall  F1    Support\nHealthy     0.93       0.90    0.91  100\nRust        0.82       0.80    0.86  50\nBlight      0.83       0.91    0.87  50\nmacro avg   0.86       0.87    0.88  200",
      identity: "single",
      sampleSize: "",
    },
  },
  {
    id: "roc",
    title: "AUC from ROC points",
    about: "Trapezoid rule over five points.",
    input: { mode: "auc", kind: "roc", text: "fpr, tpr\n0, 0\n0.1, 0.6\n0.3, 0.8\n0.6, 0.95\n1, 1", reported: "0.82" },
  },
  {
    id: "scores",
    title: "AUC from scores",
    about: "Exact AUC by ranking, with one tie.",
    input: {
      mode: "auc",
      kind: "scores",
      text: "label, score\n1, 0.9\n1, 0.8\n0, 0.7\n1, 0.6\n0, 0.6\n0, 0.4\n1, 0.3\n0, 0.2",
      reported: "0.72",
    },
  },
];

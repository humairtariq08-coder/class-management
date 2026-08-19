import { describe, expect, it } from "vitest";
import {
  STORAGE_LIMITS,
  contentTypeForUpload,
  normalizeOriginalName,
  quotaState,
  signatureMatches,
  validateResourceFileDeclaration,
} from "./policy";

describe("storage policy", () => {
  it("accepts supported extension and MIME pairs", () => {
    expect(
      validateResourceFileDeclaration({
        name: "Lecture 04.pdf",
        contentType: "application/pdf",
        sizeBytes: 2_000,
      }),
    ).toBe("pdf");
    expect(
      validateResourceFileDeclaration({
        name: "lab.xlsx",
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        sizeBytes: 4_000,
      }),
    ).toBe("xlsx");
    expect(contentTypeForUpload("phone-scan.pdf", "")).toBe("application/pdf");
  });

  it("rejects executable, disguised, mismatched, and oversized files", () => {
    expect(() =>
      validateResourceFileDeclaration({
        name: "notes.pdf.exe",
        contentType: "application/pdf",
        sizeBytes: 1_000,
      }),
    ).toThrow("Executable, script, and HTML files are not allowed.");
    expect(() =>
      validateResourceFileDeclaration({
        name: "notes.pdf",
        contentType: "text/html",
        sizeBytes: 1_000,
      }),
    ).toThrow("declared file type");
    expect(() =>
      validateResourceFileDeclaration({
        name: "notes.pdf",
        contentType: "application/pdf",
        sizeBytes: STORAGE_LIMITS.resource + 1,
      }),
    ).toThrow("50 MB or smaller");
  });

  it("recognizes safe file signatures and rejects disguised bytes", () => {
    expect(
      signatureMatches("pdf", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])),
    ).toBe(true);
    expect(
      signatureMatches(
        "png",
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe(true);
    expect(
      signatureMatches(
        "webp",
        new Uint8Array([
          0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
        ]),
      ),
    ).toBe(true);
    expect(signatureMatches("pdf", new TextEncoder().encode("<script>"))).toBe(
      false,
    );
  });

  it("reports quota warnings at 80%, 95%, and 100%", () => {
    expect(quotaState(79, 100)).toBe("NORMAL");
    expect(quotaState(80, 100)).toBe("WARNING");
    expect(quotaState(95, 100)).toBe("CRITICAL");
    expect(quotaState(100, 100)).toBe("EXHAUSTED");
  });

  it("removes paths and control characters from display names", () => {
    expect(normalizeOriginalName("../folder\\unsafe\u0000name.pdf")).toBe(
      "unsafename.pdf",
    );
  });
});

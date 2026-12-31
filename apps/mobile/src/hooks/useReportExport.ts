import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";
import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import * as FileSystemLegacy from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {
  ExportError,
  exportReportEnvelope,
  type ReportExportFormat,
} from "@expense/import-export";
import type { ReportView } from "../data/types";
import { base64ToBytes } from "../data/mediaBackup";

export type ReportExportState = {
  readonly phase: "idle" | "generating" | "writing" | "sharing";
  readonly message: string;
  readonly error: string;
  readonly retry:
    | { readonly report: ReportView; readonly format: ReportExportFormat }
    | null;
  readonly exportReport: (report: ReportView, format: ReportExportFormat) => Promise<void>;
  readonly cancelExport: () => void;
};

export function useReportExport(
  loadCategoryPaths: (report: ReportView) => Promise<Record<string, string>>,
): ReportExportState {
  const [phase, setPhase] = useState<ReportExportState["phase"]>("idle");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<ReportExportState["retry"]>(null);
  const attempt = useRef(0);

  const cancelExport = useCallback((): void => {
    attempt.current += 1;
    setPhase("idle");
    setMessage("Export cancelled.");
    setError("");
    setRetry(null);
  }, []);

  const exportReport = useCallback(
    async (report: ReportView, format: ReportExportFormat): Promise<void> => {
      if (Platform.OS === "web") {
        setError("Exports are supported on Android and iOS only.");
        setRetry(null);
        return;
      }
      const currentAttempt = attempt.current + 1;
      attempt.current = currentAttempt;
      setPhase("generating");
      setMessage("");
      setError("");
      setRetry({ report, format });
      let stage: "font" | "generate" | "write" | "share" = "generate";
      try {
        let fontBytes: Uint8Array | undefined;
        if (format === "pdf") {
          stage = "font";
          const fontAsset = Asset.fromModule(
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            require("../../assets/fonts/NotoSans-Regular.ttf"),
          );
          await fontAsset.downloadAsync();
          const fontUri = fontAsset.localUri ?? fontAsset.uri;
          const base64 = await FileSystemLegacy.readAsStringAsync(fontUri, {
            encoding: FileSystemLegacy.EncodingType.Base64,
          });
          fontBytes = base64ToBytes(base64);
        }
        if (attempt.current !== currentAttempt) return;
        stage = "generate";
        const categoryPaths = await loadCategoryPaths(report);
        const result = await exportReportEnvelope({
          envelope: {
            parameters: report.parameters,
            generatedAt: report.generatedAt,
            filterSummary: report.filterSummary,
            summary: report.summary,
            rows: report.rows,
            empty: report.empty,
            schemaVersion: report.schemaVersion ?? 1,
          },
          format,
          ...(fontBytes ? { fontBytes } : {}),
          ...(Object.keys(categoryPaths).length > 0 ? { categoryPaths } : {}),
        });
        if (attempt.current !== currentAttempt) return;
        stage = "write";
        setPhase("writing");
        let temporaryFile: File;
        try {
          temporaryFile = new File(Paths.cache, result.fileName);
          temporaryFile.create({ overwrite: true });
          temporaryFile.write(result.bytes);
        } catch {
          throw new ExportError("EXPORT_WRITE_FAILED", "Could not create or write the temporary export file.");
        }
        if (attempt.current !== currentAttempt) return;
        stage = "share";
        setPhase("sharing");
        try {
          await Sharing.shareAsync(temporaryFile.uri, {
            dialogTitle: `Share ${report.name}`,
            mimeType: result.mimeType,
            UTI: result.uti,
          });
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : "";
          throw new ExportError(
            /cancel|dismiss/i.test(message) ? "EXPORT_SHARE_CANCELLED" : "EXPORT_SHARE_FAILED",
            /cancel|dismiss/i.test(message) ? "Sharing was cancelled." : "Sharing is unavailable or could not be opened.",
          );
        }
        if (attempt.current !== currentAttempt) return;
        setPhase("idle");
        setMessage(`${format.toUpperCase()} export is ready. Confirm that you saved or shared the file.`);
        setRetry(null);
      } catch (cause) {
        if (attempt.current !== currentAttempt) return;
        setPhase("idle");
        if (cause instanceof ExportError) {
          if (cause.code === "EXPORT_SHARE_CANCELLED") {
            setMessage("Sharing cancelled. The temporary export remains in app cache.");
            setRetry(null);
            return;
          }
          if (cause.code === "EXPORT_FONT_MISSING" && stage === "font") {
            setError("PDF font is unavailable. Retry after app resources are available.");
            return;
          }
          const messages: Readonly<Record<ExportError["code"], string>> = {
            EXPORT_INVALID_REPORT: "The report is invalid. Regenerate the report before retrying.",
            EXPORT_LIMIT_EXCEEDED: "The report is too large. Narrow the filters and retry.",
            EXPORT_FONT_MISSING: "PDF font is unavailable. Retry after app resources are available.",
            EXPORT_SERIALIZATION_FAILED: "The export could not be created. Retry or report the app issue.",
            EXPORT_OUTPUT_TOO_LARGE: "The export is too large. Narrow the filters and retry.",
            EXPORT_WRITE_FAILED: "Check available storage, then retry.",
            EXPORT_SHARE_CANCELLED: "Sharing cancelled.",
            EXPORT_SHARE_FAILED: "Sharing is unavailable. Retry or save locally where supported.",
            EXPORT_PLATFORM_UNSUPPORTED: "Exports are supported on Android and iOS only.",
          };
          setError(messages[cause.code]);
        } else {
          setError(stage === "font"
            ? "PDF font is unavailable. Retry after app resources are available."
            : "The export could not be completed. Retry or narrow the report filters.");
        }
      }
    },
    [loadCategoryPaths],
  );

  return { phase, message, error, retry, exportReport, cancelExport };
}

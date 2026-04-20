import React from "react";
import { Paperclip, ImageIcon, Eye } from "lucide-react";
import { formatBytes } from "../utilities/format";

export const FileUpload = ({
  pendingFiles,
  pendingImages,
  onRemoveFile,
  onRemoveImage,
  onAttachFiles,
  onAttachImages,
  maxFiles,
  maxFileSizeMb,
  theme,
  text,
  processingFiles = [],
}) => {
  const hasPending = pendingFiles.length > 0 || pendingImages.length > 0;

  return (
    <>
      {hasPending && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-2">
            {pendingImages.map((entry, i) => {
              const file = entry.file || entry;
              const previewUrl = entry.previewUrl || "";
              const name = file?.name || `image-${i}`;
              const isProcessing = processingFiles.includes(name);
              return (
                <div key={`img-${i}`} className="relative inline-block">
                  <img
                    src={previewUrl}
                    alt={name}
                    className="w-16 h-16 object-cover border"
                    style={{
                      borderRadius: "var(--border-radius)",
                      borderColor: "var(--border-color)",
                      opacity: isProcessing ? 0.7 : 1,
                    }}
                  />
                  {isProcessing && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded">
                      <Eye className="w-4 h-4 text-white animate-pulse" />
                    </div>
                  )}
                  <button
                    className="absolute -top-1 -right-1 rounded-full p-0.5 text-xs hover:opacity-80 transition-opacity"
                    style={{
                      backgroundColor: "var(--destructive-color)",
                      color: "var(--destructive-foreground)",
                    }}
                    onClick={() => {
                      onRemoveImage(i);
                    }}
                    aria-label={`Remove ${name}`}
                    title={`Remove ${name}`}
                    disabled={isProcessing}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
            {pendingFiles.map((f, i) => {
              const isProcessing = processingFiles.includes(f.name);
              return (
                <span
                  key={`file-${i}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs shadow-sm"
                  style={{
                    borderRadius: "9999px",
                    border: `1px solid var(--primary-color)`,
                    backgroundColor:
                      "color-mix(in srgb, var(--primary-color) 5%, transparent)",
                    opacity: isProcessing ? 0.7 : 1,
                  }}
                >
                  {isProcessing ? (
                    <Eye
                      className="w-3 h-3 animate-pulse"
                      style={{ color: "var(--primary-color)" }}
                    />
                  ) : (
                    <Paperclip
                      className="w-3 h-3"
                      style={{ color: "var(--primary-color)" }}
                    />
                  )}
                  <span
                    className="max-w-[140px] truncate font-medium"
                    style={{ color: "var(--foreground-color)" }}
                  >
                    {f.name}
                  </span>
                  <span style={{ color: "var(--muted-foreground)" }}>
                    {formatBytes(f.size)}
                  </span>
                  <button
                    className="ml-1 rounded-full p-0.5 transition-colors hover:opacity-80"
                    style={{
                      backgroundColor: "var(--muted-color)",
                      color: "var(--muted-foreground)",
                    }}
                    onClick={() => onRemoveFile(i)}
                    aria-label={`Remove ${f.name}`}
                    title={`Remove ${f.name}`}
                    disabled={isProcessing}
                    onMouseEnter={(e) => {
                      if (!isProcessing) {
                        e.target.style.backgroundColor =
                          "var(--destructive-color)";
                        e.target.style.color = "var(--destructive-foreground)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.backgroundColor = "var(--muted-color)";
                      e.target.style.color = "var(--muted-foreground)";
                    }}
                  >
                    ✕
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      )}
      <div
        className={`absolute right-3 ${hasPending ? "top-1/4" : "top-1/2"} -translate-y-1/2 flex gap-1`}
      >
        <label
          className="cursor-pointer rounded-md p-1.5 transition-all hover:scale-105"
          style={{
            color: "var(--muted-foreground)",
            borderRadius: "var(--button-radius)",
          }}
          title={text?.imageUploadHint || "Upload images"}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "var(--muted-color)";
            e.target.style.color = "var(--foreground-color)";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "transparent";
            e.target.style.color = "var(--muted-foreground)";
          }}
        >
          <input
            type="file"
            className="hidden"
            accept="image/*"
            multiple
            onChange={(e) => {
              const files = e.target.files;
              if (files) {
                onAttachImages(Array.from(files));
              }
            }}
            aria-label={text?.imageUploadLabel || "Upload images"}
          />
          <ImageIcon className="w-4 h-4" />
        </label>
        <label
          className="cursor-pointer rounded-md p-1.5 transition-all hover:scale-105"
          style={{
            color: "var(--muted-foreground)",
            borderRadius: "var(--button-radius)",
          }}
          title={text?.fileUploadHint || "Upload files"}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "var(--muted-color)";
            e.target.style.color = "var(--foreground-color)";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "transparent";
            e.target.style.color = "var(--muted-foreground)";
          }}
        >
          <input
            type="file"
            className="hidden"
            multiple
            accept=".json,.csv,.pdf,.log,.md,.txt"
            onChange={(e) => e.target.files && onAttachFiles(e.target.files)}
            aria-label={text?.fileUploadLabel || "Upload files"}
          />
          <Paperclip className="w-4 h-4" />
        </label>
      </div>
    </>
  );
};

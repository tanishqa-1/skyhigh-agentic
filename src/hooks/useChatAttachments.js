import { useCallback, useMemo, useRef, useState } from "react";
import { ocrService } from "../utilities/ocr";

const isFileSizeAllowed = (file, maxFileSizeMb) => {
  if (!file || !maxFileSizeMb) return false;
  return file.size / (1024 * 1024) <= maxFileSizeMb;
};

export const useChatAttachments = (behaviorConfig) => {
  const [pendingFiles, setPendingFiles] = useState([]);
  const [pendingImages, setPendingImages] = useState([]);
  const [processingFiles, setProcessingFiles] = useState([]);
  const extractedTextsRef = useRef(new Map());

  const processFileWithOCR = useCallback(async (file) => {
    if (!file) return;
    setProcessingFiles((prev) => [...prev, file.name]);
    try {
      const extractedText = await ocrService.extractTextFromFile(file);
      if (extractedText) {
        extractedTextsRef.current.set(file.name, extractedText);
      }
    } catch (error) {
      console.error("OCR processing failed for", file.name, ":", error);
    } finally {
      setProcessingFiles((prev) => prev.filter((name) => name !== file.name));
    }
  }, []);

  const attachFiles = useCallback(
    (files) => {
      if (!files) return;
      setPendingFiles((prev) => {
        const next = [...prev];
        Array.from(files).forEach((file) => {
          if (next.length >= behaviorConfig.maxFiles) return;
          if (!isFileSizeAllowed(file, behaviorConfig.maxFileSizeMb)) return;
          next.push(file);
          processFileWithOCR(file);
        });
        return next;
      });
    },
    [behaviorConfig.maxFileSizeMb, behaviorConfig.maxFiles, processFileWithOCR],
  );

  const attachImages = useCallback(
    (files) => {
      if (!files) return;
      setPendingImages((prev) => {
        const next = [...prev];
        Array.from(files).forEach((file) => {
          if (!file.type.startsWith("image/")) return;
          if (next.length >= behaviorConfig.maxFiles) return;
          if (!isFileSizeAllowed(file, behaviorConfig.maxFileSizeMb)) return;
          const previewUrl = URL.createObjectURL(file);
          next.push({ file, previewUrl });
          processFileWithOCR(file);
        });
        return next;
      });
    },
    [behaviorConfig.maxFileSizeMb, behaviorConfig.maxFiles, processFileWithOCR],
  );

  const removePendingFile = useCallback((index) => {
    setPendingFiles((prev) => {
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      if (removed) {
        extractedTextsRef.current.delete(removed.name);
        setProcessingFiles((prevProcessing) =>
          prevProcessing.filter((name) => name !== removed.name),
        );
      }
      return next;
    });
  }, []);

  const removePendingImage = useCallback((index) => {
    setPendingImages((prev) => {
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      if (removed?.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      if (removed?.file?.name) {
        extractedTextsRef.current.delete(removed.file.name);
        setProcessingFiles((prevProcessing) =>
          prevProcessing.filter((name) => name !== removed.file.name),
        );
      }
      return next;
    });
  }, []);

  const clearAttachments = useCallback((options = {}) => {
    const { keepImagePreviews = false } = options;
    setPendingFiles([]);
    setPendingImages((prev) => {
      if (!keepImagePreviews) {
        prev.forEach((img) => {
          if (img?.previewUrl) URL.revokeObjectURL(img.previewUrl);
        });
      }
      return [];
    });
    setProcessingFiles([]);
    extractedTextsRef.current.clear();
  }, []);

  const getAllAttachments = useCallback(
    () => [...pendingFiles, ...pendingImages.map((img) => img.file)],
    [pendingFiles, pendingImages],
  );

  const buildAttachmentContent = useCallback(
    (baseContent) => {
      const attachments = getAllAttachments();
      const extracted = attachments
        .map((file) => {
          const content = extractedTextsRef.current.get(file.name);
          return content
            ? `\n\n[Extracted from ${file.name}]:\n${content}`
            : null;
        })
        .filter(Boolean);
      if (!extracted.length) {
        return baseContent;
      }
      return `${baseContent}${extracted.join("")}`;
    },
    [getAllAttachments],
  );

  const getFilesPayload = useCallback(
    () =>
      pendingFiles.map((file) => ({
        name: file.name,
        size: file.size,
        mime: file.type,
      })),
    [pendingFiles],
  );

  const getImagesPayload = useCallback(
    () =>
      pendingImages.map((item) => ({
        name: item.file.name,
        size: item.file.size,
        mime: item.file.type,
        image_url: { url: item.previewUrl },
      })),
    [pendingImages],
  );

  const hasAttachments = useMemo(
    () => pendingFiles.length > 0 || pendingImages.length > 0,
    [pendingFiles.length, pendingImages.length],
  );

  return {
    pendingFiles,
    pendingImages,
    processingFiles,
    attachFiles,
    attachImages,
    removePendingFile,
    removePendingImage,
    clearAttachments,
    buildAttachmentContent,
    getFilesPayload,
    getImagesPayload,
    hasAttachments,
  };
};

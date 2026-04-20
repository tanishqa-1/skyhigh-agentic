class OCRService {
  constructor() {
    this.worker = null;
    this.isInitialized = false;
    this.initPromise = null;
  }

  async initialize() {
    if (this.isInitialized) return;
    if (this.initPromise) {
      await this.initPromise;
      return;
    }

    try {
      this.initPromise = (async () => {
        const { createWorker } = await import("tesseract.js");
        this.worker = await createWorker("eng");
        this.isInitialized = true;
      })();
      await this.initPromise;
    } catch (error) {
      this.initPromise = null;
      console.error("Failed to initialize OCR worker:", error);
      throw error;
    }
  }

  async extractTextFromImage(imageFile) {
    try {
      await this.initialize();
      const {
        data: { text },
      } = await this.worker.recognize(imageFile);
      return text.trim();
    } catch (error) {
      console.error("OCR extraction failed:", error);
      return "";
    }
  }

  async extractTextFromPDF(pdfFile) {
    try {
      const arrayBuffer = await pdfFile.arrayBuffer();
      const text = new TextDecoder().decode(arrayBuffer);
      return text;
    } catch (error) {
      console.error("PDF text extraction failed:", error);
      return "";
    }
  }

  async extractTextFromFile(file) {
    const fileType = file.type.toLowerCase();
    if (fileType.startsWith("image/")) {
      return await this.extractTextFromImage(file);
    } else if (fileType === "application/pdf") {
      return await this.extractTextFromPDF(file);
    } else if (fileType.startsWith("text/")) {
      try {
        return await file.text();
      } catch (error) {
        console.error("Text file reading failed:", error);
        return "";
      }
    }
    return "";
  }

  async terminate() {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
      this.isInitialized = false;
      this.initPromise = null;
    }
  }
}

export const ocrService = new OCRService();

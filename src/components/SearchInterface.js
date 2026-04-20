import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * props:
 * - config: { endpoints: { scripts: string[] } }
 * - isActive: boolean - whether the panel is visible / active
 * - onEmpty: function - called once if UI never renders
 * - onError: function - called on load/bootstrap errors
 */
export const SearchInterface = ({
  config,
  isActive = false,
  onEmpty,
  onError,
}) => {
  const suAppRef = useRef(null);
  const [assetsReady, setAssetsReady] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const [loadingError, setLoadingError] = useState(null);

  const bootstrappedRef = useRef(false);
  const emptyNotifiedRef = useRef(false);

  const scripts = useMemo(() => {
    if (
      !config ||
      !config.endpoints ||
      !Array.isArray(config.endpoints.scripts)
    ) {
      return [];
    }
    return Array.from(new Set(config.endpoints.scripts));
  }, [config]);

  const loadAsset = (fileUrl) => {
    if (!fileUrl) return Promise.resolve();
    if (typeof document === "undefined") return Promise.resolve();

    if (document.querySelector('[data-su-asset="' + fileUrl + '"]')) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      if (fileUrl.endsWith(".css")) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = fileUrl;
        link.dataset.suAsset = fileUrl;
        link.onload = () => resolve();
        link.onerror = () =>
          reject(new Error("Failed to load stylesheet: " + fileUrl));
        document.head.appendChild(link);
        return;
      }

      if (fileUrl.endsWith(".js")) {
        const script = document.createElement("script");
        script.src = fileUrl;
        script.async = false;
        script.defer = true;
        script.dataset.suAsset = fileUrl;
        script.onload = () => resolve();
        script.onerror = () =>
          reject(new Error("Failed to load script: " + fileUrl));
        document.head.appendChild(script);
        return;
      }

      resolve();
    });
  };

  // Load all assets once
  useEffect(() => {
    if (!scripts.length) {
      setAssetsReady(false);
      return;
    }

    let cancelled = false;

    const loadAll = async () => {
      try {
        await Promise.all(scripts.map((url) => loadAsset(url)));
        if (!cancelled) {
          setAssetsReady(true);
        }
      } catch (err) {
        const error =
          err instanceof Error
            ? err
            : new Error("Failed to load search assets");
        console.error("SearchInterface: error loading assets", error);
        setLoadingError(error);
        if (onError) onError(error);
      }
    };

    loadAll();

    return () => {
      cancelled = true;
    };
  }, [scripts, onError]);

  // Wait for SDK globals (window.searchunify & window.angular)
  useEffect(() => {
    if (!assetsReady) {
      setSdkReady(false);
      return;
    }

    let cancelled = false;

    const waitForSdk = () => {
      if (cancelled) return;

      const w = window;
      const hasSdk = !!w.searchunify && !!w.angular;

      if (hasSdk) {
        setSdkReady(true);
        return;
      }

      setTimeout(waitForSdk, 100);
    };

    waitForSdk();

    return () => {
      cancelled = true;
    };
  }, [assetsReady]);

  // Bootstrap Angular into the container when active & SDK ready
  useEffect(() => {
    if (!sdkReady || !isActive) return;

    const node = suAppRef.current;
    if (!node) return;

    const w = window;
    const angularGlobal = w.angular;
    if (!angularGlobal) return;

    const hasContent = node.childElementCount > 0;

    if (bootstrappedRef.current && hasContent) return;

    try {
      if (!bootstrappedRef.current) {
        angularGlobal.bootstrap(node, ["searchUnifyApp"]);
        bootstrappedRef.current = true;
      }
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Angular bootstrap failed");
      console.error("SearchInterface: bootstrap error", error);
      setLoadingError(error);
      if (onError) onError(error);
    }
  }, [sdkReady, isActive, onError]);

  // Detect white screen / empty UI
  useEffect(() => {
    if (!sdkReady || !isActive) return;

    const node = suAppRef.current;
    if (!node) return;

    let attempts = 0;
    const maxAttempts = 10; // about 3 seconds total at 300ms

    const interval = setInterval(() => {
      attempts += 1;

      const hasContent = node.childElementCount > 0;

      if (hasContent) {
        emptyNotifiedRef.current = false;
        clearInterval(interval);
        return;
      }

      if (
        !hasContent &&
        attempts >= maxAttempts &&
        !emptyNotifiedRef.current &&
        typeof onEmpty === "function"
      ) {
        emptyNotifiedRef.current = true;
        onEmpty();
        clearInterval(interval);
      }
    }, 300);

    return () => clearInterval(interval);
  }, [sdkReady, isActive, onEmpty]);

  const showLoadingOverlay = !assetsReady || !sdkReady;
  const hasError = !!loadingError;

  return (
    <div
      className="flex-1 relative"
      style={{
        backgroundColor: "var(--background-color)",
        color: "var(--foreground-color)",
        overflow: "auto",
      }}
    >
      {hasError && (
        <div
          className="absolute inset-0 flex items-center justify-center text-xs sm:text-sm"
          style={{
            backgroundColor: "var(--background-color)",
            color: "var(--destructive, #dc2626)",
            zIndex: 1,
          }}
        >
          Unable to load search experience.
        </div>
      )}

      {showLoadingOverlay && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center text-xs sm:text-sm">
          Loading search…
        </div>
      )}

      <div su-container="" ng-app="searchUnifyApp" ref={suAppRef}>
        <su-app></su-app>
      </div>
    </div>
  );
};

"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function ServiceWorkerRegistration() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null,
  );
  const isReloading = useRef(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    const handleControllerChange = () => {
      if (!isReloading.current) {
        isReloading.current = true;
        window.location.reload();
      }
    };

    const watchForUpdate = (registration: ServiceWorkerRegistration) => {
      if (registration.waiting) {
        setWaitingWorker(registration.waiting);
      }

      registration.addEventListener("updatefound", () => {
        const installingWorker = registration.installing;
        installingWorker?.addEventListener("statechange", () => {
          if (
            installingWorker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            setWaitingWorker(installingWorker);
          }
        });
      });
    };

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then(watchForUpdate)
        .catch((error: unknown) => {
          console.error("ClassSync service worker registration failed", error);
        });
    };

    window.addEventListener("load", register);
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange,
    );

    return () => {
      window.removeEventListener("load", register);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange,
      );
    };
  }, []);

  const applyUpdate = useCallback(() => {
    waitingWorker?.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  if (!waitingWorker) {
    return null;
  }

  return (
    <aside
      className="update-toast"
      aria-live="polite"
      aria-label="ClassSync update available"
    >
      <div>
        <strong>A ClassSync update is ready</strong>
        <span>Refresh to use the latest version.</span>
      </div>
      <Button onClick={applyUpdate}>
        <RefreshCw aria-hidden="true" size={16} /> Refresh
      </Button>
    </aside>
  );
}

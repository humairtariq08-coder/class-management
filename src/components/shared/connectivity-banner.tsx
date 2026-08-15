"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

export function ConnectivityBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const updateStatus = () => setIsOffline(!navigator.onLine);
    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <aside className="connectivity-banner" role="status">
      <WifiOff aria-hidden="true" size={16} />
      <span>
        You are offline. Protected academic records and submissions require a
        connection.
      </span>
    </aside>
  );
}

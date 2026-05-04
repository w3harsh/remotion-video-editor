"use client";

import { useEffect, useRef, useState } from "react";

const BASIC_CODE = `
export default function Hello() {
  return (
    <div style={{
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#0a0a0f",
      fontFamily: "sans-serif",
    }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 64, fontWeight: 700, color: "#fff", letterSpacing: -2 }}>
          Hello World
        </div>
        <div style={{ fontSize: 20, color: "#888", marginTop: 12 }}>
          Renderer working ✓
        </div>
      </div>
    </div>
  );
}
`;

export default function TestPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState("Waiting for renderer…");

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== "object") return;
      if (e.data.type === "renderer:ready") {
        setStatus("Renderer ready — sending payload…");
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: "renderer:load",
            version: 1,
            payload: {
              kind: "ui",
              mode: "code",
              code: BASIC_CODE,
            },
          },
          "*",
        );
        setStatus("Payload sent ✓");
      }
      if (e.data.type === "renderer:error") {
        setStatus(`Error: ${e.data.message}`);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#000", fontFamily: "sans-serif" }}>
      <div style={{ padding: "8px 16px", background: "#111", borderBottom: "1px solid #222", display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: status.includes("✓") ? "#22c55e" : status.includes("Error") ? "#ef4444" : "#f59e0b", display: "inline-block" }} />
        <span style={{ fontSize: 12, color: "#888" }}>{status}</span>
      </div>
      <iframe
        ref={iframeRef}
        title="Renderer test"
        src="/embed"
        style={{ flex: 1, border: "none" }}
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
}

import React from "react";
import loadingVideo from "../assets/Loading.mp4";

/**
 * Reusable animated video loader using Loading.mp4 across route and data loading screens.
 */
export default function VideoLoader({
  title = "Loading...",
  subtitle = "",
  size = 132,
  fullScreen = true,
  dark = false,
}) {
  const card = (
    <div
      style={{
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: fullScreen ? "16px 24px" : "12px 16px",
        background: "transparent",
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      <video
        src={loadingVideo}
        autoPlay
        loop
        muted
        playsInline
        aria-label={title}
        style={{
          width: size,
          height: size,
          objectFit: "contain",
          borderRadius: 14,
          display: "block",
          mixBlendMode: dark ? "normal" : "multiply",
          marginBottom: title || subtitle ? 12 : 0,
        }}
      />
      {title && (
        <p
          style={{
            margin: 0,
            fontSize: 16,
            fontWeight: 800,
            color: dark ? "#FFFFFF" : "#102A3A",
            letterSpacing: "-0.01em",
          }}
        >
          {title}
        </p>
      )}
      {subtitle && (
        <p
          style={{
            margin: "4px 0 0",
            fontSize: 13,
            fontWeight: 600,
            color: dark ? "rgba(226, 232, 240, 0.75)" : "#64748B",
          }}
        >
          {subtitle}
        </p>
      )}
    </div>
  );

  if (!fullScreen) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 16px" }}>
        {card}
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: dark
          ? "linear-gradient(135deg, #0f0c29 0%, #102A3A 100%)"
          : "radial-gradient(ellipse at 50% 0%, #FFFFFF 0%, #EFF8FC 55%, #DCF1F9 100%)",
      }}
    >
      {card}
    </div>
  );
}

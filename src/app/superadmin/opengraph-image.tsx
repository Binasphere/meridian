import { ImageResponse } from "next/og";

export const alt = "Super admin";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link preview for /superadmin: quiet, neutral, with the sign-in's shapes. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: 480,
            height: "100%",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            background: "#e9e9ea",
            position: "relative",
          }}
        >
          <div style={{ position: "absolute", left: 150, bottom: 0, width: 230, height: 380, borderRadius: "115px 115px 0 0", background: "#fbc3d9", display: "flex" }} />
          <div style={{ position: "absolute", left: 40, bottom: 0, width: 200, height: 230, borderRadius: 100, background: "#80d0d6", display: "flex" }} />
          <div style={{ position: "absolute", left: 190, bottom: 0, width: 200, height: 200, borderRadius: 100, background: "#3d9cf8", display: "flex" }} />
          <div style={{ position: "absolute", left: 60, top: 90, width: 250, height: 80, borderRadius: 40, background: "#f45f7e", display: "flex" }} />
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "0 80px",
          }}
        >
          <div style={{ fontSize: 84, fontWeight: 700, color: "#0f1115", letterSpacing: -2 }}>
            Super admin
          </div>
          <div style={{ marginTop: 18, fontSize: 32, color: "#6b6e78" }}>
            Sign in to manage your domains
          </div>
          <div style={{ marginTop: 44, width: 120, height: 4, background: "#2a5fd0", display: "flex" }} />
        </div>
      </div>
    ),
    size,
  );
}

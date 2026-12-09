import { ImageResponse } from "next/og";

export const alt = "ResuMint — Create ATS-Friendly Resume in Minutes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "linear-gradient(135deg, #08080d 0%, #101b1a 55%, #052e2b 100%)",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              background: "#14b8a6",
              color: "#052e2b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "38px",
              fontWeight: 800,
            }}
          >
            R
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "34px", fontWeight: 700, letterSpacing: "-1px" }}>ResuMint</span>
            <span style={{ fontSize: "17px", color: "#5eead4" }}>Team Udbhav</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: "920px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "70px",
              lineHeight: 1.05,
              fontWeight: 800,
              letterSpacing: "-3px",
            }}
          >
            Create an ATS-friendly resume in minutes.
          </div>
          <div style={{ display: "flex", marginTop: "28px", fontSize: "28px", color: "#a1a1aa" }}>
            Private by default · No login · No watermarks · Works offline
          </div>
        </div>

        <div style={{ display: "flex", gap: "14px", fontSize: "20px", color: "#5eead4" }}>
          <span>resumint.vercel.app</span>
          <span style={{ color: "#3f3f46" }}>•</span>
          <span>Built entirely in your browser</span>
        </div>
      </div>
    ),
    size
  );
}

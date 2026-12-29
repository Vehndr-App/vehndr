import { ImageResponse } from "next/og";
import {
  coverToDataUrl,
  fetchSharedList,
  itemCountLabel,
  pickCoverImageUrl,
} from "./sharedListMeta";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Inventory list on Vehndr";

export default async function OpenGraphImage({ params }) {
  const { token } = await params;
  const data = await fetchSharedList(token);

  const listName = data?.name?.trim() || "Inventory list";
  const vendorName = (data?.vendorName || data?.vendor_name || "").trim();
  const itemCount = data?.itemCount ?? data?.item_count ?? data?.items?.length ?? 0;
  const coverUrl = pickCoverImageUrl(data);
  const photoSrc = coverUrl ? await coverToDataUrl(coverUrl) : null;

  const subtitle = [itemCountLabel(itemCount), vendorName].filter(Boolean).join(" · ");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "linear-gradient(135deg, #e0f2fe 0%, #f3e8ff 50%, #fff1f2 100%)",
          fontFamily: "sans-serif",
        }}
      >
        {photoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoSrc}
            alt=""
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        ) : null}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to top, rgba(15,10,30,0.9) 0%, rgba(15,10,30,0.4) 50%, rgba(15,10,30,0.15) 100%)",
            display: "flex",
          }}
        />

        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            padding: "56px 64px",
            width: "100%",
            height: "100%",
            color: "white",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.85)",
              marginBottom: 14,
            }}
          >
            Inventory list
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 58,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              maxWidth: 980,
            }}
          >
            {listName}
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 18,
              fontSize: 30,
              fontWeight: 600,
              color: "rgba(255,255,255,0.92)",
            }}
          >
            {subtitle || "Shared on Vehndr"}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
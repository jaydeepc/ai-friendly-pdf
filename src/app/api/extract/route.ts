import { NextRequest, NextResponse } from "next/server";
import { extractPage } from "@/lib/providers";
import type { Provider } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300; // allow slow pages on hosted platforms

const PROVIDERS: Provider[] = ["openai", "gemini", "anthropic", "mock"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const provider = body?.provider as Provider;
    const pageNumber = Number(body?.pageNumber);
    const imageB64 = typeof body?.imageB64 === "string" ? body.imageB64 : "";
    const mediaType =
      typeof body?.mediaType === "string" ? body.mediaType : "image/jpeg";
    const rawText = typeof body?.rawText === "string" ? body.rawText : "";

    const required = (process.env.CONVERT_PASSWORD || "").trim();
    if (required) {
      const given =
        typeof body?.accessCode === "string" ? body.accessCode.trim() : "";
      if (given !== required) {
        return NextResponse.json(
          { ok: false, error: "Invalid access code" },
          { status: 401 },
        );
      }
    }

    if (!PROVIDERS.includes(provider)) {
      return NextResponse.json(
        { ok: false, error: `Unknown provider "${String(provider)}"` },
        { status: 400 },
      );
    }
    if (!Number.isFinite(pageNumber) || pageNumber < 1) {
      return NextResponse.json(
        { ok: false, error: "pageNumber must be a positive integer" },
        { status: 400 },
      );
    }
    if (provider !== "mock" && imageB64.length < 100) {
      return NextResponse.json(
        { ok: false, error: "imageB64 missing or too small" },
        { status: 400 },
      );
    }
    if (imageB64.length > 8_000_000) {
      return NextResponse.json(
        { ok: false, error: "page image too large" },
        { status: 413 },
      );
    }

    const model = typeof body?.model === "string" ? body.model : "";
    const slide = await extractPage(provider, model, {
      pageNumber,
      imageB64,
      mediaType,
      rawText,
    });
    return NextResponse.json({ ok: true, slide });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

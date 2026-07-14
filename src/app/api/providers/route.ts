import { NextResponse } from "next/server";
import { configuredProviders } from "@/lib/providers";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(configuredProviders());
}

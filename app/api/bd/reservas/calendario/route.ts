import { NextRequest, NextResponse } from "next/server";
import { cabecerasBackend } from "@/lib/api/cabecerasBackend";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const queryString = searchParams.toString();
  const url = `${BACKEND_URL}/bd/reservas/calendario${queryString ? `?${queryString}` : ""}`;

  const res = await fetch(url, {
    method: "GET",
    headers: cabecerasBackend(request),
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

import { NextRequest, NextResponse } from "next/server";
import { cabecerasBackend } from "@/lib/api/cabecerasBackend";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = `${BACKEND_URL}/bd/clientes/${id}`;

  const res = await fetch(url, {
    method: "GET",
    headers: cabecerasBackend(request),
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const url = `${BACKEND_URL}/bd/clientes/${id}`;

  const res = await fetch(url, {
    method: "PATCH",
    headers: cabecerasBackend(request),
    body: JSON.stringify(body),
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = `${BACKEND_URL}/bd/clientes/${id}`;

  const res = await fetch(url, {
    method: "DELETE",
    headers: cabecerasBackend(request),
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

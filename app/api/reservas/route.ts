import { NextRequest, NextResponse } from "next/server";
import { cabecerasBackend } from "@/lib/api/cabecerasBackend";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const local = searchParams.get("local");
  const semana = searchParams.get("semana");
  
  if (!local) {
    return NextResponse.json({ error: "local is required" }, { status: 400 });
  }

  const fechaDesde = searchParams.get("fecha_desde");
  const fechaHasta = searchParams.get("fecha_hasta");
  
  let url: string;
  const queryParams = new URLSearchParams();
  queryParams.set("local", local);
  
  if (fechaDesde && fechaHasta) {
    queryParams.set("fecha_desde", fechaDesde);
    queryParams.set("fecha_hasta", fechaHasta);
    url = `${BACKEND_URL}/bd/reservas?${queryParams.toString()}`;
  } else if (semana) {
    const weekNum = parseInt(semana);
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday + (weekNum - 1) * 7);
    monday.setHours(0, 0, 0, 0);
    
    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 5);
    
    queryParams.set("fecha_desde", monday.toISOString().split("T")[0]);
    queryParams.set("fecha_hasta", friday.toISOString().split("T")[0]);
    url = `${BACKEND_URL}/bd/reservas?${queryParams.toString()}`;
  } else {
    return NextResponse.json({ error: "semana or fecha_desde/fecha_hasta required" }, { status: 400 });
  }

  const res = await fetch(url, {
    method: "GET",
    headers: cabecerasBackend(request),
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const url = `${BACKEND_URL}/bd/reservas`;
  const reservaPendiente = {
    ...body,
    estado: "PENDIENTE",
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reservaPendiente),
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

// Sin proxy PATCH: editar una reserva requiere token y las mutaciones van
// directo al backend vía apiClient (lib/api/reservas.ts), que sí lo adjunta.

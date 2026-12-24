import { NextResponse } from "next/server";
import { listCenters } from "../../../lib/db.js";

export const dynamic = "force-dynamic";

// Public website never receives user requests. Only real centers are public.
export async function GET() {
  try {
    return NextResponse.json({ centers: await listCenters() });
  } catch {
    return NextResponse.json({ centers: [] });
  }
}

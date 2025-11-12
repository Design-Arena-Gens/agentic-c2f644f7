import { NextResponse } from "next/server";
import { dataset } from "@/lib/sample-data";

export function GET() {
  return NextResponse.json(dataset.alerts);
}

import { type NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

const normalize = (item: any) =>
  item
    ? {
      ...item,
      id: String(item.id ?? item.destinationId ?? item.destination_id ?? ""),
    }
    : null;

// ❗ Next.js 16: params nằm trong Promise
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params; // <-- FIX QUAN TRỌNG

    const backendUrl = getBackendUrl();
    console.log("[destination detail API] backend URL", backendUrl);

    const destinationId = Number(id);
    const query = new URLSearchParams({ limit: "1" });

    if (!Number.isNaN(destinationId)) {
      query.append("destination_id", destinationId.toString());
    } else {
      query.append("q", id);
    }

    const requestUrl = `${backendUrl}/destinations?${query.toString()}`;
    console.log("[destination detail API] fetching", requestUrl);

    const response = await fetch(
      requestUrl,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        next: { revalidate: 1800 },
      }
    );

    if (!response.ok) {
      throw new Error(`FastAPI error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log("[destination detail API] response meta", data?.meta, "items", Array.isArray(data?.items) ? data.items.length : 0);
    const destination = normalize(data.items?.[0]);

    if (!destination) {
      return NextResponse.json(
        { success: false, error: "Destination not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      destination,
    });
  } catch (error) {
    console.error("Destination detail API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch destination",
      },
      { status: 500 }
    );
  }
}

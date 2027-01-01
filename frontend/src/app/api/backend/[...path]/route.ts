import { NextRequest, NextResponse } from "next/server";

const DEFAULT_BACKEND_URL = "http://127.0.0.1:8000";

function getServerBackendUrl(): string {
  const configured = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  const base =
    configured && configured.length > 0 ? configured : DEFAULT_BACKEND_URL;
  return base.replace(/\/+$/, "");
}

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const targetPath = `/${path.join("/")}`;
  const search = req.nextUrl.search;
  const targetUrl = `${getServerBackendUrl()}${targetPath}${search}`;

  const forwardHeaders = new Headers();
  const auth = req.headers.get("authorization");
  if (auth) forwardHeaders.set("authorization", auth);
  const accept = req.headers.get("accept");
  if (accept) forwardHeaders.set("accept", accept);
  const contentType = req.headers.get("content-type");
  if (contentType) forwardHeaders.set("content-type", contentType);

  let body: ArrayBuffer | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = await req.arrayBuffer();
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body,
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    const upstreamCt = upstream.headers.get("content-type");
    if (upstreamCt) {
      responseHeaders.set("content-type", upstreamCt);
    }

    const payload = await upstream.arrayBuffer();
    return new NextResponse(payload, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        proxy_network_error: true,
        error: {
          code: "NETWORK_UNREACHABLE",
          message: `Unable to reach the FastAPI backend at ${getServerBackendUrl()}.`,
          details: [],
        },
      },
      { status: 503 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;

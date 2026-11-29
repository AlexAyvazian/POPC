const ORIGIN = "https://popc-8rk.pages.dev";

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const target = new URL(incoming.pathname + incoming.search, ORIGIN);
    const headers = new Headers(request.headers);
    headers.set("X-POPC-Public-Host", incoming.hostname);

    const upstreamRequest = new Request(target, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      redirect: "manual"
    });
    const upstream = await fetch(upstreamRequest);
    const response = new Response(upstream.body, upstream);

    const location = response.headers.get("location");
    if (location) {
      response.headers.set(
        "location",
        location.replace(ORIGIN, incoming.origin)
      );
    }

    return response;
  }
};

// Clean public Pages entrypoint: peopleoverpower.pages.dev

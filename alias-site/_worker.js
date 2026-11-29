const ORIGIN = "https://popc-8rk.pages.dev";

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const target = new URL(incoming.pathname + incoming.search, ORIGIN);
    const upstream = await fetch(new Request(target, request));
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

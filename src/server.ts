import { migrate, queries } from "./db";

const PORT = process.env.PORT || 3000;
const RATE_LIMIT_MAX = 10; // requests per hour
const CODE_LENGTH = 6;

// Run migrations on startup
migrate();

// Generate random short code
function generateCode(): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// Rate limiting check
function checkRateLimit(ip: string): boolean {
  // Cleanup old entries periodically
  if (Math.random() < 0.1) {
    queries.cleanupRateLimits.run();
  }

  const result = queries.checkRateLimit.get(ip);

  if (!result) {
    queries.insertRateLimit.run(ip);
    return true;
  }

  const windowStart = new Date(result.window_start);
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  if (windowStart < hourAgo) {
    // Reset window
    queries.updateRateLimit.run(1, ip);
    return true;
  }

  if (result.count >= RATE_LIMIT_MAX) {
    return false;
  }

  queries.updateRateLimit.run(result.count + 1, ip);
  return true;
}

// Get client IP
function getClientIP(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return "unknown";
}

// Validate URL
function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const server = Bun.serve({
  port: PORT,
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS headers
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // Handle OPTIONS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    // Health check
    if (path === "/" && request.method === "GET") {
      return new Response(
        JSON.stringify({
          status: "ok",
          service: "shortlink-lite",
          version: "1.0.0",
        }),
        {
          headers: { ...headers, "Content-Type": "application/json" },
        }
      );
    }

    // POST /shorten - Create short link
    if (path === "/shorten" && request.method === "POST") {
      const ip = getClientIP(request);

      // Check rate limit
      if (!checkRateLimit(ip)) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Try again later." }),
          {
            status: 429,
            headers: { ...headers, "Content-Type": "application/json" },
          }
        );
      }

      try {
        const body = await request.json();
        const { url: originalUrl } = body;

        if (!originalUrl || typeof originalUrl !== "string") {
          return new Response(
            JSON.stringify({ error: "URL is required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            }
          );
        }

        if (!isValidUrl(originalUrl)) {
          return new Response(
            JSON.stringify({ error: "Invalid URL format" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            }
          );
        }

        // Generate unique code
        let code = generateCode();
        let attempts = 0;
        const maxAttempts = 10;

        while (attempts < maxAttempts) {
          try {
            const link = queries.createLink.get(code, originalUrl);

            const shortUrl = `${url.origin}/${link!.code}`;
            return new Response(
              JSON.stringify({
                code: link!.code,
                original_url: link!.original_url,
                short_url: shortUrl,
                created_at: link!.created_at,
              }),
              {
                status: 201,
                headers: { ...headers, "Content-Type": "application/json" },
              }
            );
          } catch (err: any) {
            if (err.message.includes("UNIQUE constraint failed")) {
              code = generateCode();
              attempts++;
            } else {
              throw err;
            }
          }
        }

        return new Response(
          JSON.stringify({ error: "Failed to generate unique code" }),
          {
            status: 500,
            headers: { ...headers, "Content-Type": "application/json" },
          }
        );
      } catch (err) {
        return new Response(
          JSON.stringify({ error: "Invalid request body" }),
          {
            status: 400,
            headers: { ...headers, "Content-Type": "application/json" },
          }
        );
      }
    }

    // GET /stats/:code - View stats
    if (path.startsWith("/stats/") && request.method === "GET") {
      const code = path.slice(7);

      if (!code) {
        return new Response(
          JSON.stringify({ error: "Code is required" }),
          {
            status: 400,
            headers: { ...headers, "Content-Type": "application/json" },
          }
        );
      }

      const link = queries.getLinkByCode.get(code);

      if (!link) {
        return new Response(
          JSON.stringify({ error: "Link not found" }),
          {
            status: 404,
            headers: { ...headers, "Content-Type": "application/json" },
          }
        );
      }

      return new Response(
        JSON.stringify({
          code: link.code,
          original_url: link.original_url,
          created_at: link.created_at,
          clicks: link.clicks,
        }),
        {
          headers: { ...headers, "Content-Type": "application/json" },
        }
      );
    }

    // GET /:code - Redirect to original URL
    if (path.length > 1 && request.method === "GET") {
      const code = path.slice(1);
      const link = queries.getLinkByCode.get(code);

      if (!link) {
        return new Response("Link not found", { status: 404 });
      }

      // Increment clicks
      queries.incrementClicks.run(code);

      return new Response(null, {
        status: 302,
        headers: {
          Location: link.original_url,
        },
      });
    }

    return new Response("Not Found", { status: 404 });
  },
});

console.log(`Server running on http://localhost:${server.port}`);

import { verifyToken } from "@/lib/auth/jwt";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.split(" ")[1];

  if (!token) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    verifyToken(token);
    return new Response("OK", { status: 200 });
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }
}

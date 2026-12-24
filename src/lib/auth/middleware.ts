// import { type NextRequest, NextResponse } from "next/server"
// import { verifyAccessToken, extractTokenFromHeader, type JWTPayload } from "./jwt"
// import type { Role } from "@prisma/client"

// export interface AuthenticatedRequest extends NextRequest {
//   user: JWTPayload
// }

// interface WithAuthOptions {
//   roles?: Role[]
// }

// export function withAuth(
//   handler: (req: AuthenticatedRequest) => Promise<NextResponse>,
//   options: WithAuthOptions = {},
// ) {
//   return async (req: NextRequest) => {
//     const authHeader = req.headers.get("authorization")
//     const token = extractTokenFromHeader(authHeader)

//     if (!token) {
//       return NextResponse.json(
//         { success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } },
//         { status: 401 },
//       )
//     }

//     const payload = verifyAccessToken(token)

//     if (!payload) {
//       return NextResponse.json(
//         { success: false, error: { code: "UNAUTHORIZED", message: "Invalid or expired token" } },
//         { status: 401 },
//       )
//     }

//     const authenticatedReq = req as AuthenticatedRequest
//     authenticatedReq.user = payload

//     // Role-based access control
//     if (options.roles && options.roles.length > 0) {
//       const userRole = payload.role
//       if (userRole !== "SUPERADMIN" && !options.roles.includes(userRole)) {
//         return NextResponse.json(
//           { success: false, error: { code: "FORBIDDEN", message: "Insufficient permissions" } },
//           { status: 403 },
//         )
//       }
//     }

//     return handler(authenticatedReq)
//   }
// }

// /**
//  * @deprecated Use withAuth with roles option instead
//  */
// export function requireRole(...allowedRoles: Role[]) {
//   return (handler: (req: AuthenticatedRequest) => Promise<NextResponse>) => {
//     return withAuth(handler, { roles: allowedRoles })
//   }
// }

// /**
//  * Helper function to verify token and return payload
//  */
// export async function verifyToken(req: NextRequest): Promise<JWTPayload | null> {
//   try {
//     const authHeader = req.headers.get("authorization")
//     const token = extractTokenFromHeader(authHeader)
//     if (!token) return null

//     const payload = verifyAccessToken(token)
//     return payload ?? null
//   } catch (err) {
//     console.error("verifyToken error:", err)
//     return null
//   }
// }



import { type NextRequest, NextResponse } from "next/server"
import { verifyAccessToken, extractTokenFromHeader, type JWTPayload } from "./jwt"
import type { Role } from "@prisma/client"

export interface AuthenticatedRequest extends NextRequest {
  user: JWTPayload
}

interface WithAuthOptions {
  roles?: Role[]
}

export function withAuth<T extends { params?: Record<string, unknown> }>(
  handler: (req: AuthenticatedRequest, context: T) => Promise<NextResponse>,
  options: WithAuthOptions = {},
) {
  return async (req: NextRequest, context: T) => {
    const authHeader = req.headers.get("authorization")
    const token = extractTokenFromHeader(authHeader)

    if (!token) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } },
        { status: 401 },
      )
    }

    const payload = verifyAccessToken(token)

    if (!payload) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid or expired token" } },
        { status: 401 },
      )
    }

    const authenticatedReq = req as AuthenticatedRequest
    authenticatedReq.user = payload

    if (options.roles && options.roles.length > 0) {
      const userRole = payload.role
      if (userRole !== "SUPERADMIN" && !options.roles.includes(userRole)) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Insufficient permissions" } },
          { status: 403 },
        )
      }
    }

    return handler(authenticatedReq, context)
  }
}

export async function verifyToken(req: NextRequest): Promise<JWTPayload | null> {
  try {
    const authHeader = req.headers.get("authorization");
    const token = extractTokenFromHeader(authHeader)
    if (!token) return null

    const payload = verifyAccessToken(token)
    return payload ?? null
  } catch (err) {
    console.error("verifyToken error:", err)
    return null
  }
}

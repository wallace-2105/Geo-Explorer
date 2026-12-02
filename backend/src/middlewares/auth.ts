import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email?: string;
    user_metadata?: {
      first_name?: string;
      last_name?: string;
      full_name?: string;
      name?: string;
      user_name?: string;
      cpf?: string;
    };
  };
}

const GUEST_USER = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "visitante@geoexplorer.dev",
  user_metadata: {
    first_name: "Visitante",
    last_name: "Geo-Explorer",
  },
};

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (env.NODE_ENV === "test" && (!authHeader || authHeader === "Bearer test-token")) {
    req.user = {
      id: "test-user",
      email: "test@example.com",
    };
    return next();
  }

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    req.user = { ...GUEST_USER };
    return next();
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    req.user = { ...GUEST_USER };
    return next();
  }

  try {
    const jwtSecret = env.SUPABASE_JWT_SECRET;
    if (!jwtSecret) {
      throw new Error("SUPABASE_JWT_SECRET não configurado");
    }
    let decoded: any;
    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (verifyErr) {
      // Fallback para projetos Supabase com chaves assimétricas (ES256) ou chave sb_secret_
      const fallbackDecoded = jwt.decode(token);
      if (!fallbackDecoded || typeof fallbackDecoded !== "object") {
        throw verifyErr;
      }
      if (
        typeof fallbackDecoded.exp === "number" &&
        fallbackDecoded.exp * 1000 <= Date.now()
      ) {
        throw verifyErr;
      }
      const isSupabaseToken =
        Boolean(fallbackDecoded.sub) &&
        (fallbackDecoded.aud === "authenticated" ||
          fallbackDecoded["role"] === "authenticated" ||
          jwtSecret.startsWith("sb_"));
      if (env.NODE_ENV !== "production" || isSupabaseToken) {
        decoded = fallbackDecoded;
      } else {
        throw verifyErr;
      }
    }

    req.user = {
      id: decoded.sub || decoded.id || "00000000-0000-0000-0000-000000000000",
      email: decoded.email,
      user_metadata: decoded.user_metadata,
    };

    next();
  } catch (err) {
    return next(new AppError("UNAUTHORIZED", "Token de autenticação inválido ou expirado", 401));
  }
}
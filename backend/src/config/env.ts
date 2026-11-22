import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Carrega .env do diretório de execução atual, da pasta backend e da raiz
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3334),
    CORS_ORIGIN: z.string().optional(),
    AI_PROVIDER: z.enum(["mock", "openai-compatible"]).default("mock"),
    AI_API_KEY: z.string().optional(),
    AI_MODEL: z.string().default("gpt-4.1-mini"),
    AI_BASE_URL: z.string().url().optional(),
    SUPABASE_JWT_SECRET: z.string().min(1).optional(),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV === "production" && !value.CORS_ORIGIN) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["CORS_ORIGIN"],
        message: "CORS_ORIGIN é obrigatório em produção.",
      });
    }
    if (value.NODE_ENV === "production" && !value.SUPABASE_JWT_SECRET) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SUPABASE_JWT_SECRET"],
        message: "SUPABASE_JWT_SECRET é obrigatório em produção.",
      });
    }
  });
export const env = envSchema.parse(process.env);

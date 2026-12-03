import { mockCertificates } from "@/data/certificates.mock";
import type { Certificate } from "@/types";
import { apiRequest, delay, USE_MOCKS } from "./api";

export const certificatesService = {
  list(): Promise<Certificate[]> {
    if (USE_MOCKS) return delay(mockCertificates, 200);
    return apiRequest<Certificate[]>("/certificates").catch(() => mockCertificates);
  },

  getById(id: string): Promise<Certificate> {
    const fallback = () => {
      const cert = mockCertificates.find((c) => c.id === id);
      if (!cert) return Promise.reject(new Error("Certificado não encontrado."));
      return Promise.resolve(cert);
    };
    if (USE_MOCKS) {
      return fallback();
    }
    return apiRequest<Certificate>(`/certificates/${id}`).catch(() => fallback());
  },
};

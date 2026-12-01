export interface PdfOrgSettings {
  companyName: string;
  companySubtitle: string;
  companyAddress: string;
  adminName: string;
  hrdName: string;
}

const STORAGE_KEY = 'sipres_pdf_org_settings';

export const DEFAULT_PDF_ORG_SETTINGS: PdfOrgSettings = {
  companyName: 'PT. SINERGI PRESENSI INDONESIA (PERSEROAN)',
  companySubtitle: 'SIPRES ENTERPRISE HR SUITE',
  companyAddress:
    'Cyber 2 Tower Lantai 18, Jl. H.R. Rasuna Said Blok X-5, Kav. 13, Jakarta Selatan 12950',
  adminName: 'Rifa Azhar Rahmadhan',
  hrdName: 'Marshela Sachio',
};

export function loadPdfOrgSettings(fallback?: {
  adminName?: string;
  hrdName?: string;
}): PdfOrgSettings {
  const defaults: PdfOrgSettings = {
    ...DEFAULT_PDF_ORG_SETTINGS,
    adminName: fallback?.adminName || DEFAULT_PDF_ORG_SETTINGS.adminName,
    hrdName: fallback?.hrdName || DEFAULT_PDF_ORG_SETTINGS.hrdName,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PdfOrgSettings>;
    return {
      companyName: parsed.companyName?.trim() ? parsed.companyName : defaults.companyName,
      companySubtitle: parsed.companySubtitle?.trim()
        ? parsed.companySubtitle
        : defaults.companySubtitle,
      companyAddress: parsed.companyAddress?.trim()
        ? parsed.companyAddress
        : defaults.companyAddress,
      adminName: parsed.adminName?.trim() ? parsed.adminName : defaults.adminName,
      hrdName: parsed.hrdName?.trim() ? parsed.hrdName : defaults.hrdName,
    };
  } catch {
    return defaults;
  }
}

export function savePdfOrgSettings(settings: PdfOrgSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

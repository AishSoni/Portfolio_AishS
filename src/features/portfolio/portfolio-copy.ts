export interface KioskCopy {
  greeting: string;
  introductions: readonly [string, string, string];
}

export interface PortfolioCopy {
  email: string;
  contactTitle: string;
  contactPrompt: string;
  kiosk: KioskCopy;
}

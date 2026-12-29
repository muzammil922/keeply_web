export type SavedFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
  blob: Blob;
};

export type Note = {
  id: string;
  title: string;
  summary: string;
  bullets: string[];
  skillHint: string;
  sourceFileId?: string;
  sourceName: string;
  extractedText?: string;
  createdAt: string;
  reminderAt: string;
  reminded: boolean;
};

export type QuotaSnapshot = {
  plan: "free" | "plus";
  adsEnabled: boolean;
  describeUsed: number;
  describeLimit: number;
  askUsed: number;
  askLimit: number;
  noteLimit: number;
  resetAt: string;
  planEndsAt?: string | null;
  askPeriod?: "day" | "month";
};

export type AccountUser = {
  id: string;
  email: string;
  name: string;
};

export type IncomingShare = {
  title: string;
  text: string;
  url: string;
  files: File[];
};

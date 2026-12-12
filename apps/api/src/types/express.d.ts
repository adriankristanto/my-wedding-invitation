type Guest = { id: string };

declare global {
  namespace Express {
    interface Request {
      guest?: Guest;
    }
  }
}

export type { Guest };

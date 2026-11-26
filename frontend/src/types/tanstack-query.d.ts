import '@tanstack/react-query';

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: {
      suppressGlobalError?: boolean;
      errorMessage?: string;
    };
    mutationMeta: {
      suppressGlobalError?: boolean;
      errorMessage?: string;
    };
  }
}

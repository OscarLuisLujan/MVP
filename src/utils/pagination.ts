export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export const parsePagination = (
  pageRaw: any,
  limitRaw: any,
  defaultLimit = 20
): PaginationParams => {
  const page = Math.max(1, parseInt(pageRaw) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(limitRaw) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
};
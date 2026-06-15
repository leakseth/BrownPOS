export function normalizePageResponse(data, fallbackPage = 0, fallbackSize = 10) {
  // Supports backend PageResponse and legacy array response.
  if (Array.isArray(data)) {
    return {
      content: data,
      page: fallbackPage,
      size: fallbackSize,
      totalElements: data.length,
      totalPages: 1,
      last: true
    };
  }

  return {
    content: data?.content || [],
    page: data?.page ?? fallbackPage,
    size: data?.size ?? fallbackSize,
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    last: data?.last ?? true
  };
}


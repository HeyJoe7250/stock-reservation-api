export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Request failed with status ${status}`);
  }
}

/** True when the server may have done what we asked without us hearing about it. */
export const isUnanswered = (error: unknown) =>
  !(error instanceof ApiError && error.status < 500);

export const isConflict = (error: unknown) => error instanceof ApiError && error.status === 409;

export async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, init);
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  return response;
}

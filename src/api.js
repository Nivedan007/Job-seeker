async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) return null;
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`The API returned an unexpected response (${response.status}).`);
  }

  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || "The request could not be completed.");
    error.details = data.details;
    throw error;
  }
  return data;
}

export const api = {
  list: (query = {}) => {
    const params = new URLSearchParams();
    if (query.status && query.status !== "All") params.set("status", query.status);
    if (query.search) params.set("search", query.search);
    const suffix = params.size ? `?${params.toString()}` : "";
    return request(`/applications${suffix}`);
  },
  stats: () => request("/applications/stats"),
  create: (application) =>
    request("/applications", { method: "POST", body: JSON.stringify(application) }),
  update: (id, changes) =>
    request(`/applications/${id}`, { method: "PATCH", body: JSON.stringify(changes) }),
  remove: (id) => request(`/applications/${id}`, { method: "DELETE" }),
};

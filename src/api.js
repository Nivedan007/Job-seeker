async function request(path, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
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
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  auth: {
    signup: (credentials) =>
      request("/auth/signup", { method: "POST", body: JSON.stringify(credentials) }),
    login: (credentials) =>
      request("/auth/login", { method: "POST", body: JSON.stringify(credentials) }),
    me: () => request("/auth/me"),
    logout: () => request("/auth/logout", { method: "POST" }),
    saveProfile: (profile) =>
      request("/auth/profile", { method: "PATCH", body: JSON.stringify(profile) }),
    uploadResume: (file) => {
      const body = new FormData();
      body.append("resume", file);
      return request("/auth/resume", { method: "POST", body });
    },
    deleteResume: () => request("/auth/resume", { method: "DELETE" }),
  },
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

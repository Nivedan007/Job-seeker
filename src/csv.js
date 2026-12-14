const COLUMNS = [
  ["Company", (application) => application.company],
  ["Role", (application) => application.role],
  ["Status", (application) => application.status],
  ["Work arrangement", (application) => application.workType],
  ["Location", (application) => application.location],
  ["Application URL", (application) => application.url],
  ["Applied on", (application) => formatDate(application.appliedAt)],
  ["Deadline / follow-up", (application) => formatDate(application.deadline)],
  ["Notes", (application) => application.notes],
];

function formatDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

function escapeCell(value) {
  const text = String(value ?? "");
  const safeText = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function applicationsToCsv(applications) {
  const header = COLUMNS.map(([label]) => escapeCell(label)).join(",");
  const rows = applications.map((application) =>
    COLUMNS.map(([, getValue]) => escapeCell(getValue(application))).join(","),
  );
  return `\uFEFF${[header, ...rows].join("\r\n")}`;
}

export function downloadApplicationsCsv(applications) {
  const blob = new Blob([applicationsToCsv(applications)], {
    type: "text/csv;charset=utf-8",
  });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = `pathway-applications-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 0);
}

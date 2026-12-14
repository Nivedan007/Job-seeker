import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  ExternalLink,
  Filter,
  LayoutDashboard,
  LoaderCircle,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { api } from "./api.js";
import { downloadApplicationsCsv } from "./csv.js";

const STATUSES = ["All", "Saved", "Applied", "Interview", "Offer", "Rejected"];
const PIPELINE = ["Saved", "Applied", "Interview", "Offer"];
const EMPTY_FORM = {
  company: "",
  role: "",
  status: "Saved",
  workType: "Hybrid",
  location: "",
  url: "",
  appliedAt: "",
  deadline: "",
  notes: "",
};

function initials(company = "") {
  return company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

function formatDate(value) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(value));
}

function getDateValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

function isUpcoming(value) {
  if (!value) return false;
  const today = new Date().toISOString().slice(0, 10);
  return new Date(value).toISOString().slice(0, 10) >= today;
}

function safeExternalUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function StatCard({ icon: Icon, label, value, detail, tone = "violet", trend }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon size={18} strokeWidth={2} /></div>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <div className="stat-value-row">
          <strong>{value}</strong>
          {trend && <span className="stat-trend"><ArrowUpRight size={13} /> {trend}</span>}
        </div>
        <span className="stat-detail">{detail}</span>
      </div>
    </article>
  );
}

function ApplicationCard({ application, onEdit, onStatusChange, onDelete }) {
  const deadline = isUpcoming(application.deadline);
  const postingUrl = safeExternalUrl(application.url);
  return (
    <article className="application-card">
      <div className="company-mark" aria-hidden="true">{initials(application.company)}</div>
      <div className="application-content">
        <div className="company-line">
          <div className="company-name">{application.company}</div>
          <div className="card-tools">
            {postingUrl && (
              <a className="icon-button card-link" href={postingUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${application.company} job posting in a new tab`}>
                <ExternalLink size={14} />
              </a>
            )}
            <button className="icon-button card-menu" type="button" aria-label={`Edit ${application.company}`} onClick={() => onEdit(application)}>
              <MoreHorizontal size={19} />
            </button>
          </div>
        </div>
        <div className="role-name">{application.role}</div>
        <div className="application-meta">
          <span><BriefcaseBusiness size={13} /> {application.workType || "Hybrid"}</span>
          {application.location && <span>{application.location}</span>}
        </div>
        {application.notes && <p className="application-note">{application.notes}</p>}
        <div className="card-bottom">
          <div className={`deadline ${deadline ? "deadline-upcoming" : ""}`}>
            {application.deadline ? (
              <><CalendarDays size={13} /><span>{deadline ? "Due " : "Deadline "}{formatDate(application.deadline)}</span></>
            ) : (
              <><Clock3 size={13} /><span>{application.appliedAt ? `Applied ${formatDate(application.appliedAt)}` : "No date added"}</span></>
            )}
          </div>
          <StatusSelect value={application.status} onChange={(status) => onStatusChange(application, status)} />
        </div>
        <div className="card-actions">
          <button type="button" onClick={() => onEdit(application)}>Edit details</button>
          <button type="button" onClick={() => onDelete(application)}>Delete</button>
        </div>
      </div>
    </article>
  );
}

function StatusSelect({ value, onChange }) {
  return (
    <label className={`status-select status-${value.toLowerCase()}`}>
      <span className="status-dot" />
      <select aria-label="Application status" value={value} onChange={(event) => onChange(event.target.value)}>
        {STATUSES.slice(1).map((status) => <option key={status}>{status}</option>)}
      </select>
      <ChevronDown size={12} />
    </label>
  );
}

function ApplicationForm({ application, onClose, onSave, saving, error, fieldErrors }) {
  const [values, setValues] = useState(() => application
    ? {
        ...EMPTY_FORM,
        ...application,
        appliedAt: getDateValue(application.appliedAt),
        deadline: getDateValue(application.deadline),
      }
    : EMPTY_FORM);

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function submit(event) {
    event.preventDefault();
    onSave(values);
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="application-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header">
          <div>
            <span className="eyebrow">{application ? "KEEP IT CURRENT" : "A NEW OPPORTUNITY"}</span>
            <h2 id="modal-title">{application ? "Edit application" : "Add an application"}</h2>
            <p>Every next step starts with getting it down.</p>
          </div>
          <button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        </div>
        <form className="application-form" onSubmit={submit}>
          <div className="form-grid">
            <label className="field">
              <span>Company <b>*</b></span>
              <input autoFocus maxLength="100" value={values.company} onChange={(event) => update("company", event.target.value)} placeholder="e.g. Linear" required />
              {fieldErrors?.company && <small className="field-error">{fieldErrors.company[0]}</small>}
            </label>
            <label className="field">
              <span>Role title <b>*</b></span>
              <input maxLength="120" value={values.role} onChange={(event) => update("role", event.target.value)} placeholder="e.g. Product Engineer Intern" required />
              {fieldErrors?.role && <small className="field-error">{fieldErrors.role[0]}</small>}
            </label>
            <label className="field">
              <span>Work arrangement</span>
              <select value={values.workType} onChange={(event) => update("workType", event.target.value)}>
                {["Hybrid", "Remote", "On-site"].map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Location</span>
              <input maxLength="100" value={values.location} onChange={(event) => update("location", event.target.value)} placeholder="City or remote" />
            </label>
            <label className="field">
              <span>Current status</span>
              <select value={values.status} onChange={(event) => update("status", event.target.value)}>
                {STATUSES.slice(1).map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Application link</span>
              <input type="url" maxLength="500" value={values.url} onChange={(event) => update("url", event.target.value)} placeholder="https://" />
              {fieldErrors?.url && <small className="field-error">{fieldErrors.url[0]}</small>}
            </label>
            <label className="field">
              <span>Applied on</span>
              <input type="date" value={values.appliedAt} onChange={(event) => update("appliedAt", event.target.value)} />
            </label>
            <label className="field">
              <span>Deadline / follow-up</span>
              <input type="date" value={values.deadline} onChange={(event) => update("deadline", event.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Notes</span>
            <textarea maxLength="2000" rows="3" value={values.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Add a reminder, contact, or interview detail…" />
          </label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="form-footer">
            <span><b>*</b> Required fields</span>
            <div className="form-buttons">
              <button type="button" className="button button-quiet" onClick={onClose}>Cancel</button>
              <button type="submit" className="button button-primary" disabled={saving}>
                {saving ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}
                {application ? "Save changes" : "Add application"}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}

function EmptyState({ onAdd, searching }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><BriefcaseBusiness size={24} /></div>
      <h3>{searching ? "No matches this time" : "Your next opportunity starts here"}</h3>
      <p>{searching ? "Try another company or role name." : "Save the roles you’re excited about and keep every next step in one place."}</p>
      {!searching && <button className="button button-primary" type="button" onClick={onAdd}><Plus size={16} /> Add your first application</button>}
    </div>
  );
}

function Insights({ stats, applications, onAdd }) {
  const maxCount = Math.max(1, ...PIPELINE.map((status) => stats?.byStatus?.[status] || 0));
  const topCompany = useMemo(() => {
    const counts = applications.reduce((result, item) => {
      result[item.company] = (result[item.company] || 0) + 1;
      return result;
    }, {});
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  }, [applications]);

  return (
    <section className="insights-view">
      <div className="insights-intro">
        <div className="insights-icon"><Sparkles size={18} /></div>
        <div><h2>Your search, at a glance</h2><p>Small wins add up. Here’s the momentum you’re building.</p></div>
      </div>
      <div className="insights-grid">
        <div className="insight-card pipeline-insight">
          <span className="section-kicker">APPLICATION PIPELINE</span>
          <h3>Where things stand</h3>
          {PIPELINE.map((status) => {
            const count = stats?.byStatus?.[status] || 0;
            return <div className="pipeline-row" key={status}>
              <span>{status}</span><div className="pipeline-track"><span style={{ width: `${(count / maxCount) * 100}%` }} /></div><strong>{count}</strong>
            </div>;
          })}
        </div>
        <div className="insight-card response-insight">
          <span className="section-kicker">RESPONSE RATE</span>
          <div className="response-ring" style={{ "--progress": `${stats?.responseRate || 0}%` }}>
            <div><strong>{stats?.responseRate || 0}%</strong><span>positive replies</span></div>
          </div>
          <p>Interviews and offers as a share of your tracked applications.</p>
        </div>
        <div className="insight-card momentum-insight">
          <span className="section-kicker">YOUR MOMENTUM</span>
          <div className="momentum-number">{stats?.total || 0}<span> opportunities tracked</span></div>
          <div className="momentum-divider" />
          <p>{topCompany
            ? `You’re keeping ${topCompany[1] > 1 ? `${topCompany[1]} opportunities` : "an opportunity"} at ${topCompany[0]} on your radar.`
            : "Add an opportunity to start building your search insights."}</p>
          <button className="text-button" type="button" onClick={onAdd}>Add an opportunity <ArrowRight size={14} /></button>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("pipeline");
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState(null);
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [items, summary] = await Promise.all([
        api.list({ status: filter, search }),
        api.stats(),
      ]);
      setApplications(items);
      setStats(summary);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    const timeout = window.setTimeout(refresh, search ? 180 : 0);
    return () => window.clearTimeout(timeout);
  }, [refresh, search]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const upcoming = useMemo(
    () => applications.filter((item) => isUpcoming(item.deadline)).slice(0, 3),
    [applications],
  );
  const grouped = useMemo(() => Object.fromEntries(
    STATUSES.slice(1).map((status) => [status, applications.filter((item) => item.status === status)]),
  ), [applications]);

  function openForm(application = null) {
    setFieldErrors(null);
    setError("");
    setModal(application || "new");
  }

  async function saveApplication(values) {
    setSaving(true);
    setError("");
    setFieldErrors(null);
    try {
      const payload = { ...values };
      if (payload.status !== "Applied" && !payload.appliedAt) payload.appliedAt = "";
      if (modal !== "new" && modal?._id) {
        await api.update(modal._id, payload);
        setNotice("Application updated.");
      } else {
        await api.create(payload);
        setNotice("Application added to your pipeline.");
      }
      setModal(null);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.details || null);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(application, status) {
    try {
      await api.update(application._id, { status });
      setNotice(`${application.company} moved to ${status}.`);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteApplication(application) {
    if (!window.confirm(`Remove ${application.role} at ${application.company}?`)) return;
    try {
      await api.remove(application._id);
      setNotice("Application removed.");
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function exportApplications() {
    setExporting(true);
    try {
      const allApplications = await api.list();
      if (allApplications.length === 0) {
        setNotice("Add an application before exporting your pipeline.");
        return;
      }
      downloadApplicationsCsv(allApplications);
      setNotice(`Exported ${allApplications.length} application${allApplications.length === 1 ? "" : "s"}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setView("pipeline"); }}>
          <span className="brand-symbol"><span /><span /><span /></span>
          <span>pathway<span className="brand-dot">.</span></span>
        </a>
        <div className="workspace-switcher">
          <div className="workspace-avatar">Y</div>
          <div><strong>Your workspace</strong><span>Personal</span></div>
          <ChevronDown size={15} />
        </div>
        <span className="nav-label">WORKSPACE</span>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={view === "pipeline" ? "nav-item active" : "nav-item"} type="button" onClick={() => setView("pipeline")}>
            <LayoutDashboard size={17} /> Overview
          </button>
          <button className={view === "insights" ? "nav-item active" : "nav-item"} type="button" onClick={() => setView("insights")}>
            <TrendingUp size={17} /> Insights
            <span className="nav-new">NEW</span>
          </button>
        </nav>
        <div className="sidebar-note">
          <div className="note-art"><Sparkles size={17} /></div>
          <strong>Little by little.</strong>
          <p>You’re building something good. Keep showing up.</p>
          <div className="note-progress"><span style={{ width: `${Math.min(100, (stats?.total || 0) * 8)}%` }} /></div>
          <small>{stats?.total || 0} steps in motion</small>
        </div>
        <div className="sidebar-bottom">
          <button type="button" className="nav-item support-item" onClick={() => setNotice("Tip: add a follow-up date to keep a next step on your radar.")}><CircleHelp size={17} /> Help & support</button>
          <div className="profile-row"><div className="profile-avatar">JD</div><div><strong>Job seeker</strong><span>Finding your next thing</span></div><MoreHorizontal size={18} /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{view === "pipeline" ? "Overview" : "Insights"}</strong></div>
          <div className="topbar-actions">
            <span className="today-label"><span className="online-dot" /> All changes saved</span>
            <button type="button" className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice(upcoming.length ? `${upcoming.length} upcoming deadline${upcoming.length === 1 ? "" : "s"} to keep an eye on.` : "You’re all caught up — no upcoming deadlines.")}>
              <Bell size={17} />{upcoming.length > 0 && <span />}
            </button>
            <div className="top-avatar">JD</div>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <span className="eyebrow">YOUR NEXT CHAPTER, IN PROGRESS</span>
              <h1>{view === "pipeline" ? "Make your next move." : "Look how far you’ve come."}</h1>
              <p>{view === "pipeline" ? "A little clarity goes a long way. Here’s where you’re headed." : "A clearer view of your search, one thoughtful step at a time."}</p>
            </div>
            <button className="button button-primary add-button" type="button" onClick={() => openForm()}><Plus size={17} /> Add application</button>
          </section>

          <section className="stats-grid" aria-label="Application overview">
            <StatCard icon={Target} label="In your pipeline" value={stats?.total ?? "—"} detail="Every opportunity, in one place" tone="violet" trend={stats?.total ? "Looking good" : null} />
            <StatCard icon={ArrowUpRight} label="In progress" value={(stats?.byStatus?.Applied || 0) + (stats?.byStatus?.Interview || 0)} detail="Applications + interviews" tone="blue" />
            <StatCard icon={Sparkles} label="Interviews & offers" value={(stats?.byStatus?.Interview || 0) + (stats?.byStatus?.Offer || 0)} detail={stats?.responseRate ? `${stats.responseRate}% positive response rate` : "Your momentum is building"} tone="green" />
            <StatCard icon={CalendarDays} label="Coming up soon" value={stats?.upcomingDeadlines ?? "—"} detail="Deadlines in the next 7 days" tone="amber" />
          </section>

          {error && !modal && <div className="page-error" role="alert"><span>{error}</span><button type="button" onClick={refresh}>Try again</button></div>}

          {view === "insights" ? (
            <Insights stats={stats} applications={applications} onAdd={() => openForm()} />
          ) : (
            <>
              <section className="pipeline-section">
                <div className="section-heading">
                  <div><h2>Your pipeline</h2><p>The right next step, right when you need it.</p></div>
                  <div className="pipeline-tools">
                    <button className="button button-export" type="button" onClick={exportApplications} disabled={exporting || !stats?.total} title="Export all applications as CSV">
                      {exporting ? <LoaderCircle className="spin" size={14} /> : <Download size={14} />}
                      Export CSV
                    </button>
                    <label className="search-field">
                      <Search size={16} />
                      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search roles..." aria-label="Search roles" />
                      {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><X size={13} /></button>}
                    </label>
                    <label className="filter-field">
                      <Filter size={15} />
                      <select aria-label="Filter by status" value={filter} onChange={(event) => setFilter(event.target.value)}>
                        {STATUSES.map((status) => <option key={status} value={status}>{status === "All" ? "All status" : status}</option>)}
                      </select>
                      <ChevronDown size={13} />
                    </label>
                  </div>
                </div>
                <div className="status-tabs" role="tablist" aria-label="Filter applications by status">
                  {STATUSES.map((status) => (
                    <button className={filter === status ? "status-tab selected" : "status-tab"} key={status} type="button" role="tab" aria-selected={filter === status} onClick={() => setFilter(status)}>
                      {status}<span>{status === "All" ? stats?.total || 0 : stats?.byStatus?.[status] || 0}</span>
                    </button>
                  ))}
                </div>
                {loading ? (
                  <div className="loading-state"><LoaderCircle className="spin" size={24} /><span>Getting your opportunities…</span></div>
                ) : applications.length === 0 ? (
                  <EmptyState onAdd={() => openForm()} searching={Boolean(search || filter !== "All")} />
                ) : filter === "All" && !search ? (
                  <div className="pipeline-board">
                    {PIPELINE.map((status) => (
                      <section className="pipeline-column" key={status}>
                        <div className={`column-title column-${status.toLowerCase()}`}>
                          <span className="column-dot" />{status}<span className="column-count">{grouped[status].length}</span>
                          {status === "Saved" && <button type="button" aria-label="Add saved application" onClick={() => openForm()}><Plus size={15} /></button>}
                        </div>
                        <div className="column-cards">
                          {grouped[status].map((application) => (
                            <ApplicationCard key={application._id} application={application} onEdit={openForm} onStatusChange={changeStatus} onDelete={deleteApplication} />
                          ))}
                          {grouped[status].length === 0 && <div className="column-empty">No {status.toLowerCase()} roles yet</div>}
                        </div>
                      </section>
                    ))}
                    <section className="pipeline-column archived-column">
                      <div className="column-title column-rejected"><span className="column-dot" />Closed<span className="column-count">{grouped.Rejected?.length || 0}</span></div>
                      <div className="column-cards">
                        {grouped.Rejected?.map((application) => (
                          <ApplicationCard key={application._id} application={application} onEdit={openForm} onStatusChange={changeStatus} onDelete={deleteApplication} />
                        ))}
                        {(!grouped.Rejected || grouped.Rejected.length === 0) && <div className="column-empty">Your closed roles live here</div>}
                      </div>
                    </section>
                  </div>
                ) : (
                  <div className="application-list">
                    {applications.map((application) => (
                      <ApplicationCard key={application._id} application={application} onEdit={openForm} onStatusChange={changeStatus} onDelete={deleteApplication} />
                    ))}
                  </div>
                )}
              </section>

              <section className="bottom-grid">
                <div className="weekly-card">
                  <div className="weekly-copy">
                    <div className="weekly-icon"><Sparkles size={17} /></div>
                    <div><span className="section-kicker">A MOMENT TO PAUSE</span><h3>Progress isn’t always a straight line.</h3><p>Each application is a step closer to the right fit. Keep going at your own pace.</p></div>
                  </div>
                  <div className="weekly-art"><div className="art-sun" /><div className="art-hill art-hill-back" /><div className="art-hill art-hill-front" /><span>✦</span></div>
                </div>
                <div className="upcoming-card">
                  <div className="upcoming-heading"><div><span className="section-kicker">ON YOUR RADAR</span><h3>Coming up</h3></div><CalendarDays size={17} /></div>
                  {upcoming.length ? (
                    <div className="upcoming-list">
                      {upcoming.map((application) => (
                        <button className="upcoming-item" key={application._id} type="button" onClick={() => openForm(application)}>
                          <div className="upcoming-date"><strong>{new Date(application.deadline).getUTCDate()}</strong><span>{new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(application.deadline))}</span></div>
                          <div className="upcoming-details"><strong>{application.company}</strong><span>{application.role}</span></div><ArrowRight size={14} />
                        </button>
                      ))}
                    </div>
                  ) : <p className="no-deadlines">Add a deadline or follow-up date to see it here.</p>}
                  <button className="text-button upcoming-link" type="button" onClick={() => openForm()}>Add a reminder <ArrowRight size={14} /></button>
                </div>
              </section>
            </>
          )}
          <footer className="page-footer"><span>Made for the in-between moments.</span><span>Keep going <span className="footer-heart">♥</span></span></footer>
        </div>
      </main>

      {modal !== null && <ApplicationForm application={modal === "new" ? null : modal} onClose={() => setModal(null)} onSave={saveApplication} saving={saving} error={error} fieldErrors={fieldErrors} />}
      {notice && <div className="toast" role="status"><Check size={16} /><span>{notice}</span><button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={15} /></button></div>}
    </div>
  );
}

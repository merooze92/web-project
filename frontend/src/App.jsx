
import React from "react";
import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams
} from "react-router-dom";
import { api } from "./api.js";

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi"
  });
}

function toPakistanInput(value) {
  if (!value) return "";
  return new Date(value)
    .toLocaleString("sv-SE", { timeZone: "Asia/Karachi" })
    .replace(" ", "T")
    .slice(0, 16);
}

function formatFestivalDates(firstDate) {
  if (!firstDate) return "-";
  const firstDay = new Date(firstDate);
  const thirdDay = new Date(firstDay.getTime() + 2 * 24 * 60 * 60 * 1000);
  return `${toPakistanInput(firstDay).slice(0, 10)} to ${toPakistanInput(thirdDay).slice(0, 10)} (PKT)`;
}

function getSavedUser() {
  try {
    const value = localStorage.getItem("user");
    return value ? JSON.parse(value) : null;
  } catch {
    localStorage.removeItem("user");
    return null;
  }
}

function Alert({ error, success }) {
  if (!error && !success) return null;
  return (
    <div className={`alert ${error ? "alert-error" : "alert-success"}`} role="alert">
      {error || success}
    </div>
  );
}

function Loading() {
  return <div className="loading" role="status">Loading...</div>;
}

function FestivalClock() {
  const [clock, setClock] = useState(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    api("/api/home")
      .then((data) => active && setClock(data.festival.festivalClock))
      .catch(() => active && setUnavailable(true));

    return () => {
      active = false;
    };
  }, []);

  const clockText = clock
    ? `${new Intl.DateTimeFormat("sv-SE", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Asia/Karachi"
      }).format(new Date(clock))} PKT`
    : unavailable
      ? "Unavailable"
      : "Loading...";

  return <span className="festival-clock">Festival Clock · {clockText}</span>;
}

function EmptyState({ text }) {
  return <div className="empty-state">{text}</div>;
}

function Protected({ roles, user, children }) {
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const [user, setUser] = useState(getSavedUser);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    function expireSession() {
      setUser(null);
      navigate("/login");
    }

    window.addEventListener("auth:expired", expireSession);
    return () => window.removeEventListener("auth:expired", expireSession);
  }, [navigate]);

  function signOut() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setMenuOpen(false);
    navigate("/login");
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">◈</span>
          <span>UTF / P04</span>
        </Link>
        <button
          className="menu-button"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          Menu
        </button>
        <nav className={`nav-links ${menuOpen ? "nav-open" : ""}`}>
          <Link to="/" onClick={closeMenu}>Home</Link>
          <Link to="/events" onClick={closeMenu}>Events</Link>
          {!user && (
            <>
              <Link to="/register" onClick={closeMenu}>Register</Link>
              <Link className="nav-primary" to="/login" onClick={closeMenu}>Sign In</Link>
            </>
          )}
          {user?.role === "participant" && (
            <>
              <Link to="/participant/dashboard" onClick={closeMenu}>Participant Dashboard</Link>
              <Link to="/profile" onClick={closeMenu}>My Profile</Link>
              <Link to="/teams" onClick={closeMenu}>My Teams</Link>
              <Link to="/notifications" onClick={closeMenu}>Notifications</Link>
            </>
          )}
          {user?.role === "organizer" && (
            <>
              <Link to="/organizer/dashboard" onClick={closeMenu}>Organizer Dashboard</Link>
              <Link to="/organizer/events" onClick={closeMenu}>Manage Events</Link>
            </>
          )}
          {user?.role === "admin" && (
            <>
              <Link to="/admin/dashboard" onClick={closeMenu}>Admin Dashboard</Link>
              <Link to="/users" onClick={closeMenu}>Users</Link>
            </>
          )}
          {user?.role === "judge" && <span className="nav-identity">Judge: {user.name}</span>}
          {user && <button className="signout-button" type="button" onClick={signOut}>Sign Out</button>}
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<Home user={user} />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:code" element={<EventDetails user={user} />} />
          <Route path="/login" element={<SignIn setUser={setUser} />} />
          <Route path="/signin" element={<SignIn setUser={setUser} />} />
          <Route path="/register" element={<Register setUser={setUser} />} />
          <Route
            path="/participant/dashboard"
            element={<Protected roles={["participant"]} user={user}><ParticipantDashboard /></Protected>}
          />
          <Route
            path="/profile"
            element={<Protected roles={["participant"]} user={user}><MyProfile /></Protected>}
          />
          <Route
            path="/teams"
            element={<Protected roles={["participant"]} user={user}><Teams user={user} /></Protected>}
          />
          <Route
            path="/notifications"
            element={<Protected roles={["participant"]} user={user}><Notifications /></Protected>}
          />
          <Route
            path="/organizer/dashboard"
            element={<Protected roles={["organizer"]} user={user}><OrganizerDashboard /></Protected>}
          />
          <Route
            path="/organizer/events"
            element={<Protected roles={["organizer"]} user={user}><ManageEvents /></Protected>}
          />
          <Route
            path="/admin/dashboard"
            element={<Protected roles={["admin"]} user={user}><AdminDashboard /></Protected>}
          />
          <Route
            path="/users"
            element={<Protected roles={["admin"]} user={user}><Users /></Protected>}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Home({ user }) {
  const [data, setData] = useState(null);
  const [judge, setJudge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);

    api("/api/home")
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));

    if (user?.role === "judge") {
      api("/api/judge/identity")
        .then((result) => active && setJudge(result.judge))
        .catch((err) => active && setError(err.message));
    }

    return () => {
      active = false;
    };
  }, [user]);

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">University Technology Festival</span>
          <h1>Home</h1>
        </div>
      </div>
      <Alert error={error} />
      {loading ? <Loading /> : data ? (
        <>
          {judge && (
            <div className="identity-banner">
              <strong>Judge Account Identity</strong>
              <span>{judge.name}</span>
              <span>{judge.email}</span>
              {judge.university && <span>{judge.university}</span>}
              <span className="role-chip">{judge.role}</span>
            </div>
          )}
          <div className="hero-card">
            <div>
              <span className="eyebrow light">Festival</span>
              <h2>{data.festival.title}</h2>
              <p>Festival dates: <strong>{formatFestivalDates(data.festival.firstDate)}</strong></p>
              <p>Festival clock: <strong>{formatDate(data.festival.festivalClock)}</strong></p>
            </div>
            <div className="hero-stats">
              <div><span>Published Events</span><strong>{data.publishedEventCount}</strong></div>
              <div><span>Profile ID</span><strong>{user?.id || "Visitor"}</strong></div>
            </div>
          </div>
          <div className="section-heading">
            <div>
              <span className="eyebrow">Upcoming deadlines</span>
              <h2>Next Three Registration Deadlines</h2>
            </div>
            <Link className="button secondary-button" to="/events">Browse Events</Link>
          </div>
          {data.upcomingDeadlines.length === 0 ? (
            <EmptyState text="No upcoming registration deadlines." />
          ) : (
            <div className="card-grid">
              {data.upcomingDeadlines.map((event) => (
                <Link className="event-card" key={event._id} to={`/events/${event.eventCode}`}>
                  <div className="event-card-top">
                    <span className="event-code">{event.eventCode}</span>
                    <span className="format-chip">{event.format}</span>
                  </div>
                  <h3>{event.title}</h3>
                  <p><span>Closing</span><strong>{formatDate(event.closingTime)}</strong></p>
                </Link>
              ))}
            </div>
          )}
          {!user && (
            <div className="home-actions">
              <Link className="button" to="/register">Register</Link>
              <Link className="button secondary-button" to="/login">Sign In</Link>
            </div>
          )}
        </>
      ) : <EmptyState text="Festival information is not available." />}
    </section>
  );
}

function Events() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const search = params.get("search") || "";
  const format = params.get("format") || "";
  const state = params.get("state") || "";
  const sortBy = params.get("sortBy") || "";
  const order = params.get("order") || "asc";
  const page = params.get("page") || "1";

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const query = new URLSearchParams();
    if (search.trim()) query.set("search", search.trim());
    if (format) query.set("format", format);
    if (state) query.set("state", state);
    if (sortBy) query.set("sortBy", sortBy);
    if (sortBy) query.set("order", order);
    if (page) query.set("page", page);

    api(`/api/events?${query}`)
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [search, format, state, sortBy, order, page]);

  function updateFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    next.set("page", "1");
    setParams(next);
  }

  function clearFilters() {
    setParams({});
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Festival catalog</span>
          <h1>Events</h1>
        </div>
      </div>
      <Alert error={error} />
      <div className="filter-panel">
        <label>
          Search
          <input
            value={search}
            placeholder="Search by title"
            onChange={(event) => updateFilter("search", event.target.value)}
          />
        </label>
        <label>
          Format
          <select value={format} onChange={(event) => updateFilter("format", event.target.value)}>
            <option value="">All Formats</option>
            <option value="Workshop">Workshop</option>
            <option value="Competition">Competition</option>
          </select>
        </label>
        <label>
          State
          <select value={state} onChange={(event) => updateFilter("state", event.target.value)}>
            <option value="">All States</option>
            <option value="Open">Open</option>
            <option value="Closed">Closed</option>
            <option value="Upcoming">Upcoming</option>
          </select>
        </label>
        <label>
          Sort
          <select value={sortBy} onChange={(event) => updateFilter("sortBy", event.target.value)}>
            <option value="">Default State Order</option>
            <option value="fee">Fee</option>
            <option value="closingTime">Closing Time</option>
          </select>
        </label>
        <label>
          Direction
          <select value={order} onChange={(event) => updateFilter("order", event.target.value)}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>
        <button className="button secondary-button filter-clear" type="button" onClick={clearFilters}>
          Clear Filters
        </button>
      </div>

      {loading ? <Loading /> : (
        <>
          {data && (
            <div className="result-summary">
              <strong>{data.totalResults}</strong>
              <span>matching event{data.totalResults === 1 ? "" : "s"}</span>
            </div>
          )}
          {!data || data.events.length === 0 ? (
            <EmptyState text="No events match the selected search and filters." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Title</th>
                    <th>Format</th>
                    <th>Fee</th>
                    <th>Closing Time</th>
                    <th>Vacancies</th>
                    <th>Queue</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {data.events.map((event) => (
                    <tr key={event._id}>
                      <td><Link className="table-code" to={`/events/${event.eventCode}`}>{event.eventCode}</Link></td>
                      <td><strong>{event.title}</strong></td>
                      <td><span className="format-chip">{event.format}</span></td>
                      <td>PKR {event.fee}</td>
                      <td>{formatDate(event.closingTime)}</td>
                      <td>{Math.max(0, event.capacity - event.occupancy)}</td>
                      <td>{event.queueSize}</td>
                      <td><span className={`state-chip state-${event.state.toLowerCase()}`}>{event.state}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && data.totalPages > 1 && (
            <div className="pagination">
              <button
                className="button secondary-button"
                type="button"
                disabled={Number(page) <= 1}
                onClick={() => updateFilter("page", String(Number(page) - 1))}
              >
                Previous
              </button>
              <span>Page {data.currentPage} of {data.totalPages}</span>
              <button
                className="button"
                type="button"
                disabled={Number(page) >= data.totalPages}
                onClick={() => updateFilter("page", String(Number(page) + 1))}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function EventDetails({ user }) {
  const { code } = useParams();
  const [data, setData] = useState(null);
  const [registrationStatus, setRegistrationStatus] = useState(null);
  const [teams, setTeams] = useState([]);
  const [teamName, setTeamName] = useState("");
  const [teamId, setTeamId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api(`/api/events/code/${code}`)
      .then(async (result) => {
        if (!active) return;
        setData(result);
        if (user?.role === "participant") {
          const requests = [
            api(`/api/registrations/events/${result.event._id}/status`)
          ];
          if (result.event.format === "Competition") {
            requests.push(
              api(`/api/registrations/teams?eventId=${result.event._id}`)
            );
          }
          const [status, teamResult] = await Promise.all(requests);
          if (!active) return;
          setRegistrationStatus(status);
          setTeams(teamResult?.teams || []);
        }
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [code, user]);

  async function register() {
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api("/api/registrations", {
        method: "POST",
        body: JSON.stringify({
          eventId: data.event._id,
          ...(data.event.format === "Competition" ? { teamId } : {})
        })
      });
      setSuccess("Entry request submitted.");
      const [detail, status] = await Promise.all([
        api(`/api/events/code/${code}`),
        api(`/api/registrations/events/${data.event._id}/status`)
      ]);
      setData(detail);
      setRegistrationStatus(status);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function createTeamForEvent() {
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const result = await api("/api/registrations/teams", {
        method: "POST",
        body: JSON.stringify({
          eventId: data.event._id,
          name: teamName.trim()
        })
      });
      setTeams((current) => [result.team, ...current]);
      setTeamId(result.team._id);
      setTeamName("");
      setSuccess("Team created. Invite accepted participants from My Teams.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <section><h1>Event Details</h1><Loading /></section>;
  }

  if (!data) {
    return <section><h1>Event Details</h1><Alert error={error} /></section>;
  }

  const event = data.event;
  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Event Details</span>
          <h1>{event.eventCode}</h1>
        </div>
        <Link className="button secondary-button" to="/events">Back to Events</Link>
      </div>
      <Alert error={error} success={success} />
      <div className="detail-layout">
        <article className="detail-card">
          <div className="detail-card-header">
            <div>
              <span className="event-code">{event.eventCode}</span>
              <h2>{event.title}</h2>
            </div>
            <span className={`state-chip state-${data.state.toLowerCase()}`}>{data.state}</span>
          </div>
          <p className="detail-description">{event.description}</p>
          <dl className="detail-grid">
            <div><dt>Format</dt><dd>{event.format}</dd></div>
            <div><dt>Capacity</dt><dd>{event.capacity}</dd></div>
            <div><dt>Entry Fee</dt><dd>PKR {event.fee}</dd></div>
            <div><dt>Opening Time</dt><dd>{formatDate(event.openingTime)}</dd></div>
            <div><dt>Closing Time</dt><dd>{formatDate(event.closingTime)}</dd></div>
            <div><dt>Organizer</dt><dd>{event.organizer?.name || "-"}</dd></div>
            <div><dt>Registration State</dt><dd>{data.state}</dd></div>
            <div><dt>Occupancy</dt><dd>{data.occupancy} / {event.capacity}</dd></div>
            <div><dt>Vacancies</dt><dd>{data.vacancies}</dd></div>
            <div><dt>Waiting Queue</dt><dd>{data.queueSize}</dd></div>
            {registrationStatus?.registration && (
              <div><dt>Your Entry</dt><dd>{registrationStatus.registration.status}</dd></div>
            )}
          </dl>
        </article>
        {user?.role === "participant" && data.state === "Open" && (
          <aside className="registration-card">
            <span className="eyebrow">Registration</span>
            {event.format === "Competition" && (
              <>
                <h2>Choose or form a team</h2>
                <label>
                  Team
                  <select value={teamId} onChange={(event) => setTeamId(event.target.value)}>
                    <option value="">Select an eligible team</option>
                    {teams.filter((team) => team.members.length >= 3 && team.members.length <= 5 && !team.locked).map((team) => (
                      <option value={team._id} key={team._id}>{team.name} ({team.members.length}/5)</option>
                    ))}
                  </select>
                </label>
                <button className="button secondary-button" type="button" onClick={createTeamForEvent} disabled={submitting || !teamName.trim()}>
                  Create Team
                </button>
                <label>
                  New team name
                  <input value={teamName} onChange={(event) => setTeamName(event.target.value)} />
                </label>
                <p><Link to="/teams">Manage rosters and invitations</Link></p>
              </>
            )}
            {event.format === "Workshop" && <h2>Register individually</h2>}
            <button
              className="button"
              type="button"
              onClick={register}
              disabled={submitting || (event.format === "Competition" && !teamId)}
            >
              {submitting ? "Registering..." : "Register"}
            </button>
          </aside>
        )}
      </div>
    </section>
  );
}

function SignIn({ setUser }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password
        })
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      setUser(data.user);
      if (data.user.role === "participant") navigate("/participant/dashboard");
      else if (data.user.role === "organizer") navigate("/organizer/dashboard");
      else if (data.user.role === "admin") navigate("/admin/dashboard");
      else navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-page-heading">
        <h2>Sign In</h2>
        <FestivalClock />
      </div>
      <Link className="back-button" to="/">← Back</Link>
      <h1 className="auth-page-title">Sign In</h1>
      <div className="auth-card reference-auth-card">
        <Alert error={error} />
        <form onSubmit={submit}>
          <label>
            Email
            <input name="email" type="email" value={form.email} onChange={change} required autoComplete="email" />
          </label>
          <label>
            Password
            <input name="password" type="password" value={form.password} onChange={change} required autoComplete="current-password" />
          </label>
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? "Signing In..." : "Sign In"}
          </button>
        </form>
        <p className="auth-link">New participant? <Link to="/register">Register</Link></p>
      </div>
    </section>
  );
}

function Register({ setUser }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    university: "",
    academicDivision: "A"
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data = await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          email: form.email.trim(),
          university: form.university.trim()
        })
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      setUser(data.user);
      navigate("/participant/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-layout">
      <div className="auth-card wide-auth-card">
        <span className="eyebrow">Create participant account</span>
        <h1>Register</h1>
        <Alert error={error} />
        <form className="form-grid" onSubmit={submit}>
          <label>Name<input name="name" value={form.name} onChange={change} required /></label>
          <label>Email<input name="email" type="email" value={form.email} onChange={change} required /></label>
          <label>Password<input name="password" type="password" minLength="6" value={form.password} onChange={change} required /></label>
          <label>University<input name="university" value={form.university} onChange={change} required /></label>
          <label>
            Academic Division
            <select name="academicDivision" value={form.academicDivision} onChange={change}>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="C">C</option>
            </select>
          </label>
          <button className="button form-submit" type="submit" disabled={submitting}>
            {submitting ? "Registering..." : "Register"}
          </button>
        </form>
        <p className="auth-link">Already registered? <Link to="/login">Sign In</Link></p>
      </div>
    </section>
  );
}

function ParticipantDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [registrations, setRegistrations] = useState(null);
  const [withdrawalReasons, setWithdrawalReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [dashboardData, registrationData] = await Promise.all([
        api("/api/dashboard/participant"),
        api("/api/registrations/my-registrations")
      ]);
      setDashboard(dashboardData);
      setRegistrations(registrationData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function withdraw(entry) {
    const reason = withdrawalReasons[entry._id]?.trim();
    if (!reason) {
      setError("A withdrawal reason is required.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await api(`/api/registrations/${entry._id}/withdraw`, {
        method: "PUT",
        body: JSON.stringify({ reason })
      });
      setWithdrawalReasons({ ...withdrawalReasons, [entry._id]: "" });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const confirmedEntries =
    registrations?.registrations.filter((item) => item.status === "confirmed").length || 0;
  const remainingAllowance = Math.max(0, 4 - confirmedEntries);

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">Participant area</span><h1>Participant Dashboard</h1></div>
      </div>
      <Alert error={error} />
      {loading ? <Loading /> : dashboard ? (
        <>
          <div className="dashboard-summary">
            <div className="summary-card">
              <span>Current Festival Time</span>
              <strong>{formatDate(dashboard.festivalClock)}</strong>
            </div>
            <div className="summary-card">
              <span>Participant</span>
              <strong>{dashboard.participant?.name}</strong>
            </div>
            <div className="summary-card">
              <span>Email</span>
              <strong>{dashboard.participant?.email}</strong>
            </div>
            <div className="summary-card">
              <span>University / Division</span>
              <strong>{dashboard.participant?.university} / {dashboard.participant?.academicDivision}</strong>
            </div>
            <div className="summary-card">
              <span>Registrations</span>
              <strong>{registrations?.count || 0}</strong>
            </div>
            <div className="summary-card">
              <span>Remaining confirmed-entry allowance</span>
              <strong>{remainingAllowance} / 4</strong>
            </div>
          </div>
          <div className="section-heading"><h2>Open Events</h2></div>
          {dashboard.openEvents.length === 0 ? (
            <EmptyState text="There are no open events at the current festival clock." />
          ) : (
            <div className="card-grid">
              {dashboard.openEvents.map((event) => (
                <Link className="event-card" key={event._id} to={`/events/${event.eventCode}`}>
                  <div className="event-card-top">
                    <span className="event-code">{event.eventCode}</span>
                    <span className="format-chip">{event.format}</span>
                  </div>
                  <h3>{event.title}</h3>
                  <p><span>Closing</span><strong>{formatDate(event.closingTime)}</strong></p>
                </Link>
              ))}
            </div>
          )}
          <div className="section-heading"><h2>My Registrations</h2></div>
          {!registrations || registrations.registrations.length === 0 ? (
            <EmptyState text="No registrations yet." />
          ) : (
            <div className="card-grid">
              {registrations.registrations.map((item) => (
                <div className="event-card" key={item._id}>
                  <div className="event-card-top">
                    <span className="event-code">{item.event?.eventCode}</span>
                    <span className="format-chip">{item.registrationType}</span>
                  </div>
                  <h3>{item.event?.title}</h3>
                  {item.teamName && <p><span>Team</span><strong>{item.teamName}</strong></p>}
                  <p><span>Entry status</span><strong>{item.status || "confirmed"}</strong></p>
                  <p><span>Submitted</span><strong>{formatDate(item.submittedAt || item.createdAt)}</strong></p>
                  {item.confirmedAt && <p><span>Confirmed</span><strong>{formatDate(item.confirmedAt)}</strong></p>}
                  {["confirmed", "waiting"].includes(item.status) &&
                    new Date(dashboard.festivalClock) < new Date(item.event?.closingTime) &&
                    (item.registrationType === "Workshop" ||
                      String(item.captain?._id) === String(dashboard.participant?._id)) && (
                      <>
                      <label>
                        Withdrawal reason
                        <input
                          value={withdrawalReasons[item._id] || ""}
                          onChange={(event) => setWithdrawalReasons({ ...withdrawalReasons, [item._id]: event.target.value })}
                          placeholder="Required"
                        />
                      </label>
                      <button
                        className="button danger-button"
                        type="button"
                        disabled={submitting || !(withdrawalReasons[item._id] || "").trim()}
                        onClick={() => withdraw(item)}
                      >
                        Withdraw
                      </button>
                      </>
                    )}
                </div>
              ))}
            </div>
          )}
        </>
      ) : <EmptyState text="Participant dashboard is not available." />}
    </section>
  );
}

function MyProfile() {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [university, setUniversity] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    api("/api/users/profile")
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setName(data.name);
        setUniversity(data.university);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function save(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const data = await api("/api/users/profile", {
        method: "PUT",
        body: JSON.stringify({ name: name.trim(), university: university.trim() })
      });
      setProfile(data.user);
      setName(data.user.name);
      setUniversity(data.user.university);
      setSuccess("Save successful.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="narrow-page">
      <div className="page-heading"><div><span className="eyebrow">Participant account</span><h1>My Profile</h1></div></div>
      <Alert error={error} success={success} />
      {loading ? <Loading /> : profile ? (
        <form className="panel-form" onSubmit={save}>
          <div className="profile-facts">
            <div><span>Profile ID</span><strong>{profile._id}</strong></div>
            <div><span>Email</span><strong>{profile.email}</strong></div>
            <div><span>Academic Division</span><strong>{profile.academicDivision}</strong></div>
            <div><span>Account Role</span><strong>{profile.role}</strong></div>
          </div>
          <label>Name<input value={name} onChange={(event) => setName(event.target.value)} required /></label>
          <label>University<input value={university} onChange={(event) => setUniversity(event.target.value)} required /></label>
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Save"}
          </button>
        </form>
      ) : <EmptyState text="Profile is not available." />}
    </section>
  );
}

function Teams({ user }) {
  const [teams, setTeams] = useState([]);
  const [invitations, setInvitations] = useState({ received: [], sent: [] });
  const [inviteEmails, setInviteEmails] = useState({});
  const [transferTo, setTransferTo] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [teamData, invitationData] = await Promise.all([
        api("/api/registrations/teams"),
        api("/api/registrations/invitations")
      ]);
      setTeams(teamData.teams);
      setInvitations(invitationData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function runAction(action, successMessage) {
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await action();
      await load();
      setSuccess(successMessage);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">Participant area</span><h1>My Teams</h1></div>
      </div>
      <Alert error={error} success={success} />
      {loading ? <Loading /> : (
        <>
          <div className="section-heading"><h2>Competition Teams</h2></div>
          {teams.length === 0 ? <EmptyState text="You are not in any competition teams." /> : (
            <div className="card-grid">
              {teams.map((team) => {
                const isCaptain = String(team.captain?._id) === String(user.id);
                const otherMembers = team.members.filter(
                  (member) => String(member._id) !== String(team.captain?._id)
                );
                return (
                  <article className="event-card" key={team._id}>
                    <div className="event-card-top">
                      <span className="event-code">{team.event?.eventCode}</span>
                      <span className="format-chip">{team.registrationStatus || "Forming"}</span>
                    </div>
                    <h3>{team.name}</h3>
                    <p><span>Competition</span><Link to={`/events/${team.event?.eventCode}`}>{team.event?.title}</Link></p>
                    <p><span>Captain</span><strong>{team.captain?.name}</strong></p>
                    <p><span>Accepted roster</span><strong>{team.members.map((member) => `${member.name} (${member.academicDivision || "-"})`).join(", ")}</strong></p>
                    <p><span>Roster status</span><strong>{team.locked ? "Locked by active entry" : "Unlocked"}</strong></p>
                    {isCaptain && !team.locked && (
                      <>
                        <label>
                          Invite participant by email
                          <input
                            type="email"
                            value={inviteEmails[team._id] || ""}
                            onChange={(event) => setInviteEmails({ ...inviteEmails, [team._id]: event.target.value })}
                          />
                        </label>
                        <button
                          className="button"
                          type="button"
                          disabled={submitting || !(inviteEmails[team._id] || "").trim()}
                          onClick={() => runAction(async () => {
                            await api(`/api/registrations/teams/${team._id}/invitations`, {
                              method: "POST",
                              body: JSON.stringify({ email: inviteEmails[team._id].trim() })
                            });
                            setInviteEmails({ ...inviteEmails, [team._id]: "" });
                          }, "Invitation sent.")}
                        >
                          Invite Member
                        </button>
                        {otherMembers.length > 0 && (
                          <div className="form-actions">
                            <label>
                              Transfer captaincy to
                              <select value={transferTo[team._id] || ""} onChange={(event) => setTransferTo({ ...transferTo, [team._id]: event.target.value })}>
                                <option value="">Choose accepted member</option>
                                {otherMembers.map((member) => <option value={member._id} key={member._id}>{member.name}</option>)}
                              </select>
                            </label>
                            <button
                              className="button secondary-button"
                              type="button"
                              disabled={submitting || !transferTo[team._id]}
                              onClick={() => runAction(() => api(`/api/registrations/teams/${team._id}/transfer`, {
                                method: "PUT",
                                body: JSON.stringify({ memberId: transferTo[team._id] })
                              }), "Team captaincy transferred.")}
                            >
                              Transfer Leadership
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {!isCaptain && !team.locked && (
                      <button
                        className="button danger-button"
                        type="button"
                        disabled={submitting}
                        onClick={() => runAction(() => api(`/api/registrations/teams/${team._id}/leave`, { method: "PUT", body: "{}" }), "You left the team.")}
                      >
                        Leave Team
                      </button>
                    )}
                    {team.outstandingInvitations.length > 0 && (
                      <div>
                        <h4>Outstanding invitations</h4>
                        {team.outstandingInvitations.map((invitation) => (
                          <p key={invitation._id}>
                            {invitation.recipient?.email} — pending
                            {isCaptain && !team.locked && (
                              <button
                                className="button secondary-button"
                                type="button"
                                disabled={submitting}
                                onClick={() => runAction(() => api(`/api/registrations/invitations/${invitation._id}/revoke`, { method: "PUT", body: "{}" }), "Invitation revoked.")}
                              >
                                Revoke
                              </button>
                            )}
                          </p>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <div className="section-heading"><h2>Invitations Received</h2></div>
          {invitations.received.filter((invitation) => invitation.status === "pending").length === 0 ? (
            <EmptyState text="No outstanding invitations received." />
          ) : invitations.received.filter((invitation) => invitation.status === "pending").map((invitation) => (
            <div className="event-card" key={invitation._id}>
              <p>{invitation.event?.eventCode} — {invitation.team?.name} — from {invitation.sender?.name}</p>
              <div className="card-actions">
                <button className="button" type="button" disabled={submitting} onClick={() => runAction(() => api(`/api/registrations/invitations/${invitation._id}/accept`, { method: "PUT", body: "{}" }), "Invitation accepted.")}>Accept</button>
                <button className="button secondary-button" type="button" disabled={submitting} onClick={() => runAction(() => api(`/api/registrations/invitations/${invitation._id}/decline`, { method: "PUT", body: "{}" }), "Invitation declined.")}>Decline</button>
              </div>
            </div>
          ))}

          <div className="section-heading"><h2>Invitations Sent</h2></div>
          {invitations.sent.length === 0 ? <EmptyState text="No invitations sent." /> : (
            <div className="card-grid">
              {invitations.sent.map((invitation) => (
                <div className="event-card" key={invitation._id}>
                  <p>{invitation.event?.eventCode} — {invitation.team?.name}</p>
                  <p><span>Recipient</span><strong>{invitation.recipient?.email}</strong></p>
                  <p><span>Outcome</span><strong>{invitation.status}</strong></p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Notifications() {
  const [data, setData] = useState({ notifications: [], unreadCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await api("/api/registrations/notifications"));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(notificationId) {
    try {
      await api(`/api/registrations/notifications/${notificationId}/read`, {
        method: "PUT",
        body: "{}"
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function markAllRead() {
    try {
      await api("/api/registrations/notifications/read-all", {
        method: "PUT",
        body: "{}"
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">Participant area</span><h1>Notifications</h1></div>
        <button className="button secondary-button" type="button" onClick={markAllRead} disabled={loading || data.unreadCount === 0}>Mark All Read</button>
      </div>
      <Alert error={error} />
      {loading ? <Loading /> : (
        <>
          <p>Unread: <strong>{data.unreadCount}</strong></p>
          {data.notifications.length === 0 ? <EmptyState text="No notifications yet." /> : (
            <div className="card-grid">
              {data.notifications.map((notification) => (
                <article className="event-card" key={notification._id}>
                  <p>{notification.message}</p>
                  <p><span>Received</span><strong>{formatDate(notification.createdAt)}</strong></p>
                  {notification.event?.eventCode && <Link to={`/events/${notification.event.eventCode}`}>View event</Link>}
                  {!notification.readAt && (
                    <button className="button secondary-button" type="button" onClick={() => markRead(notification._id)}>Mark Read</button>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function OrganizerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api("/api/dashboard/organizer")
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">Organizer area</span><h1>Organizer Dashboard</h1></div>
      </div>
      <Alert error={error} />
      {loading ? <Loading /> : data ? (
        <>
          <div className="dashboard-summary">
            <div className="summary-card"><span>Current Festival Time</span><strong>{formatDate(data.festivalClock)}</strong></div>
            <div className="summary-card"><span>Organizer</span><strong>{data.organizer.name}</strong></div>
          </div>
          <div className="section-heading"><h2>Owned Event Counts</h2></div>
          <div className="count-grid">
            {Object.entries(data.counts).map(([key, value]) => (
              <div className="count-card" key={key}>
                <span>{key === "total" ? "Total" : key}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </>
      ) : <EmptyState text="Organizer dashboard is not available." />}
    </section>
  );
}

function ManageEvents() {
  const emptyForm = {
    eventCode: "",
    title: "",
    description: "",
    format: "Workshop",
    capacity: 1,
    fee: 0,
    openingTime: "",
    closingTime: ""
  };
  const [events, setEvents] = useState([]);
  const [festivalClock, setFestivalClock] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [claims, setClaims] = useState(null);
  const [withdrawalReasons, setWithdrawalReasons] = useState({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function load(query = "") {
    setLoading(true);
    setError("");
    try {
      const [eventData, dashboardData] = await Promise.all([
        api(`/api/events/my-events${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ""}`),
        api("/api/dashboard/organizer")
      ]);
      setEvents(eventData.events);
      setFestivalClock(dashboardData.festivalClock);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function createEvent(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api("/api/events", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          eventCode: form.eventCode.trim().toUpperCase(),
          title: form.title.trim(),
          description: form.description.trim(),
          capacity: Number(form.capacity),
          fee: Number(form.fee),
          openingTime: `${form.openingTime}:00+05:00`,
          closingTime: `${form.closingTime}:00+05:00`
        })
      });
      setForm(emptyForm);
      setSuccess("Event created successfully.");
      await load(search);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function beginEdit(event) {
    setEditing(event);
    setSuccess("");
    setError("");
    setForm({
      eventCode: event.eventCode,
      title: event.title,
      description: event.description,
      format: event.format,
      capacity: event.capacity,
      fee: event.fee,
      openingTime: toPakistanInput(event.openingTime),
      closingTime: toPakistanInput(event.closingTime)
    });
  }

  async function saveEvent(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const isOpenAfterOpening =
        editing.isPublished &&
        festivalClock &&
        new Date(festivalClock) >= new Date(editing.openingTime);

      const body = isOpenAfterOpening
        ? { title: form.title.trim(), description: form.description.trim() }
        : {
            title: form.title.trim(),
            description: form.description.trim(),
            format: form.format,
            capacity: Number(form.capacity),
            fee: Number(form.fee),
            openingTime: `${form.openingTime}:00+05:00`,
            closingTime: `${form.closingTime}:00+05:00`
          };

      await api(`/api/events/${editing._id}`, {
        method: "PUT",
        body: JSON.stringify(body)
      });
      setEditing(null);
      setForm(emptyForm);
      setSuccess("Save successful.");
      await load(search);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function publishEvent(event) {
    if (!window.confirm(`Publish ${event.eventCode}?`)) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api(`/api/events/${event._id}/publish`, {
        method: "PUT",
        body: "{}"
      });
      setSuccess("Publish successful.");
      await load(search);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function unpublishEvent(event) {
    if (!window.confirm(`Unpublish ${event.eventCode}?`)) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api(`/api/events/${event._id}/unpublish`, {
        method: "PUT",
        body: "{}"
      });
      setSuccess("Unpublish successful.");
      await load(search);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function inspectRegistrations(event) {
    setError("");
    setSuccess("");
    try {
      const result = await api(
        `/api/registrations/organizer/events/${event._id}/claims`
      );
      setClaims(result);
    } catch (err) {
      setError(err.message);
    }
  }

  async function withdrawOwnedEntry(entry) {
    const reason = withdrawalReasons[entry._id]?.trim();
    if (!reason) {
      setError("A withdrawal reason is required.");
      return;
    }
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api(`/api/registrations/${entry._id}/withdraw`, {
        method: "PUT",
        body: JSON.stringify({ reason })
      });
      const refreshed = await api(
        `/api/registrations/organizer/events/${claims.event._id}/claims`
      );
      setClaims(refreshed);
      setSuccess("Entry withdrawn.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const publishedAndOpened =
    editing &&
    editing.isPublished &&
    festivalClock &&
    new Date(festivalClock) >= new Date(editing.openingTime);

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">Organizer area</span><h1>Manage Events</h1></div>
      </div>
      <Alert error={error} success={success} />
      <div className="search-row">
        <label>
          Search owned events
          <input
            value={search}
            placeholder="Title or event code"
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && load(search)}
          />
        </label>
        <button className="button secondary-button" type="button" onClick={() => load(search)}>Search</button>
      </div>
      {loading ? <Loading /> : (
        <>
          {events.length === 0 ? (
            <EmptyState text="No owned events match this search." />
          ) : (
            <div className="card-grid">
              {events.map((event) => (
                <div className="event-card" key={event._id}>
                  <div className="event-card-top">
                    <span className="event-code">{event.eventCode}</span>
                    <span className={`state-chip state-${event.state.toLowerCase()}`}>{event.state}</span>
                  </div>
                  <h3>{event.title}</h3>
                  <p><span>Format</span><strong>{event.format}</strong></p>
                  <p><span>Closing</span><strong>{formatDate(event.closingTime)}</strong></p>
                  <div className="card-actions">
                    <button className="button secondary-button" type="button" onClick={() => beginEdit(event)}>Edit</button>
                    {event.isPublished ? (
                      <button className="button danger-button" type="button" disabled={submitting} onClick={() => unpublishEvent(event)}>Unpublish</button>
                    ) : (
                      <button className="button" type="button" disabled={submitting} onClick={() => publishEvent(event)}>Publish</button>
                    )}
                  </div>
                  <button className="button secondary-button" type="button" onClick={() => inspectRegistrations(event)}>
                    Inspect Registrations
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {editing ? (
        <div className="form-panel">
          <div className="section-heading">
            <h2>Edit {editing.eventCode}</h2>
            {publishedAndOpened && <span className="restriction-note">Only title and description can be changed after opening.</span>}
          </div>
          <form className="form-grid" onSubmit={saveEvent}>
            <label>Title<input name="title" value={form.title} onChange={change} required /></label>
            <label>Description<textarea name="description" value={form.description} onChange={change} required /></label>
            {!publishedAndOpened && (
              <>
                <label>Event Code<input value={form.eventCode} disabled /></label>
                <label>Format<select name="format" value={form.format} onChange={change}><option>Workshop</option><option>Competition</option></select></label>
                <label>Capacity<input name="capacity" type="number" min="1" max="22" value={form.capacity} onChange={change} required /></label>
                <label>Fee<input name="fee" type="number" min="0" max="5000" value={form.fee} onChange={change} required /></label>
                <label>Opening Time<input name="openingTime" type="datetime-local" value={form.openingTime} onChange={change} required /></label>
                <label>Closing Time<input name="closingTime" type="datetime-local" value={form.closingTime} onChange={change} required /></label>
              </>
            )}
            <div className="form-actions">
              <button className="button" type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save"}</button>
              <button className="button secondary-button" type="button" onClick={() => { setEditing(null); setForm(emptyForm); }}>Cancel</button>
            </div>
          </form>
        </div>
      ) : (
        <div className="form-panel">
          <div className="section-heading"><h2>Create Event</h2></div>
          <form className="form-grid" onSubmit={createEvent}>
            <label>Event Code<input name="eventCode" value={form.eventCode} onChange={change} pattern="[A-Za-z0-9]+" required /></label>
            <label>Title<input name="title" value={form.title} onChange={change} required /></label>
            <label>Description<textarea name="description" value={form.description} onChange={change} required /></label>
            <label>Format<select name="format" value={form.format} onChange={change}><option>Workshop</option><option>Competition</option></select></label>
            <label>Capacity<input name="capacity" type="number" min="1" max="22" value={form.capacity} onChange={change} required /></label>
            <label>Fee<input name="fee" type="number" min="0" max="5000" value={form.fee} onChange={change} required /></label>
            <label>Opening Time<input name="openingTime" type="datetime-local" value={form.openingTime} onChange={change} required /></label>
            <label>Closing Time<input name="closingTime" type="datetime-local" value={form.closingTime} onChange={change} required /></label>
            <button className="button form-submit" type="submit" disabled={submitting}>{submitting ? "Creating..." : "Create Event"}</button>
          </form>
        </div>
      )}
      {claims && (
        <div className="form-panel">
          <div className="section-heading">
            <h2>{claims.event.eventCode} — Registration Claims</h2>
            <button className="button secondary-button" type="button" onClick={() => setClaims(null)}>Close</button>
          </div>
          <div className="dashboard-summary">
            <div className="summary-card"><span>Capacity</span><strong>{claims.capacity}</strong></div>
            <div className="summary-card"><span>Occupancy</span><strong>{claims.occupancy}</strong></div>
            <div className="summary-card"><span>Vacancies</span><strong>{claims.vacancies}</strong></div>
            <div className="summary-card"><span>Queue Size</span><strong>{claims.queueSize}</strong></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Entry</th><th>Status</th><th>Priority Division</th><th>Captain / Entrant</th><th>Roster</th><th>Blocking Members</th><th>Owner actions</th></tr></thead>
              <tbody>
                {claims.entries.map((entry) => (
                  <tr key={entry._id}>
                    <td>{entry._id}</td>
                    <td>{entry.status}</td>
                    <td>{entry.divisionAtSubmission}</td>
                    <td>{entry.captain?.name || entry.members?.[0]?.user?.name || "-"}</td>
                    <td>{entry.members?.map((member) => member.user?.name).filter(Boolean).join(", ") || "-"}</td>
                    <td>{claims.claims.find((claim) => claim._id === entry._id)?.blockedMembers.map((member) => `${member.user.name} (${member.confirmedEntries}/4)`).join(", ") || "-"}</td>
                    <td>
                      {["confirmed", "waiting"].includes(entry.status) &&
                        claims.festivalClock &&
                        new Date(claims.festivalClock) < new Date(claims.event.closingTime) && (
                          <>
                            <input
                              aria-label={`Withdrawal reason for ${entry._id}`}
                              value={withdrawalReasons[entry._id] || ""}
                              onChange={(event) => setWithdrawalReasons({ ...withdrawalReasons, [entry._id]: event.target.value })}
                              placeholder="Reason"
                            />
                            <button
                              className="button danger-button"
                              type="button"
                              disabled={submitting || !(withdrawalReasons[entry._id] || "").trim()}
                              onClick={() => withdrawOwnedEntry(entry)}
                            >
                              Withdraw Entry
                            </button>
                          </>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function AdminDashboard() {
  const [data, setData] = useState(null);
  const [festival, setFestival] = useState({ title: "", firstDate: "", festivalClock: "" });
  const [clock, setClock] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await api("/api/dashboard/admin");
      setData(result);
      if (result.festival) {
        setFestival({
          title: result.festival.title || "",
          firstDate: toPakistanInput(result.festival.firstDate).slice(0, 10),
          festivalClock: toPakistanInput(result.festival.festivalClock)
        });
        setClock(toPakistanInput(result.festival.festivalClock));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function configure(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api("/api/festival/configure", {
        method: "POST",
        body: JSON.stringify({
          title: festival.title.trim(),
          firstDate: `${festival.firstDate}T00:00:00+05:00`,
          festivalClock: `${festival.festivalClock}:00+05:00`
        })
      });
      setSuccess("Festival configured successfully.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdvanceClock(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api("/api/festival/advance-clock", {
        method: "PUT",
        body: JSON.stringify({ newTime: `${clock}:00+05:00` })
      });
      setSuccess("Advance Clock successful.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">Administration</span><h1>Admin Dashboard</h1></div>
      </div>
      <Alert error={error} success={success} />
      {loading ? <Loading /> : data ? (
        <>
          {data.festival?.isConfigured && (
            <div className="dashboard-summary">
              <div className="summary-card"><span>Festival</span><strong>{data.festival.title}</strong></div>
              <div className="summary-card"><span>Festival Dates</span><strong>{formatFestivalDates(data.festival.firstDate)}</strong></div>
              <div className="summary-card"><span>Stored Festival Time</span><strong>{formatDate(data.festival.festivalClock)}</strong></div>
              <div className="summary-card"><span>Festival Dates Locked</span><strong>{data.festival.datesLocked ? "Yes" : "No"}</strong></div>
            </div>
          )}
          <div className="section-heading"><h2>Account Totals</h2></div>
          <div className="count-grid">
            {Object.entries(data.userCounts).map(([key, value]) => (
              <div className="count-card" key={key}><span>{key}</span><strong>{value}</strong></div>
            ))}
          </div>
          <div className="section-heading"><h2>Festival-wide Event Totals</h2></div>
          <div className="count-grid">
            {Object.entries(data.eventCounts).map(([key, value]) => (
              <div className="count-card" key={key}><span>{key}</span><strong>{value}</strong></div>
            ))}
          </div>
          <AdminEventManagement onUpdated={load} />
        </>
      ) : <EmptyState text="Admin dashboard is not available." />}
      <div className="admin-panels">
        <div className="form-panel">
          <div className="section-heading"><h2>Configure Festival</h2></div>
          <form onSubmit={configure}>
            <label>Title<input value={festival.title} onChange={(event) => setFestival({ ...festival, title: event.target.value })} required /></label>
            <label>First Date<input type="date" value={festival.firstDate} onChange={(event) => setFestival({ ...festival, firstDate: event.target.value })} required /></label>
            <label>Festival Clock<input type="datetime-local" value={festival.festivalClock} onChange={(event) => setFestival({ ...festival, festivalClock: event.target.value })} required /></label>
            <button className="button" type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save"}</button>
          </form>
        </div>
        <div className="form-panel">
          <div className="section-heading"><h2>Advance Clock</h2></div>
          <form onSubmit={handleAdvanceClock}>
            <label>New Festival Time<input type="datetime-local" value={clock} onChange={(event) => setClock(event.target.value)} required /></label>
            <button className="button" type="submit" disabled={submitting}>{submitting ? "Advancing..." : "Advance Clock"}</button>
          </form>
        </div>
      </div>
    </section>
  );
}

function AdminEventManagement({ onUpdated }) {
  const [events, setEvents] = useState([]);
  const [festivalClock, setFestivalClock] = useState(null);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [eventData, dashboardData] = await Promise.all([
        api("/api/events/admin/all"),
        api("/api/dashboard/admin")
      ]);
      setEvents(eventData.events);
      setFestivalClock(dashboardData.festival?.festivalClock || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function runAction(event, action) {
    if (!window.confirm(`${action} ${event.eventCode}?`)) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api(`/api/events/${event._id}/${action.toLowerCase()}`, {
        method: "PUT",
        body: "{}"
      });
      setSuccess(`${action} successful.`);
      await load();
      await onUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function beginEdit(event) {
    setEditing(event);
    setForm({
      title: event.title,
      description: event.description,
      format: event.format,
      capacity: event.capacity,
      fee: event.fee,
      openingTime: toPakistanInput(event.openingTime),
      closingTime: toPakistanInput(event.closingTime)
    });
    setError("");
    setSuccess("");
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const opened =
        editing.isPublished &&
        festivalClock &&
        new Date(festivalClock) >= new Date(editing.openingTime);
      const body = opened
        ? { title: form.title.trim(), description: form.description.trim() }
        : {
            title: form.title.trim(),
            description: form.description.trim(),
            format: form.format,
            capacity: Number(form.capacity),
            fee: Number(form.fee),
            openingTime: `${form.openingTime}:00+05:00`,
            closingTime: `${form.closingTime}:00+05:00`
          };

      await api(`/api/events/${editing._id}`, {
        method: "PUT",
        body: JSON.stringify(body)
      });
      setEditing(null);
      setForm(null);
      setSuccess("Save successful.");
      await load();
      await onUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const visibleEvents = events.filter((event) => {
    const query = search.trim().toLowerCase();
    return !query ||
      event.title.toLowerCase().includes(query) ||
      event.eventCode.toLowerCase().includes(query);
  });

  return (
    <div className="admin-events-panel">
      <div className="section-heading"><h2>Manage All Events</h2></div>
      <Alert error={error} success={success} />
      <div className="search-row">
        <label>Search all events<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title or event code" /></label>
      </div>
      {loading ? <Loading /> : visibleEvents.length === 0 ? <EmptyState text="No events match this search." /> : (
        <div className="card-grid">
          {visibleEvents.map((event) => (
            <div className="event-card" key={event._id}>
              <div className="event-card-top">
                <span className="event-code">{event.eventCode}</span>
                <span className={`state-chip state-${event.state.toLowerCase()}`}>{event.state}</span>
              </div>
              <h3>{event.title}</h3>
              <p><span>Organizer</span><strong>{event.organizer?.name || "Unknown"}</strong></p>
              <p><span>Format</span><strong>{event.format}</strong></p>
              <p><span>Closing</span><strong>{formatDate(event.closingTime)}</strong></p>
              <div className="card-actions">
                <button className="button secondary-button" type="button" onClick={() => beginEdit(event)}>Edit</button>
                {event.isPublished ? (
                  <button className="button danger-button" type="button" disabled={submitting} onClick={() => runAction(event, "Unpublish")}>Unpublish</button>
                ) : (
                  <button className="button" type="button" disabled={submitting} onClick={() => runAction(event, "Publish")}>Publish</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && form && (
        <div className="form-panel">
          <div className="section-heading"><h3>Edit {editing.eventCode}</h3></div>
          <form className="form-grid" onSubmit={save}>
            <label>Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></label>
            <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></label>
            {!(editing.isPublished && festivalClock && new Date(festivalClock) >= new Date(editing.openingTime)) && (
              <>
                <label>Format<select value={form.format} onChange={(event) => setForm({ ...form, format: event.target.value })}><option>Workshop</option><option>Competition</option></select></label>
                <label>Capacity<input type="number" min="1" max="22" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} required /></label>
                <label>Fee<input type="number" min="0" max="5000" value={form.fee} onChange={(event) => setForm({ ...form, fee: event.target.value })} required /></label>
                <label>Opening Time<input type="datetime-local" value={form.openingTime} onChange={(event) => setForm({ ...form, openingTime: event.target.value })} required /></label>
                <label>Closing Time<input type="datetime-local" value={form.closingTime} onChange={(event) => setForm({ ...form, closingTime: event.target.value })} required /></label>
              </>
            )}
            <div className="form-actions">
              <button className="button" type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save"}</button>
              <button className="button secondary-button" type="button" onClick={() => { setEditing(null); setForm(null); }}>Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Users() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "organizer" });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function load(query = search, selectedRole = role) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("search", query.trim());
      if (selectedRole) params.set("role", selectedRole);
      const data = await api(`/api/users${params.toString() ? `?${params}` : ""}`);
      setUsers(data.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load("", "");
  }, []);

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function createUser(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await api("/api/users/create", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role
        })
      });
      setForm({ name: "", email: "", password: "", role: "organizer" });
      setSuccess("Create User successful.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <div className="page-heading"><div><span className="eyebrow">Administration</span><h1>Users</h1></div></div>
      <Alert error={error} success={success} />
      <div className="filter-panel user-filter-panel">
        <label>Name or Email<input value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label>
          Role
          <select value={role} onChange={(event) => { setRole(event.target.value); load(search, event.target.value); }}>
            <option value="">All Roles</option>
            <option value="participant">Participant</option>
            <option value="organizer">Organizer</option>
            <option value="judge">Judge</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <button className="button secondary-button filter-clear" type="button" onClick={() => load(search, role)}>Search</button>
      </div>
      {loading ? <Loading /> : users.length === 0 ? <EmptyState text="No users match the selected filters." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
            <tbody>{users.map((item) => (
              <tr key={item._id}><td><strong>{item.name}</strong></td><td>{item.email}</td><td><span className="role-chip">{item.role}</span></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <div className="form-panel">
        <div className="section-heading"><h2>Create User</h2></div>
        <form className="form-grid" onSubmit={createUser}>
          <label>Name<input name="name" value={form.name} onChange={change} required /></label>
          <label>Email<input name="email" type="email" value={form.email} onChange={change} required /></label>
          <label>Password<input name="password" type="password" minLength="6" value={form.password} onChange={change} required /></label>
          <label>Role<select name="role" value={form.role} onChange={change}><option value="organizer">Organizer</option><option value="judge">Judge</option></select></label>
          <button className="button form-submit" type="submit" disabled={submitting}>{submitting ? "Creating..." : "Create User"}</button>
        </form>
      </div>
    </section>
  );
}

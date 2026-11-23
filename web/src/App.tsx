import React, { useState, useContext } from "react";
import { Routes, Route, Navigate, Outlet, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { RequireRole } from "./auth/RequireRole";
import { SimulatedContext, DataBadge } from "./components/DataBadge";
import { ZoneMap } from "./components/ZoneMap";
import { USE_MOCK, describeApiError } from "./api/client";
import { MOCK_ZONES, MOCK_LIVE } from "./api/mock";
import type { Role, RegisterBody } from "./api/types";

// --- Layout with Role-based Navigation & Simulated Data Banner ---
function Layout(): JSX.Element {
  const { user, roles, logout } = useAuth();
  const { simulatedCount } = useContext(SimulatedContext);

  const isMunicipal = roles.has("municipal_admin") || roles.has("system_admin");
  const isField = roles.has("field_operator") || roles.has("system_admin");
  const isBusiness = roles.has("business_operator");

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Persistent Simulated Data Banner */}
      {simulatedCount > 0 && (
        <div
          role="status"
          style={{
            backgroundColor: "#7c3aed",
            color: "#ffffff",
            padding: "8px 16px",
            textAlign: "center",
            fontWeight: 700,
            letterSpacing: "0.05em",
            fontSize: "0.85rem",
          }}
        >
          SIMULATED DATA — Active elements are displaying simulated demo telemetry
        </div>
      )}

      {/* Top Header */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0.75rem 1.5rem",
          backgroundColor: "#1e293b",
          color: "#ffffff",
          borderBottom: "1px solid #334155",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
          <span style={{ fontSize: "1.25rem", fontWeight: 800, letterSpacing: "-0.025em" }}>ParkSMART</span>
          <span style={{ fontSize: "0.85rem", color: "#94a3b8" }}>Web Dashboard</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <span style={{ fontSize: "0.85rem", color: "#cbd5e1" }}>
            {user?.full_name} ({user?.roles.join(", ")})
          </span>
          <button
            type="button"
            onClick={() => logout()}
            style={{
              padding: "0.35rem 0.75rem",
              borderRadius: "4px",
              backgroundColor: "#ef4444",
              color: "#ffffff",
              border: "none",
              fontSize: "0.8rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Logout
          </button>
        </div>
      </header>

      {/* Body with Sidebar and Main Content */}
      <div style={{ display: "flex", flex: 1 }}>
        <aside
          style={{
            width: "240px",
            backgroundColor: "#f8fafc",
            borderRight: "1px solid #e2e8f0",
            padding: "1rem 0.5rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.25rem",
          }}
        >
          {isMunicipal && (
            <>
              <div style={{ padding: "0.5rem 0.75rem", fontSize: "0.75rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                Municipal Portal
              </div>
              <NavLink to="/municipal/overview" style={({ isActive }) => navStyle(isActive)}>Overview</NavLink>
              <NavLink to="/municipal/live" style={({ isActive }) => navStyle(isActive)}>Live Zones</NavLink>
              <NavLink to="/municipal/crowd" style={({ isActive }) => navStyle(isActive)}>Crowd Analytics</NavLink>
              <NavLink to="/municipal/predictive" style={({ isActive }) => navStyle(isActive)}>Predictive</NavLink>
              <NavLink to="/municipal/operations" style={({ isActive }) => navStyle(isActive)}>Operations</NavLink>
              <NavLink to="/municipal/reports" style={({ isActive }) => navStyle(isActive)}>Reports</NavLink>
              <NavLink to="/municipal/zones" style={({ isActive }) => navStyle(isActive)}>Zone Admin</NavLink>
            </>
          )}

          {isField && (
            <>
              <div style={{ padding: "0.5rem 0.75rem", fontSize: "0.75rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginTop: "0.5rem" }}>
                Field Operations
              </div>
              <NavLink to="/field/devices" style={({ isActive }) => navStyle(isActive)}>Devices</NavLink>
              <NavLink to="/field/maintenance" style={({ isActive }) => navStyle(isActive)}>Maintenance</NavLink>
            </>
          )}

          {isBusiness && (
            <>
              <div style={{ padding: "0.5rem 0.75rem", fontSize: "0.75rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginTop: "0.5rem" }}>
                Business Portal
              </div>
              <NavLink to="/business/bookings" style={({ isActive }) => navStyle(isActive)}>Bookings</NavLink>
              <NavLink to="/business/loading-zones" style={({ isActive }) => navStyle(isActive)}>Loading Zones</NavLink>
            </>
          )}
        </aside>

        <main style={{ flex: 1, padding: "1.5rem", backgroundColor: "#ffffff", overflowY: "auto" }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function navStyle(isActive: boolean): React.CSSProperties {
  return {
    display: "block",
    padding: "0.5rem 0.75rem",
    borderRadius: "6px",
    textDecoration: "none",
    fontSize: "0.9rem",
    fontWeight: isActive ? 700 : 500,
    backgroundColor: isActive ? "#e2e8f0" : "transparent",
    color: isActive ? "#0f172a" : "#475569",
  };
}

// --- Home Redirect ---
function HomeRedirect(): JSX.Element {
  const { status, roles } = useAuth();

  if (status === "loading") {
    return <div style={{ padding: "2rem", textAlign: "center" }}>Checking authentication...</div>;
  }

  if (status === "anonymous") {
    return <Navigate to="/login" replace />;
  }

  if (roles.has("municipal_admin") || roles.has("system_admin")) {
    return <Navigate to="/municipal/overview" replace />;
  }

  if (roles.has("field_operator")) {
    return <Navigate to="/field/devices" replace />;
  }

  if (roles.has("business_operator")) {
    return <Navigate to="/business/bookings" replace />;
  }

  if (roles.has("driver")) {
    return (
      <div style={{ padding: "3rem", textAlign: "center" }}>
        <h2>Driver Account</h2>
        <p>This web dashboard is for municipal, operational, and commercial staff. Drivers should use the ParkSMART mobile app.</p>
      </div>
    );
  }

  return <Navigate to="/login" replace />;
}

// --- Login Page ---
function LoginPage(): JSX.Element {
  const { login, status } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const demoPassword = typeof import.meta.env !== "undefined" ? import.meta.env.VITE_DEMO_PASSWORD : "";
  const canShowDemo = (import.meta.env.DEV || USE_MOCK) && Boolean(demoPassword);

  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setErrorMessage(null);
    try {
      await login(email, password);
    } catch (err) {
      setErrorMessage(describeApiError(err));
    } finally {
      setPending(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string) => {
    if (!demoPassword) return;
    setPending(true);
    setErrorMessage(null);
    try {
      await login(demoEmail, demoPassword);
    } catch (err) {
      setErrorMessage(describeApiError(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", backgroundColor: "#f1f5f9" }}>
      <div style={{ width: "100%", maxWidth: "420px", padding: "2rem", backgroundColor: "#ffffff", borderRadius: "8px", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)" }}>
        <h2 style={{ marginTop: 0, marginBottom: "0.5rem", color: "#0f172a" }}>Sign In to ParkSMART</h2>
        <p style={{ color: "#64748b", fontSize: "0.875rem", marginBottom: "1.5rem" }}>
          Municipal, Operator & Business Portal
        </p>

        {errorMessage && (
          <div style={{ backgroundColor: "#fef2f2", color: "#991b1b", padding: "0.75rem", borderRadius: "6px", marginBottom: "1rem", fontSize: "0.875rem" }}>
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#334155", marginBottom: "0.25rem" }}>
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={pending}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "0.9rem", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#334155", marginBottom: "0.25rem" }}>
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={pending}
              style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "0.9rem", boxSizing: "border-box" }}
            />
          </div>

          <button
            type="submit"
            disabled={pending}
            style={{
              padding: "0.6rem 1rem",
              borderRadius: "4px",
              backgroundColor: "#2563eb",
              color: "#ffffff",
              border: "none",
              fontWeight: 600,
              cursor: pending ? "not-allowed" : "pointer",
            }}
          >
            {pending ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {canShowDemo && (
          <div style={{ marginTop: "1.5rem", paddingTop: "1.5rem", borderTop: "1px solid #e2e8f0" }}>
            <p style={{ margin: "0 0 0.5rem 0", fontSize: "0.8rem", color: "#64748b", fontWeight: 600 }}>
              One-Click Demo Login (Dev/Mock Mode):
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <button
                type="button"
                disabled={pending}
                onClick={() => handleDemoLogin("municipal@parksmart.local")}
                style={{ padding: "0.4rem 0.8rem", borderRadius: "4px", backgroundColor: "#f8fafc", border: "1px solid #cbd5e1", fontSize: "0.8rem", cursor: "pointer", textAlign: "left" }}
              >
                👤 Municipal Admin
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => handleDemoLogin("field@parksmart.local")}
                style={{ padding: "0.4rem 0.8rem", borderRadius: "4px", backgroundColor: "#f8fafc", border: "1px solid #cbd5e1", fontSize: "0.8rem", cursor: "pointer", textAlign: "left" }}
              >
                🔧 Field Operator
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => handleDemoLogin("business@parksmart.local")}
                style={{ padding: "0.4rem 0.8rem", borderRadius: "4px", backgroundColor: "#f8fafc", border: "1px solid #cbd5e1", fontSize: "0.8rem", cursor: "pointer", textAlign: "left" }}
              >
                🏢 Business Operator
              </button>
            </div>
          </div>
        )}

        <div style={{ marginTop: "1.25rem", textAlign: "center", fontSize: "0.85rem", color: "#64748b" }}>
          Don't have an account? <NavLink to="/register" style={{ color: "#2563eb" }}>Register</NavLink>
        </div>
      </div>
    </div>
  );
}

// --- Register Page ---
function RegisterPage(): JSX.Element {
  const { register } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Role>("driver");
  const [businessName, setBusinessName] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10 || password.length > 128) {
      setErrorMsg("Password must be between 10 and 128 characters");
      return;
    }
    if (role === "business_operator" && !businessName.trim()) {
      setErrorMsg("Business name is required for Business Operators");
      return;
    }

    setPending(true);
    setErrorMsg(null);
    try {
      const payload: RegisterBody = {
        email: email.trim().toLowerCase(),
        password,
        full_name: fullName.trim(),
        role,
        business_name: role === "business_operator" ? businessName.trim() : null,
      };
      const user = await register(payload);
      if (user.status === "pending" || role === "business_operator") {
        setNotice("Registration submitted! Your account is awaiting administrator approval before you can sign in.");
      } else {
        setNotice("Account created successfully. You can now sign in.");
      }
    } catch (err) {
      setErrorMsg(describeApiError(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", backgroundColor: "#f1f5f9" }}>
      <div style={{ width: "100%", maxWidth: "440px", padding: "2rem", backgroundColor: "#ffffff", borderRadius: "8px", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)" }}>
        <h2 style={{ marginTop: 0, marginBottom: "0.5rem", color: "#0f172a" }}>Register for ParkSMART</h2>

        {notice && (
          <div style={{ backgroundColor: "#f0fdf4", color: "#166534", padding: "0.75rem", borderRadius: "6px", marginBottom: "1rem", fontSize: "0.875rem" }}>
            {notice}
            <div style={{ marginTop: "0.5rem" }}>
              <NavLink to="/login" style={{ fontWeight: 600, color: "#166534" }}>Proceed to Login →</NavLink>
            </div>
          </div>
        )}

        {errorMsg && (
          <div style={{ backgroundColor: "#fef2f2", color: "#991b1b", padding: "0.75rem", borderRadius: "6px", marginBottom: "1rem", fontSize: "0.875rem" }}>
            {errorMsg}
          </div>
        )}

        {!notice && (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#334155", marginBottom: "0.25rem" }}>Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={pending}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "0.9rem", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#334155", marginBottom: "0.25rem" }}>Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={pending}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "0.9rem", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#334155", marginBottom: "0.25rem" }}>Password (10-128 chars)</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={pending}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "0.9rem", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#334155", marginBottom: "0.25rem" }}>Account Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                disabled={pending}
                style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "0.9rem", boxSizing: "border-box" }}
              >
                <option value="driver">Driver (Self-service parking)</option>
                <option value="business_operator">Business Operator (Loading & commercial)</option>
              </select>
            </div>

            {role === "business_operator" && (
              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "#334155", marginBottom: "0.25rem" }}>Business Name</label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  disabled={pending}
                  placeholder="e.g. Acme Logistics"
                  style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "0.9rem", boxSizing: "border-box" }}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "4px",
                backgroundColor: "#2563eb",
                color: "#ffffff",
                border: "none",
                fontWeight: 600,
                cursor: pending ? "not-allowed" : "pointer",
              }}
            >
              {pending ? "Registering..." : "Register"}
            </button>
          </form>
        )}

        <div style={{ marginTop: "1.25rem", textAlign: "center", fontSize: "0.85rem", color: "#64748b" }}>
          Already have an account? <NavLink to="/login" style={{ color: "#2563eb" }}>Sign In</NavLink>
        </div>
      </div>
    </div>
  );
}

// --- Placeholder & View Pages for Day 1 Testing ---
function MunicipalOverviewPlaceholder(): JSX.Element {
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <div>
          <h1 style={{ margin: "0 0 0.25rem 0", fontSize: "1.5rem", color: "#0f172a" }}>Municipal Overview</h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.875rem" }}>City-wide smart parking & traffic status (Bhubaneswar)</p>
        </div>
        <DataBadge dataState="live" provenance="simulated" observedAt={new Date().toISOString()} />
      </div>

      <div style={{ marginBottom: "1.5rem" }}>
        <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>Active Parking Zones (OSM Map)</h3>
        <ZoneMap
          zones={MOCK_ZONES}
          live={MOCK_LIVE}
          selectedId={selectedZoneId}
          onSelect={(id) => setSelectedZoneId(id)}
          height="400px"
        />
      </div>

      <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "1rem", backgroundColor: "#f8fafc" }}>
        <h4 style={{ margin: "0 0 0.5rem 0" }}>Zone Telemetry Summary</h4>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>
          {MOCK_ZONES.map((zone) => {
            const live = MOCK_LIVE[zone.id];
            return (
              <div
                key={zone.id}
                onClick={() => setSelectedZoneId(zone.id)}
                style={{
                  padding: "0.75rem",
                  backgroundColor: "#ffffff",
                  borderRadius: "6px",
                  border: selectedZoneId === zone.id ? "2px solid #2563eb" : "1px solid #cbd5e1",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{zone.name}</div>
                <div style={{ fontSize: "0.8rem", color: "#64748b", margin: "0.25rem 0" }}>Kind: {zone.kind} | Capacity: {zone.capacity}</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                  <span style={{ fontSize: "0.85rem" }}>
                    Available: {live?.available_bays !== null && live?.available_bays !== undefined ? live.available_bays : "—"}
                  </span>
                  <DataBadge dataState={live?.data_state} provenance={live?.provenance} compact />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PagePlaceholder({ title, note }: { title: string; note: string }): JSX.Element {
  return (
    <div>
      <h1 style={{ fontSize: "1.5rem", color: "#0f172a", marginBottom: "0.5rem" }}>{title}</h1>
      <p style={{ color: "#64748b" }}>{note}</p>
      <div style={{ marginTop: "1rem" }}>
        <DataBadge dataState="live" provenance="simulated" />
      </div>
    </div>
  );
}

function ForbiddenPage(): JSX.Element {
  return (
    <div style={{ padding: "3rem", textAlign: "center" }}>
      <h2>403 - Forbidden</h2>
      <p>You do not have access to this page.</p>
    </div>
  );
}

function NotFoundPage(): JSX.Element {
  return (
    <div style={{ padding: "3rem", textAlign: "center" }}>
      <h2>404 - Page Not Found</h2>
      <p>The page you requested does not exist.</p>
      <NavLink to="/">Return Home</NavLink>
    </div>
  );
}

// --- Main App Route Table ---
export default function App(): JSX.Element {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Role-Protected Layout */}
      <Route element={<Layout />}>
        {/* Municipal Routes */}
        <Route
          path="/municipal/overview"
          element={
            <RequireRole roles={["municipal_admin", "system_admin"]}>
              <MunicipalOverviewPlaceholder />
            </RequireRole>
          }
        />
        <Route
          path="/municipal/live"
          element={
            <RequireRole roles={["municipal_admin", "system_admin"]}>
              <PagePlaceholder title="Live Zones" note="Municipal Live Zones Bay Inspector (Day 2)" />
            </RequireRole>
          }
        />
        <Route
          path="/municipal/crowd"
          element={
            <RequireRole roles={["municipal_admin", "system_admin"]}>
              <PagePlaceholder title="Crowd Analytics" note="Crowd & Traffic Analytics (Day 3)" />
            </RequireRole>
          }
        />
        <Route
          path="/municipal/predictive"
          element={
            <RequireRole roles={["municipal_admin", "system_admin"]}>
              <PagePlaceholder title="Predictive Analytics" note="Demand Forecasts & Model Registry (Day 3)" />
            </RequireRole>
          }
        />
        <Route
          path="/municipal/operations"
          element={
            <RequireRole roles={["municipal_admin", "system_admin"]}>
              <PagePlaceholder title="Operations" note="Camera Health & Manual Bay Overrides (Day 3)" />
            </RequireRole>
          }
        />
        <Route
          path="/municipal/reports"
          element={
            <RequireRole roles={["municipal_admin", "system_admin"]}>
              <PagePlaceholder title="Reports" note="Operational CSV/JSON Reports (Day 4)" />
            </RequireRole>
          }
        />
        <Route
          path="/municipal/zones"
          element={
            <RequireRole roles={["municipal_admin", "system_admin"]}>
              <PagePlaceholder title="Zone Admin" note="Zone & Facility Administration (Day 4)" />
            </RequireRole>
          }
        />

        {/* Field Operator Routes */}
        <Route
          path="/field/devices"
          element={
            <RequireRole roles={["field_operator", "system_admin"]}>
              <PagePlaceholder title="Field Devices" note="Camera Registration & ROI Mapping (Day 4)" />
            </RequireRole>
          }
        />
        <Route
          path="/field/maintenance"
          element={
            <RequireRole roles={["field_operator", "system_admin"]}>
              <PagePlaceholder title="Maintenance" note="Maintenance Events & Troubleshooting (Day 4)" />
            </RequireRole>
          }
        />

        {/* Business Operator Routes */}
        <Route
          path="/business/bookings"
          element={
            <RequireRole roles={["business_operator"]}>
              <PagePlaceholder title="Commercial Bookings" note="Business Loading Bookings (Day 2)" />
            </RequireRole>
          }
        />
        <Route
          path="/business/loading-zones"
          element={
            <RequireRole roles={["business_operator"]}>
              <PagePlaceholder title="Loading Zones" note="Commercial Loading Discovery & Reservation (Day 2)" />
            </RequireRole>
          }
        />
      </Route>

      <Route path="/forbidden" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Boxes,
  ClipboardList,
  Download,
  History,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  ScanLine,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
  X
} from "lucide-react";
import type { DashboardSummary, Tool, Toolbox, ToolboxWithTools, UserSummary } from "@toolbox/shared";
import { ApiClient, type ManagedUser, type Session, type ToolboxListItem, storage } from "./api";

type View = "dashboard" | "toolboxes" | "history" | "audit" | "users";

const emptyTool = {
  name: "",
  sku: "",
  category: "",
  expectedQuantity: 1,
  currentQuantity: 1,
  minQuantity: 1,
  notes: ""
};

function formatDate(value: string | Date) {
  return new Date(value).toLocaleString();
}

function App() {
  const [session, setSessionState] = useState<Session | null>(() => storage.getSession());
  const [view, setView] = useState<View>("dashboard");
  const scanToken = window.location.pathname.startsWith("/scan/")
    ? decodeURIComponent(window.location.pathname.replace("/scan/", ""))
    : null;

  const api = useMemo(() => new ApiClient(session?.token ?? null), [session?.token]);

  function setSession(next: Session | null) {
    storage.setSession(next);
    setSessionState(next);
  }

  if (scanToken) {
    return <ScanPage token={scanToken} session={session} setSession={setSession} />;
  }

  if (!session) {
    return <LoginPage onLogin={setSession} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Boxes size={24} /></div>
          <div>
            <strong>ToolboxOps</strong>
            <span>Inventory Control</span>
          </div>
        </div>
        <nav>
          <NavButton active={view === "dashboard"} icon={<ClipboardList size={18} />} onClick={() => setView("dashboard")}>Dashboard</NavButton>
          <NavButton active={view === "toolboxes"} icon={<Boxes size={18} />} onClick={() => setView("toolboxes")}>Toolboxes</NavButton>
          <NavButton active={view === "history"} icon={<History size={18} />} onClick={() => setView("history")}>History</NavButton>
          <NavButton active={view === "audit"} icon={<ShieldCheck size={18} />} onClick={() => setView("audit")}>Audit</NavButton>
          {session.user.role === "ADMIN" && <NavButton active={view === "users"} icon={<Users size={18} />} onClick={() => setView("users")}>Users</NavButton>}
        </nav>
        <div className="session-card">
          <strong>{session.user.name}</strong>
          <span>{session.user.role}</span>
          <button className="icon-text ghost" onClick={() => setSession(null)}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <main className="workspace">
        {view === "dashboard" && <Dashboard api={api} />}
        {view === "toolboxes" && <Toolboxes api={api} user={session.user} />}
        {view === "history" && <HistoryView api={api} />}
        {view === "audit" && <AuditView api={api} />}
        {view === "users" && <UsersView api={api} />}
      </main>
    </div>
  );
}

function NavButton(props: { active: boolean; icon: ReactNode; children: ReactNode; onClick: () => void }) {
  return (
    <button className={props.active ? "nav-button active" : "nav-button"} onClick={props.onClick}>
      {props.icon}
      <span>{props.children}</span>
    </button>
  );
}

function LoginPage({ onLogin }: { onLogin: (session: Session) => void }) {
  const [email, setEmail] = useState("admin@toolbox.local");
  const [password, setPassword] = useState("ChangeMe123!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const api = useMemo(() => new ApiClient(null), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      onLogin(await api.login(email, password));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-screen">
      <form className="login-panel" onSubmit={submit}>
        <div className="brand large">
          <div className="brand-mark"><Boxes size={28} /></div>
          <div>
            <strong>ToolboxOps</strong>
            <span>Industrial inventory</span>
          </div>
        </div>
        <label>
          Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" />
        </label>
        <label>
          Password
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" />
        </label>
        {error && <p className="error-text">{error}</p>}
        <button className="primary" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</button>
      </form>
    </main>
  );
}

function Dashboard({ api }: { api: ApiClient }) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [notifications, setNotifications] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const [dashboard, alertData] = await Promise.all([api.getDashboard(), api.getNotifications()]);
      setData(dashboard);
      setNotifications(alertData.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dashboard failed");
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }

  return (
    <section className="page">
      <PageHeader title="Operations Dashboard" subtitle="Live inventory health, movement trends, and usage hot spots">
        <button className="icon-text" onClick={load}><RefreshCw size={16} /> Refresh</button>
      </PageHeader>

      <div className="metric-grid">
        <Metric icon={<AlertTriangle />} label="Missing tools" value={data?.missingTools.length ?? 0} tone="danger" />
        <Metric icon={<Bell />} label="Low stock alerts" value={data?.lowStockTools.length ?? 0} tone="warn" />
        <Metric icon={<Wrench />} label="Tracked usage" value={data?.recentMovements.length ?? 0} tone="info" />
        <Metric icon={<Boxes />} label="Notifications" value={notifications.length} tone="ok" />
      </div>

      <div className="dashboard-grid">
        <Panel title="Missing Tools">
          <ToolAlertList tools={data?.missingTools ?? []} empty="No missing tools" />
        </Panel>
        <Panel title="Low Stock">
          <ToolAlertList tools={data?.lowStockTools ?? []} empty="Stock levels are healthy" />
        </Panel>
        <Panel title="Most Used">
          <div className="rank-list">
            {(data?.mostUsedTools ?? []).map((tool, index) => (
              <div className="rank-row" key={tool.toolId}>
                <span>{index + 1}</span>
                <strong>{tool.toolName}</strong>
                <small>{tool.toolboxName}</small>
                <b>{tool.totalTaken}</b>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Movement Analytics">
          <div className="bar-chart">
            {(data?.movementByDay ?? []).map((day) => {
              const total = Math.max(day.takeQuantity + day.returnQuantity, 1);
              return (
                <div className="bar-row" key={String(day.day)}>
                  <span>{new Date(day.day).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                  <div className="bar-track">
                    <i className="take-bar" style={{ width: `${(day.takeQuantity / total) * 100}%` }} />
                    <i className="return-bar" style={{ width: `${(day.returnQuantity / total) * 100}%` }} />
                  </div>
                  <b>{total}</b>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Recent Usage">
        <MovementTable movements={data?.recentMovements ?? []} />
      </Panel>
    </section>
  );
}

function Metric({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className={`metric ${tone}`}>
      <div>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function ToolAlertList({ tools, empty }: { tools: Tool[]; empty: string }) {
  if (!tools.length) {
    return <p className="empty">{empty}</p>;
  }

  return (
    <div className="tool-alert-list">
      {tools.map((tool) => (
        <div className="tool-alert" key={tool.id}>
          <strong>{tool.name}</strong>
          <span>{tool.currentQuantity}/{tool.expectedQuantity} available</span>
        </div>
      ))}
    </div>
  );
}

function Toolboxes({ api, user }: { api: ApiClient; user: UserSummary }) {
  const canAdmin = user.role === "ADMIN";
  const [search, setSearch] = useState("");
  const [toolboxes, setToolboxes] = useState<ToolboxListItem[]>([]);
  const [selected, setSelected] = useState<ToolboxWithTools | null>(null);
  const [qr, setQr] = useState<null | { take: { pngDataUrl: string; url: string }; return: { pngDataUrl: string; url: string } }>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [toolSearch, setToolSearch] = useState("");
  const [toolStatus, setToolStatus] = useState("all");
  const [error, setError] = useState("");
  const visibleTools = selected?.tools.filter((tool) => {
    const term = toolSearch.trim().toLowerCase();
    const matchesSearch = !term || [tool.name, tool.sku, tool.category].some((value) => value?.toLowerCase().includes(term));
    const matchesStatus =
      toolStatus === "all" ||
      (toolStatus === "missing" && tool.currentQuantity < tool.expectedQuantity) ||
      (toolStatus === "low" && tool.currentQuantity <= tool.minQuantity) ||
      (toolStatus === "available" && tool.currentQuantity > 0);
    return matchesSearch && matchesStatus;
  }) ?? [];

  async function loadList() {
    const result = await api.listToolboxes(search);
    setToolboxes(result.toolboxes);
    if (!selected && result.toolboxes[0]) {
      await loadToolbox(result.toolboxes[0].id);
    }
  }

  async function loadToolbox(id: string) {
    setQr(null);
    const result = await api.getToolbox(id);
    setSelected(result.toolbox);
  }

  useEffect(() => {
    loadList().catch((err) => setError(err instanceof Error ? err.message : "Toolbox load failed"));
  }, []);

  async function createToolbox(input: Partial<Toolbox>) {
    const result = await api.createToolbox(input);
    setShowCreate(false);
    await loadList();
    await loadToolbox(result.toolbox.id);
  }

  async function updateSelectedToolbox(input: Partial<Toolbox>) {
    if (!selected) return;
    await api.updateToolbox(selected.id, input);
    setShowEdit(false);
    await loadList();
    await loadToolbox(selected.id);
  }

  async function deleteSelected() {
    if (!selected || !confirm(`Delete ${selected.name}?`)) return;
    await api.deleteToolbox(selected.id);
    setSelected(null);
    await loadList();
  }

  async function showQr() {
    if (!selected) return;
    setQr(await api.getQr(selected.id));
  }

  async function saveTool(input: Partial<Tool>, toolId?: string) {
    if (!selected) return;
    if (toolId) {
      await api.updateTool(selected.id, toolId, input);
    } else {
      await api.createTool(selected.id, input);
    }
    await loadToolbox(selected.id);
  }

  async function deleteTool(toolId: string) {
    if (!selected || !confirm("Delete this tool?")) return;
    await api.deleteTool(selected.id, toolId);
    await loadToolbox(selected.id);
  }

  return (
    <section className="page">
      <PageHeader title="Toolboxes" subtitle="Manage boxes, tools, quantities, and QR labels">
        {canAdmin && <button className="icon-text primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Toolbox</button>}
      </PageHeader>

      {error && <p className="error-text">{error}</p>}

      <div className="split-layout">
        <aside className="list-pane">
          <div className="search-box">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === "Enter" && loadList()} placeholder="Search toolboxes" />
          </div>
          <div className="toolbox-list">
            {toolboxes.map((toolbox) => (
              <button className={selected?.id === toolbox.id ? "toolbox-item active" : "toolbox-item"} key={toolbox.id} onClick={() => loadToolbox(toolbox.id)}>
                <strong>{toolbox.name}</strong>
                <span>{toolbox.location || "Unassigned location"}</span>
                <small>{toolbox.toolCount} tools | {toolbox.missingCount} short | {toolbox.lowStockCount} low</small>
              </button>
            ))}
          </div>
        </aside>

        <section className="detail-pane">
          {!selected ? (
            <p className="empty">No toolbox selected</p>
          ) : (
            <>
              <div className="detail-header">
                <div>
                  <h2>{selected.name}</h2>
                  <span>{selected.location || "No location"}</span>
                </div>
                <div className="button-row">
                  <button className="icon-text" onClick={showQr}><QrCode size={16} /> QR</button>
                  {canAdmin && <button className="icon-text" onClick={() => setShowEdit(true)}><Pencil size={16} /> Edit</button>}
                  {canAdmin && <button className="icon-text danger" onClick={deleteSelected}><Trash2 size={16} /> Delete</button>}
                </div>
              </div>

              {qr && (
                <div className="qr-grid">
                  <QrCard title="TAKE" url={qr.take.url} dataUrl={qr.take.pngDataUrl} tone="take" />
                  <QrCard title="RETURN" url={qr.return.url} dataUrl={qr.return.pngDataUrl} tone="return" />
                </div>
              )}

              {canAdmin && <ToolEditor onSave={(input) => saveTool(input)} />}

              <div className="tool-filter-row">
                <div className="search-box">
                  <Search size={16} />
                  <input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search tools" />
                </div>
                <select value={toolStatus} onChange={(event) => setToolStatus(event.target.value)}>
                  <option value="all">All tools</option>
                  <option value="missing">Missing</option>
                  <option value="low">Low stock</option>
                  <option value="available">Available</option>
                </select>
              </div>

              <div className="tool-table">
                <div className="tool-row header">
                  <span>Tool</span>
                  <span>SKU</span>
                  <span>Current</span>
                  <span>Expected</span>
                  <span>Minimum</span>
                  <span />
                </div>
                {visibleTools.map((tool) => (
                  <ToolRow key={tool.id} tool={tool} canAdmin={canAdmin} onSave={(input) => saveTool(input, tool.id)} onDelete={() => deleteTool(tool.id)} />
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {showCreate && (
        <Modal onClose={() => setShowCreate(false)} title="New Toolbox">
          <ToolboxForm onSave={createToolbox} onCancel={() => setShowCreate(false)} />
        </Modal>
      )}
      {showEdit && selected && (
        <Modal onClose={() => setShowEdit(false)} title="Edit Toolbox">
          <ToolboxForm initial={selected} onSave={updateSelectedToolbox} onCancel={() => setShowEdit(false)} />
        </Modal>
      )}
    </section>
  );
}

function ToolboxForm({
  initial,
  onSave,
  onCancel
}: {
  initial?: Partial<Toolbox>;
  onSave: (input: Partial<Toolbox>) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    await onSave({ name, location, description });
    setSaving(false);
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <label>Name<input value={name} onChange={(event) => setName(event.target.value)} required /></label>
      <label>Location<input value={location} onChange={(event) => setLocation(event.target.value)} /></label>
      <label className="span-2">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      <div className="button-row span-2">
        <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
        <button className="primary" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
      </div>
    </form>
  );
}

function ToolEditor({ onSave }: { onSave: (input: Partial<Tool>) => Promise<void> }) {
  const [input, setInput] = useState(emptyTool);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    await onSave(input);
    setInput(emptyTool);
    setSaving(false);
  }

  return (
    <form className="inline-tool-form" onSubmit={submit}>
      <input placeholder="Tool name" value={input.name} onChange={(event) => setInput({ ...input, name: event.target.value })} required />
      <input placeholder="SKU" value={input.sku} onChange={(event) => setInput({ ...input, sku: event.target.value })} />
      <input placeholder="Category" value={input.category} onChange={(event) => setInput({ ...input, category: event.target.value })} />
      <input type="number" min="0" value={input.expectedQuantity} onChange={(event) => setInput({ ...input, expectedQuantity: Number(event.target.value) })} />
      <input type="number" min="0" value={input.currentQuantity} onChange={(event) => setInput({ ...input, currentQuantity: Number(event.target.value) })} />
      <input type="number" min="0" value={input.minQuantity} onChange={(event) => setInput({ ...input, minQuantity: Number(event.target.value) })} />
      <button className="icon-button primary" title="Add tool" disabled={saving}><Plus size={18} /></button>
    </form>
  );
}

function ToolRow({
  tool,
  canAdmin,
  onSave,
  onDelete
}: {
  tool: Tool;
  canAdmin: boolean;
  onSave: (input: Partial<Tool>) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(tool);

  if (editing) {
    return (
      <form className="tool-row editing" onSubmit={async (event) => {
        event.preventDefault();
        await onSave(draft);
        setEditing(false);
      }}>
        <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        <input value={draft.sku ?? ""} onChange={(event) => setDraft({ ...draft, sku: event.target.value })} />
        <input type="number" min="0" value={draft.currentQuantity} onChange={(event) => setDraft({ ...draft, currentQuantity: Number(event.target.value) })} />
        <input type="number" min="0" value={draft.expectedQuantity} onChange={(event) => setDraft({ ...draft, expectedQuantity: Number(event.target.value) })} />
        <input type="number" min="0" value={draft.minQuantity} onChange={(event) => setDraft({ ...draft, minQuantity: Number(event.target.value) })} />
        <div className="button-row compact">
          <button className="icon-button primary" title="Save"><Save size={16} /></button>
          <button type="button" className="icon-button" title="Cancel" onClick={() => setEditing(false)}><X size={16} /></button>
        </div>
      </form>
    );
  }

  return (
    <div className={tool.currentQuantity <= tool.minQuantity ? "tool-row alert" : "tool-row"}>
      <strong>{tool.name}</strong>
      <span>{tool.sku || "-"}</span>
      <span>{tool.currentQuantity}</span>
      <span>{tool.expectedQuantity}</span>
      <span>{tool.minQuantity}</span>
      <div className="button-row compact">
        {canAdmin && <button className="icon-button" title="Edit" onClick={() => setEditing(true)}><Pencil size={16} /></button>}
        {canAdmin && <button className="icon-button danger" title="Delete" onClick={onDelete}><Trash2 size={16} /></button>}
      </div>
    </div>
  );
}

function QrCard({ title, url, dataUrl, tone }: { title: string; url: string; dataUrl: string; tone: "take" | "return" }) {
  return (
    <div className={`qr-card ${tone}`}>
      <strong>{title}</strong>
      <img src={dataUrl} alt={`${title} QR code`} />
      <small>{url}</small>
    </div>
  );
}

function HistoryView({ api }: { api: ApiClient }) {
  const [movements, setMovements] = useState<Array<any>>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      setMovements((await api.listMovements()).movements);
    } catch (err) {
      setError(err instanceof Error ? err.message : "History failed");
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <section className="page">
      <PageHeader title="Usage History" subtitle="Take, return, and scan-linked movement records">
        <div className="button-row">
          <button className="icon-text" onClick={() => api.downloadReport("xlsx")}><Download size={16} /> Excel</button>
          <button className="icon-text" onClick={() => api.downloadReport("pdf")}><Download size={16} /> PDF</button>
        </div>
      </PageHeader>
      {error ? <ErrorState message={error} onRetry={load} /> : <Panel title="Transactions"><MovementTable movements={movements} /></Panel>}
    </section>
  );
}

function MovementTable({ movements }: { movements: Array<any> }) {
  if (!movements.length) {
    return <p className="empty">No movement history yet</p>;
  }

  return (
    <div className="data-table">
      <div className="data-row header">
        <span>Time</span>
        <span>User</span>
        <span>Action</span>
        <span>Tool</span>
        <span>Toolbox</span>
        <span>Qty</span>
      </div>
      {movements.map((movement) => (
        <div className="data-row" key={movement.id}>
          <span>{formatDate(movement.occurredAt)}</span>
          <strong>{movement.actorName}</strong>
          <span className={movement.action === "TAKE" ? "pill take" : "pill return"}>{movement.action}</span>
          <span>{movement.toolName}</span>
          <span>{movement.toolboxName}</span>
          <b>{movement.quantity}</b>
        </div>
      ))}
    </div>
  );
}

function AuditView({ api }: { api: ApiClient }) {
  const [events, setEvents] = useState<Array<Record<string, unknown>>>([]);
  const [scans, setScans] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    Promise.all([api.listAudit(), api.listScans()]).then(([audit, scanData]) => {
      setEvents(audit.events);
      setScans(scanData.scans);
    });
  }, []);

  return (
    <section className="page">
      <PageHeader title="Audit Trail" subtitle="Administrative changes and QR scan records" />
      <div className="dashboard-grid">
        <Panel title="Changes">
          <SimpleLog rows={events} timeKey="createdAt" primaryKey="action" secondaryKey="actorName" />
        </Panel>
        <Panel title="Scans">
          <SimpleLog rows={scans} timeKey="scannedAt" primaryKey="toolboxName" secondaryKey="action" />
        </Panel>
      </div>
    </section>
  );
}

function UsersView({ api }: { api: ApiClient }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "WORKER" as UserSummary["role"] });
  const [error, setError] = useState("");

  async function load() {
    try {
      setUsers((await api.listUsers()).users);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Users failed");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    await api.createUser(form);
    setForm({ name: "", email: "", password: "", role: "WORKER" });
    await load();
  }

  async function updateUser(user: ManagedUser, patch: Partial<ManagedUser>) {
    await api.updateUser(user.id, patch);
    await load();
  }

  return (
    <section className="page">
      <PageHeader title="Users" subtitle="Role access for admins, supervisors, and workers" />
      {error && <p className="error-text">{error}</p>}
      <Panel title="Create User">
        <form className="user-form" onSubmit={create}>
          <input placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          <input placeholder="Email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} type="email" required />
          <input placeholder="Password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} type="password" required />
          <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as UserSummary["role"] })}>
            <option value="WORKER">Worker</option>
            <option value="SUPERVISOR">Supervisor</option>
            <option value="ADMIN">Admin</option>
          </select>
          <button className="primary">Create</button>
        </form>
      </Panel>
      <Panel title="Active Accounts">
        <div className="user-list">
          {users.map((user) => (
            <div className="user-row" key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <select value={user.role} onChange={(event) => updateUser(user, { role: event.target.value as UserSummary["role"] })}>
                <option value="WORKER">Worker</option>
                <option value="SUPERVISOR">Supervisor</option>
                <option value="ADMIN">Admin</option>
              </select>
              <button className={user.isActive ? "icon-text" : "icon-text danger"} onClick={() => updateUser(user, { isActive: !user.isActive })}>
                {user.isActive ? "Active" : "Disabled"}
              </button>
            </div>
          ))}
        </div>
      </Panel>
    </section>
  );
}

function SimpleLog({
  rows,
  timeKey,
  primaryKey,
  secondaryKey
}: {
  rows: Array<Record<string, unknown>>;
  timeKey: string;
  primaryKey: string;
  secondaryKey: string;
}) {
  if (!rows.length) return <p className="empty">No records yet</p>;
  return (
    <div className="log-list">
      {rows.map((row, index) => (
        <div className="log-row" key={String(row.id ?? index)}>
          <strong>{String(row[primaryKey] ?? "-")}</strong>
          <span>{String(row[secondaryKey] ?? "-")}</span>
          <small>{formatDate(String(row[timeKey]))}</small>
        </div>
      ))}
    </div>
  );
}

function ScanPage({ token, session, setSession }: { token: string; session: Session | null; setSession: (session: Session | null) => void }) {
  const api = useMemo(() => new ApiClient(session?.token ?? null), [session?.token]);
  const [context, setContext] = useState<any>(null);
  const [selectedToolId, setSelectedToolId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setError("");
    const next = await api.getQrContext(token);
    setContext(next);
    setSelectedToolId(next.toolbox.tools[0]?.id ?? "");
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "QR load failed"));
  }, [token, session?.token]);

  useEffect(() => {
    if (session) {
      api.logScan(token).catch(() => undefined);
    }
  }, [session?.token, token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      await api.moveFromQr(token, selectedToolId, quantity, notes);
      setMessage(`${context.action === "TAKE" ? "Taken" : "Returned"} successfully`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inventory update failed");
    }
  }

  return (
    <main className="scan-screen">
      <section className="scan-panel">
        <div className="scan-title">
          <ScanLine size={28} />
          <div>
            <strong>{context?.toolbox.name ?? "Loading toolbox"}</strong>
            <span>{context?.action ?? "SCAN"}</span>
          </div>
        </div>

        {!session ? (
          <LoginPage onLogin={setSession} />
        ) : (
          <form className="scan-form" onSubmit={submit}>
            <label>
              Tool
              <select value={selectedToolId} onChange={(event) => setSelectedToolId(event.target.value)}>
                {context?.toolbox.tools.map((tool: Tool) => (
                  <option key={tool.id} value={tool.id}>{tool.name} ({tool.currentQuantity} available)</option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <input type="number" min="1" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
            </label>
            <label>
              Notes
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
            {message && <p className="success-text">{message}</p>}
            {error && <p className="error-text">{error}</p>}
            <button className={context?.action === "TAKE" ? "primary take-action" : "primary return-action"}>
              {context?.action === "TAKE" ? <ArrowDownToLine size={18} /> : <ArrowUpFromLine size={18} />}
              {context?.action === "TAKE" ? "Take Tool" : "Return Tool"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

function PageHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div>{children}</div>
    </header>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="error-state">
      <AlertTriangle size={22} />
      <strong>{message}</strong>
      <button className="icon-text" onClick={onRetry}><RefreshCw size={16} /> Retry</button>
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="modal-backdrop">
      <section className="modal">
        <header>
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose}><X size={18} /></button>
        </header>
        {children}
      </section>
    </div>
  );
}

export default App;

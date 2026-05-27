import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import type { OfflineTransactionInput, QrScanInfo, Tool } from "@toolbox/shared";
import { MobileApi, type MobileSession, extractQrToken } from "./src/api";
import { cacheQrContext, enqueue, getCachedQrContext, getQueue, getSession, setQueue, setSession } from "./src/storage";

type Screen = "loading" | "login" | "home" | "scanner" | "qr";

function clientId() {
  return `mobile_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export default function App() {
  const [session, setSessionState] = useState<MobileSession | null>(null);
  const [screen, setScreen] = useState<Screen>("loading");
  const [token, setToken] = useState<string | null>(null);
  const [queueCount, setQueueCount] = useState(0);
  const api = useMemo(() => new MobileApi(session?.token ?? null), [session?.token]);

  useEffect(() => {
    getSession().then((saved) => {
      setSessionState(saved);
      setScreen(saved ? "home" : "login");
    });
    refreshQueueCount();
  }, []);

  async function refreshQueueCount() {
    setQueueCount((await getQueue()).length);
  }

  async function handleSession(next: MobileSession | null) {
    await setSession(next);
    setSessionState(next);
    setScreen(next ? "home" : "login");
  }

  async function syncQueue() {
    const queue = await getQueue();
    if (!queue.length) return;
    try {
      const result = await api.sync(queue);
      const failed = queue.filter((item) => result.results.some((row) => row.clientId === item.clientId && !row.ok));
      await setQueue(failed);
      await refreshQueueCount();
      Alert.alert("Sync complete", `${queue.length - failed.length} synced, ${failed.length} pending`);
    } catch (error) {
      Alert.alert("Sync failed", error instanceof Error ? error.message : "Try again when online");
    }
  }

  if (screen === "loading") {
    return <Centered><ActivityIndicator size="large" color="#2f6f5e" /></Centered>;
  }

  if (screen === "login") {
    return <LoginScreen api={api} onLogin={handleSession} />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      {screen === "home" && session && (
        <HomeScreen
          session={session}
          queueCount={queueCount}
          onScan={() => setScreen("scanner")}
          onSync={syncQueue}
          onLogout={() => handleSession(null)}
          onManualToken={(nextToken) => {
            setToken(nextToken);
            setScreen("qr");
          }}
        />
      )}
      {screen === "scanner" && (
        <ScannerScreen
          onCancel={() => setScreen("home")}
          onScanned={(value) => {
            setToken(extractQrToken(value));
            setScreen("qr");
          }}
        />
      )}
      {screen === "qr" && token && session && (
        <QrScreen
          api={api}
          token={token}
          onBack={() => setScreen("home")}
          onQueued={refreshQueueCount}
        />
      )}
    </SafeAreaView>
  );
}

function LoginScreen({ api, onLogin }: { api: MobileApi; onLogin: (session: MobileSession) => void }) {
  const [email, setEmail] = useState("admin@toolbox.local");
  const [password, setPassword] = useState("ChangeMe123!");
  const [loading, setLoading] = useState(false);

  async function login() {
    setLoading(true);
    try {
      onLogin(await api.login(email, password));
    } catch (error) {
      Alert.alert("Login failed", error instanceof Error ? error.message : "Check credentials");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Centered>
      <View style={styles.card}>
        <Text style={styles.logo}>ToolboxOps</Text>
        <Text style={styles.muted}>Industrial inventory</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry />
        <Pressable style={styles.primaryButton} onPress={login} disabled={loading}>
          <Text style={styles.primaryButtonText}>{loading ? "Signing in..." : "Sign in"}</Text>
        </Pressable>
      </View>
    </Centered>
  );
}

function HomeScreen({
  session,
  queueCount,
  onScan,
  onSync,
  onLogout,
  onManualToken
}: {
  session: MobileSession;
  queueCount: number;
  onScan: () => void;
  onSync: () => void;
  onLogout: () => void;
  onManualToken: (token: string) => void;
}) {
  const [manualToken, setManualToken] = useState("");

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>ToolboxOps</Text>
          <Text style={styles.muted}>{session.user.name} | {session.user.role}</Text>
        </View>
        <Pressable style={styles.secondaryButton} onPress={onLogout}><Text>Sign out</Text></Pressable>
      </View>
      <Pressable style={styles.scanButton} onPress={onScan}>
        <Text style={styles.scanButtonText}>Scan toolbox QR</Text>
      </Pressable>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Offline Queue</Text>
        <Text style={styles.muted}>{queueCount} pending transaction{queueCount === 1 ? "" : "s"}</Text>
        <Pressable style={styles.primaryButton} onPress={onSync}>
          <Text style={styles.primaryButtonText}>Sync pending</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Manual Token</Text>
        <TextInput style={styles.input} value={manualToken} onChangeText={setManualToken} autoCapitalize="none" />
        <Pressable style={styles.secondaryButton} onPress={() => manualToken && onManualToken(extractQrToken(manualToken))}>
          <Text>Open token</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function ScannerScreen({ onScanned, onCancel }: { onScanned: (value: string) => void; onCancel: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  if (!permission) {
    return <Centered><ActivityIndicator color="#2f6f5e" /></Centered>;
  }

  if (!permission.granted) {
    return (
      <Centered>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Camera access</Text>
          <Pressable style={styles.primaryButton} onPress={requestPermission}>
            <Text style={styles.primaryButtonText}>Allow camera</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={onCancel}><Text>Cancel</Text></Pressable>
        </View>
      </Centered>
    );
  }

  return (
    <View style={styles.cameraShell}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={scanned ? undefined : ({ data }) => {
          setScanned(true);
          onScanned(data);
        }}
      />
      <View style={styles.scanFrame} />
      <Pressable style={styles.cancelScan} onPress={onCancel}><Text style={styles.primaryButtonText}>Cancel</Text></Pressable>
    </View>
  );
}

function QrScreen({ api, token, onBack, onQueued }: { api: MobileApi; token: string; onBack: () => void; onQueued: () => void }) {
  const [context, setContext] = useState<QrScanInfo | null>(null);
  const [selectedTool, setSelectedTool] = useState<Tool | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, [token]);

  async function load() {
    setLoading(true);
    try {
      const next = await api.getQrContext(token);
      await cacheQrContext(token, next);
      await api.logScan(token);
      setContext(next);
      setSelectedTool(next.toolbox.tools[0] ?? null);
    } catch {
      const cached = await getCachedQrContext(token);
      if (cached) {
        setContext(cached);
        setSelectedTool(cached.toolbox.tools[0] ?? null);
      } else {
        Alert.alert("QR unavailable", "Connect to the network and scan again.");
        onBack();
      }
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!context || !selectedTool) return;
    const amount = Math.max(Number(quantity), 1);
    const id = clientId();

    try {
      await api.moveFromQr(token, selectedTool.id, amount, notes, id);
      Alert.alert("Inventory updated", `${context.action} recorded for ${selectedTool.name}`);
      await load();
    } catch {
      const queued: OfflineTransactionInput = {
        clientId: id,
        toolboxId: context.toolbox.id,
        toolId: selectedTool.id,
        action: context.action,
        quantity: amount,
        occurredAt: new Date().toISOString(),
        notes
      };
      await enqueue(queued);
      await onQueued();
      Alert.alert("Saved offline", "This transaction will sync later.");
      onBack();
    }
  }

  if (loading) {
    return <Centered><ActivityIndicator color="#2f6f5e" /></Centered>;
  }

  if (!context) {
    return null;
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>{context.toolbox.name}</Text>
          <Text style={styles.muted}>{context.action}</Text>
        </View>
        <Pressable style={styles.secondaryButton} onPress={onBack}><Text>Back</Text></Pressable>
      </View>
      <View style={styles.toolList}>
        {context.toolbox.tools.map((tool) => (
          <Pressable
            key={tool.id}
            style={[styles.toolItem, selectedTool?.id === tool.id && styles.selectedTool]}
            onPress={() => setSelectedTool(tool)}
          >
            <Text style={styles.toolName}>{tool.name}</Text>
            <Text style={styles.muted}>{tool.currentQuantity}/{tool.expectedQuantity} available</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{selectedTool?.name ?? "Select tool"}</Text>
        <TextInput style={styles.input} value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
        <TextInput style={[styles.input, styles.notes]} value={notes} onChangeText={setNotes} multiline />
        <Pressable style={[styles.primaryButton, context.action === "TAKE" ? styles.takeButton : styles.returnButton]} onPress={submit}>
          <Text style={styles.primaryButtonText}>{context.action === "TAKE" ? "Take tool" : "Return tool"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <SafeAreaView style={styles.centered}>{children}</SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#efede5"
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#efede5"
  },
  container: {
    padding: 18,
    gap: 16
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12
  },
  logo: {
    fontSize: 26,
    fontWeight: "800",
    color: "#242520"
  },
  muted: {
    color: "#716b5d",
    marginTop: 2
  },
  card: {
    width: "100%",
    gap: 12,
    padding: 16,
    borderRadius: 8,
    backgroundColor: "#fffdf6",
    borderWidth: 1,
    borderColor: "#d7d0be"
  },
  input: {
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d8d2c2",
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    color: "#23231f"
  },
  notes: {
    minHeight: 82,
    paddingTop: 12,
    textAlignVertical: "top"
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: "#2f6f5e",
    alignItems: "center",
    justifyContent: "center"
  },
  primaryButtonText: {
    color: "#fff",
    fontWeight: "800"
  },
  secondaryButton: {
    minHeight: 42,
    borderRadius: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#d8d2c2",
    backgroundColor: "#fffdf6",
    alignItems: "center",
    justifyContent: "center"
  },
  scanButton: {
    minHeight: 72,
    borderRadius: 8,
    backgroundColor: "#242520",
    alignItems: "center",
    justifyContent: "center"
  },
  scanButtonText: {
    color: "#f3c642",
    fontSize: 20,
    fontWeight: "900"
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#242520"
  },
  cameraShell: {
    flex: 1,
    backgroundColor: "#000",
    alignItems: "center",
    justifyContent: "center"
  },
  scanFrame: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: "#f3c642",
    borderRadius: 8
  },
  cancelScan: {
    position: "absolute",
    bottom: 36,
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: "#a84638",
    alignItems: "center",
    justifyContent: "center"
  },
  toolList: {
    gap: 10
  },
  toolItem: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ded6c4",
    backgroundColor: "#fffdf6"
  },
  selectedTool: {
    borderColor: "#2f6f5e",
    borderLeftWidth: 6
  },
  toolName: {
    fontWeight: "800",
    color: "#242520"
  },
  takeButton: {
    backgroundColor: "#a84638"
  },
  returnButton: {
    backgroundColor: "#2f6f5e"
  }
});

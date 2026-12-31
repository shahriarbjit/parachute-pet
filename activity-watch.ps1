# Tells the pet which window is in front, and that a key or mouse button was used.
# It also counts clicks, and how long the mouse moved and keys were used, and says when a video keeps the screen on.
# It never notes what you copied: only when, and where the text cursor is.
# With -Letters it also passes on each letter you type, once, for the bubble above the pet's head. Nothing is kept or saved.
# A letter is only passed on when the field in front is known to be a normal one. For passwords, terminals and anything unsure it is a dot.
param([int]$Parent = 0, [switch]$Letters)
$ErrorActionPreference = 'Stop'
Add-Type -ReferencedAssemblies Accessibility, UIAutomationClient, UIAutomationTypes, WindowsBase @'
using System; using System.Text; using System.Threading; using System.Collections.Generic; using System.Collections.Concurrent; using System.Diagnostics;
using System.Runtime.InteropServices; using System.Windows.Automation;
public static class DayWindows {
  [StructLayout(LayoutKind.Sequential)] struct LII { public uint size, time; }
  [StructLayout(LayoutKind.Sequential)] struct P { public int X, Y; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII i);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out P p);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int button);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("powrprof.dll")] static extern uint CallNtPowerInformation(int level, IntPtr i, uint il, out uint o, uint ol);
  static bool Video() { uint s; return CallNtPowerInformation(16, IntPtr.Zero, 0, out s, 4) == 0 && (s & 2) != 0; } // something on the screen, such as a video, keeps it from turning off
  static uint last; static P at; static bool held;
  static int clicks, moveMs, keyMs, movedAt, keyAt; static int[] state = new int[3];
  // "click", "type" (input without the mouse moving), or nothing
  static string Input() {
    var i = new LII(); i.size = 8; GetLastInputInfo(ref i); P p; GetCursorPos(out p);
    for (int k = 0; k < 3; k++) state[k] = (ushort)GetAsyncKeyState(k == 2 ? 4 : k + 1); // left, right and middle button
    int b = state[0] | state[1];
    bool down = (b & 0x8000) != 0, quick = (b & 1) != 0; // quick: pressed and let go since the last look
    bool used = i.time != last, moved = p.X != at.X || p.Y != at.Y, pressed = (down || quick) && !held, let = held && !down;
    bool first = last == 0; if (!first) Count(moved); last = i.time; at = p; held = down;
    if (pressed) unsure = true; // a click can move you to another field
    return first ? "" : pressed ? "click" : used && !moved && !down && !let ? "type" : "";
  }
  static void Count(bool moved) {
    int now = Environment.TickCount;
    foreach (int s in state) clicks += s & 1; // pressed since the last look
    if (moved) { moveMs += Step(now, movedAt, 500); movedAt = now; }
    if (Interlocked.Exchange(ref anyKey, 0) != 0) { keyMs += Step(now, keyAt, 2000); keyAt = now; } // a short pause between words is still typing
  }
  static int Step(int now, int before, int pause) { int gap = unchecked(now - before); return before != 0 && gap >= 0 && gap <= pause ? gap : 100; }

  // ---------- keys ----------
  [DllImport("user32.dll")] static extern short GetKeyState(int k);
  [DllImport("user32.dll")] static extern IntPtr GetKeyboardLayout(uint thread);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int ToUnicodeEx(uint k, uint scan, byte[] state, StringBuilder s, int n, uint flags, IntPtr layout);
  static int anyKey; static volatile bool unsure = true; // unsure: you may be in another field now
  static readonly ConcurrentQueue<KeyValuePair<int, string>> typed = new ConcurrentQueue<KeyValuePair<int, string>>(); static readonly AutoResetEvent ask = new AutoResetEvent(false);
  static void WatchKeys(bool letters) {
    new Thread(() => Keys(letters)) { IsBackground = true }.Start();
    if (letters) new Thread(Letters) { IsBackground = true }.Start();
  }
  static bool Down(int k) { return (GetAsyncKeyState(k) & 0x8000) != 0; }
  static readonly int[] keys = KeyList(0x08, 0x09, 0x0C, 0x0D, 0x10, 0x14, 0x1B, 0x1B, 0x20, 0x39, 0x41, 0x5D, 0x60, 0x87, 0x90, 0x91, 0xBA, 0xC2, 0xDB, 0xDF, 0xE2, 0xE2, 0xE7, 0xE7); // the codes that real keys have
  static int[] KeyList(params int[] ends) { var l = new List<int>(); for (int n = 0; n < ends.Length; n += 2) for (int k = ends[n]; k <= ends[n + 1]; k++) l.Add(k); return l.ToArray(); }
  static void Keys(bool letters) {
    var down = new bool[256]; var i = new LII(); i.size = 8; uint seen = 0; bool held = false; int quiet = 0, moves = 0; P p, was = new P();
    foreach (int k in keys) GetAsyncKeyState(k); // forget what was pressed before
    for (;;) {
      Thread.Sleep(quiet > 300 ? 50 : 10); GetLastInputInfo(ref i);
      if (i.time == seen && !held) { quiet++; continue; }
      GetCursorPos(out p); bool moved = p.X != was.X || p.Y != was.Y; was = p;
      if (moved && !held && ++moves % 4 != 0) { quiet = 0; continue; } // only the mouse, most likely; a key pressed now is still found at the next look
      seen = i.time; quiet = 0; held = false; bool shift = Down(0x10), command = Down(0x11) || Down(0x12) || Down(0x5B) || Down(0x5C);
      foreach (int k in keys) {
        int s = (ushort)GetAsyncKeyState(k); bool d = (s & 0x8000) != 0, hit = (s & 1) != 0 || (d && !down[k]); down[k] = d; held |= d;
        if (hit || d) anyKey = 1;
        if (hit && letters) Typed(k, shift, command);
      }
    }
  }
  static void Typed(int k, bool shift, bool command) {
    if (k == 9 || k == 13 || (command && (k < 0x10 || k > 0x12) && k < 0x5B)) unsure = true; // Tab, Enter and shortcuts can move you to another field
    if (command) return;
    string t = k == 8 ? "back" : k == 13 ? "enter" : k == 32 ? "space" : null;
    if (t == null && k >= 0x30) {
      uint p; var state = new byte[256]; if (shift) state[0x10] = 0x80; if ((GetKeyState(0x14) & 1) != 0) state[0x14] = 1;
      var b = new StringBuilder(8); int n = ToUnicodeEx((uint)k, 0, state, b, 8, 4, GetKeyboardLayout(GetWindowThreadProcessId(GetForegroundWindow(), out p))); // 4: does not disturb your own typing
      if (n == 1 && b[0] > ' ' && !char.IsControl(b[0])) t = b[0].ToString();
    }
    if (t != null) { typed.Enqueue(new KeyValuePair<int, string>(Environment.TickCount, t)); ask.Set(); }
  }
  // Both the look before a letter and the look after it must find a normal field
  static void Letters() {
    bool fine = false; IntPtr window = IntPtr.Zero;
    for (;;) {
      bool asked = ask.WaitOne(60); if (!asked && !unsure) continue;
      int n = typed.Count; bool sure = !unsure; unsure = false;
      var h = GetForegroundWindow(); if (h != window) { fine = false; window = h; }
      bool now = Normal(h); if (GetForegroundWindow() != h) now = false;
      KeyValuePair<int, string> t;
      for (; n > 0 && typed.TryDequeue(out t); n--) if (unchecked(Environment.TickCount - t.Key) < 700) Show(t.Value == "back" || t.Value == "enter" || (sure && fine && now) ? t.Value : ""); // those two give nothing away
      fine = now; if (!typed.IsEmpty) ask.Set();
    }
  }
  static readonly HashSet<string> secret = new HashSet<string>(("windowsterminal openconsole conhost cmd powershell pwsh wsl wslhost mintty putty kitty alacritty wezterm-gui ssh plink mstsc msrdc vmconnect keepass keepassxc bitwarden 1password lastpass dashlane credentialuibroker consent logonui lockapp").Split(' '), StringComparer.OrdinalIgnoreCase);
  static readonly Dictionary<uint, bool> hidden = new Dictionary<uint, bool>();
  static bool Normal(IntPtr h) {
    try {
      uint p; GetWindowThreadProcessId(h, out p); if (h == IntPtr.Zero || IsHungAppWindow(h)) return false;
      bool hide; if (!hidden.TryGetValue(p, out hide)) { if (hidden.Count > 200) hidden.Clear(); hidden[p] = hide = secret.Contains(Process.GetProcessById((int)p).ProcessName); }
      if (hide) return false;
      var e = AutomationElement.FocusedElement.Current; var kind = e.ControlType;
      return !e.IsPassword && (kind == ControlType.Edit || kind == ControlType.Document || kind == ControlType.ComboBox || kind == ControlType.DataItem) && e.ClassName.IndexOf("xterm", StringComparison.OrdinalIgnoreCase) < 0; // xterm: a terminal inside VS Code
    } catch { return false; }
  }
  static void Show(string t) {
    Say("letter", "\"key\":" + Text(t));
  }
  static string Text(string t) { // in quotes, with plain letters only
    var s = new StringBuilder("\""); foreach (char c in t) if (c >= 32 && c < 127 && c != '"' && c != '\\') s.Append(c); else s.Append("\\u").Append(((int)c).ToString("x4"));
    return s.Append('"').ToString();
  }
  static void Say(string type, string rest) { Console.Out.WriteLine("{\"type\":\"" + type + "\"," + rest + "}"); Console.Out.Flush(); }
  static int[] Use() { var u = new[] { clicks, moveMs, keyMs }; clicks = moveMs = keyMs = 0; return u; }
  [StructLayout(LayoutKind.Sequential)] struct R { public int L, T, Rt, B; }
  [StructLayout(LayoutKind.Sequential)] struct GUI { public int size, flags; public IntPtr active, focus, capture, menu, move, caret; public R box; }
  [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint thread, ref GUI g);
  [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref P p);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
  [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(IntPtr h, uint id, ref Guid g, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  static void RealPixels() { try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch { } }
  static uint clip;
  static bool Copied() { // something new on the clipboard, right after you did something
    uint n = GetClipboardSequenceNumber(); bool changed = clip != 0 && n != clip; clip = n;
    return changed && unchecked((uint)Environment.TickCount - last) < 1500;
  }
  // where the text cursor is: { x, y, 1 }, or the middle of the window: { x, y, 0 }
  static int[] Spot() {
    var h = GetForegroundWindow(); uint p; if (h == IntPtr.Zero || IsHungAppWindow(h)) return null;
    var g = new GUI(); g.size = Marshal.SizeOf(typeof(GUI)); uint thread = GetWindowThreadProcessId(h, out p);
    if (GetGUIThreadInfo(thread, ref g)) {
      if (g.caret != IntPtr.Zero && g.box.B > g.box.T) { var q = new P { X = g.box.L, Y = (g.box.T + g.box.B) / 2 }; ClientToScreen(g.caret, ref q); return new[] { q.X, q.Y, 1 }; }
      try {
        var id = new Guid("618736e0-3c3d-11cf-810c-00aa00389b71"); object o;
        if (AccessibleObjectFromWindow(g.focus != IntPtr.Zero ? g.focus : h, 0xFFFFFFF8, ref id, out o) == 0 && o is Accessibility.IAccessible) {
          int x, y, w, t; ((Accessibility.IAccessible)o).accLocation(out x, out y, out w, out t, 0); Marshal.ReleaseComObject(o);
          if (t > 0 && (x != 0 || y != 0)) return new[] { x, y + t / 2, 1 };
        }
      } catch { }
    }
    R r; GetWindowRect(h, out r); return new[] { (r.L + r.Rt) / 2, (r.T + r.B) / 2, 0 };
  }
  static string Title(out uint id) { var h = GetForegroundWindow(); GetWindowThreadProcessId(h, out id); var s = new StringBuilder(600); GetWindowText(h, s, 600); return s.ToString(); }
  static string Name(uint id) { try { using (var p = Process.GetProcessById((int)id)) return p.ProcessName; } catch { return ""; } }

  // ---------- looks ten times a second, until the pet is gone ----------
  [DllImport("psapi.dll")] static extern bool EmptyWorkingSet(IntPtr p);
  public static void Run(int parent, bool letters) {
    Process pet = null; if (parent != 0) try { pet = Process.GetProcessById(parent); } catch { return; }
    RealPixels(); WatchKeys(letters);
    int spotAt = -9; string was = ""; bool film = false; var names = new Dictionary<uint, string>();
    for (int n = 0; ; n++) {
      string kind = Input(); bool copied = Copied();
      if (copied || (kind == "type" && n - spotAt >= 3)) { // looks up the place a few times a second at most
        spotAt = n; int[] at = null; try { at = Spot(); } catch { }
        if (at != null) Say("spot", "\"x\":" + at[0] + ",\"y\":" + at[1] + ",\"exact\":" + (at[2] != 0 ? "true" : "false"));
      }
      if (copied || kind != "") Say("input", "\"kind\":\"" + (copied ? "copy" : kind) + "\"");
      if (n % 10 == 0) { // once a second
        var u = Use(); if (u[0] + u[1] + u[2] != 0) Say("use", "\"clicks\":" + u[0] + ",\"move\":" + u[1] + ",\"keys\":" + u[2]);
        bool v = Video(); if (v != film) { film = v; Say("video", "\"on\":" + (v ? "true" : "false")); }
        uint id; string title = Title(out id), name; if (!names.TryGetValue(id, out name)) { if (names.Count > 300) names.Clear(); names[id] = name = Name(id); }
        if (name + "|" + title != was) { was = name + "|" + title; Say("app", "\"app\":" + Text(name) + ",\"title\":" + Text(title)); }
      }
      if (n % 50 == 0 && pet != null && pet.HasExited) return;
      if (n == 50) { GC.Collect(); using (var me = Process.GetCurrentProcess()) EmptyWorkingSet(me.Handle); } // gives back what was only needed to get started
      Thread.Sleep(100);
    }
  }
}
'@
[DayWindows]::Run($Parent, [bool]$Letters)

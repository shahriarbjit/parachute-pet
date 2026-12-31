# Tells the pet when Microsoft Teams shows a notification: a Windows one, or Teams' own small pop-up.
# It passes on who it is from and whether it is a mention. The message text never leaves this script.
param([int]$Parent = 0, [string]$Match = '^MSTeams', [string]$PopupProcess = 'ms-teams', [int]$PopupId = 0, [string]$PopupClass = 'TeamsWebView', [string]$Day = '', [switch]$Letters)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Send-Line($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress)); [Console]::Out.Flush() }
# the day log can run along in this same program, in its own thread, which saves the memory of a second one
$dayJob = $null
if ($Day) {
  $space = [runspacefactory]::CreateRunspace(); $space.ApartmentState = 'STA'; $space.ThreadOptions = 'ReuseThread'; $space.Open()
  $dayJob = [powershell]::Create(); $dayJob.Runspace = $space
  $null = $dayJob.AddScript([IO.File]::ReadAllText($Day)).AddParameter('Parent', $Parent).AddParameter('Letters', [bool]$Letters); $null = $dayJob.BeginInvoke()
}
# "<name> mentioned you", or mentioned the channel, team, tag or everyone you belong to
$mentionWords = '\bmentioned\s+(you|everyone|this|the|your|a tag|channel|team|chat)\b'

# ---------- way 1: Windows notifications ----------
$listener = $null; $access = 'Unavailable'
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.UI.Notifications.Management.UserNotificationListener, Windows.UI.Notifications.Management, ContentType = WindowsRuntime]
  $null = [Windows.UI.Notifications.UserNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0].MakeGenericMethod([System.Collections.Generic.IReadOnlyList[Windows.UI.Notifications.UserNotification]])
  $listener = [Windows.UI.Notifications.Management.UserNotificationListener]::Current
  $access = "$($listener.GetAccessStatus())"
} catch { $listener = $null }

# the words of the last few pop-ups, only in memory, to find the right chat when you press Open
$kept = [ordered]@{}
function Save-Texts($id, $texts) { $script:kept[$id] = @($texts); while ($script:kept.Count -gt 20) { $script:kept.RemoveAt(0) } }

$seen = @{}; $first = $true
function Read-WindowsNotifications {
  $task = $asTask.Invoke($null, @($listener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)))
  if (-not $task.Wait(5000)) { return }
  $now = @{}
  foreach ($n in $task.Result) {
    $app = ''; try { $app = $n.AppInfo.AppUserModelId } catch { }
    if ($app -notmatch $Match) { continue }
    $now[$n.Id] = $true
    if ($script:seen[$n.Id] -or $script:first) { continue }
    $from = ''; $mention = $false; $texts = @()
    try {
      $texts = @($n.Notification.Visual.GetBinding([Windows.UI.Notifications.KnownNotificationBindings]::ToastGeneric).GetTextElements() | ForEach-Object { $_.Text })
      $from = $texts[0]; $mention = [bool]($texts | Where-Object { $_ -match $mentionWords })
    } catch { }
    Save-Texts "w$($n.Id)" $texts
    Send-Line @{ type = 'message'; id = "w$($n.Id)"; from = "$from"; mention = $mention }
  }
  foreach ($id in @($script:seen.Keys)) { if (-not $now[$id]) { Send-Line @{ type = 'gone'; id = "w$id" } } } # read or cleared
  $script:seen = $now; $script:first = $false
}

# ---------- way 2: the pop-up window of Teams itself ----------
$popups = $false
try {
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  Add-Type @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class TeamsWindows {
  delegate bool CB(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] struct R { public int L, T, Rt, B; }
  [DllImport("user32.dll")] static extern bool EnumWindows(CB c, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  // small, always-on-top tool windows that are on screen now
  public static List<IntPtr> Popups(HashSet<uint> ids, string cls) {
    var found = new List<IntPtr>();
    EnumWindows((h, l) => {
      uint p; GetWindowThreadProcessId(h, out p);
      if (!ids.Contains(p) || !IsWindowVisible(h)) return true;
      int ex = GetWindowLong(h, -20); if ((ex & 0x88) != 0x88) return true;
      var s = new StringBuilder(200); GetClassName(h, s, 200); R r; GetWindowRect(h, out r);
      if (s.ToString().StartsWith(cls) && r.Rt - r.L > 100 && r.Rt - r.L < 900 && r.B - r.T > 40 && r.B - r.T < 700) found.Add(h);
      return true;
    }, IntPtr.Zero);
    return found;
  }
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
  public static bool LeftPressed() { return (GetAsyncKeyState(1) & 0x8001) != 0; } // the mouse button only, since the last look
  public static bool InFront(HashSet<uint> ids) { uint p; GetWindowThreadProcessId(GetForegroundWindow(), out p); return ids.Contains(p); }
}
'@
  $popups = $true
} catch { }
$named = [Windows.Automation.Condition]::TrueCondition
function Get-PopupTexts($window) {
  $texts = @()
  foreach ($e in [Windows.Automation.AutomationElement]::FromHandle($window).FindAll('Descendants', $named)) {
    try { $n = "$($e.Current.Name)".Trim(); if ($n -and $texts -notcontains $n) { $texts += $n } } catch { }
  }
  $texts
}
$looks = 0; $teams = @(); $told = @{}; $tries = @{}; $count = 0; $wasFront = $false
$chrome = '^(microsoft teams|teams|close|dismiss|reply|send|more options|settings|notification|.*web content.*)$'
function Read-Popups {
  $ids = New-Object 'System.Collections.Generic.HashSet[uint32]'
  if ($PopupId) { $null = $ids.Add([uint32]$PopupId) } else {
    if ($script:looks++ % 8 -eq 0) { $script:teams = @([Diagnostics.Process]::GetProcessesByName($PopupProcess) | ForEach-Object { [uint32]$_.Id; $_.Dispose() }) } # every three seconds: this is the costly part
    foreach ($id in $script:teams) { $null = $ids.Add($id) }
  }
  if (-not $ids.Count) { return }
  $front = [TeamsWindows]::InFront($ids)
  if ($front -and -not $script:wasFront) { Send-Line @{ type = 'opened' } } # you went to Teams yourself
  $script:wasFront = $front
  $shown = [TeamsWindows]::Popups($ids, $PopupClass)
  foreach ($h in @($script:told.Keys)) { if ($shown -notcontains $h) { $script:told.Remove($h); $script:tries.Remove($h) } }
  foreach ($h in $shown) {
    if (-not $script:told.ContainsKey($h)) { $script:told[$h] = @(); $script:tries[$h] = 0 }
    $texts = @(Get-PopupTexts $h | Where-Object { $_ -notmatch $chrome })
    $script:tries[$h]++
    if (-not $texts.Count) { # the first look only wakes up Teams' accessibility support, so try again
      if ($script:tries[$h] -eq 12) { Send-Line @{ type = 'popup'; texts = 0; mention = $false } }
      continue
    }
    $key = $texts -join "`n"
    if ($script:told[$h] -contains $key) { continue }
    $mine = $texts | Where-Object { $_ -match $mentionWords } | Sort-Object Length | Select-Object -First 1
    if (-not $mine -and $script:tries[$h] -lt 3) { continue } # it may still be filling in
    $new = -not ($script:told[$h] | Where-Object { $key.StartsWith($_) -or $_.StartsWith($key) }) # same message, only more of it?
    $script:told[$h] += $key
    if (-not $new -and -not $mine) { continue }
    $script:count++
    $from = if ($mine) { $mine } else { $texts[0] }
    Send-Line @{ type = 'popup'; texts = $texts.Count; mention = [bool]$mine; lengths = (($texts | ForEach-Object { $_.Length }) -join ',') }
    Save-Texts "p$($script:count)" $texts
    Send-Line @{ type = 'message'; id = "p$($script:count)"; from = $from.Substring(0, [Math]::Min(120, $from.Length)); mention = [bool]$mine }
  }
}

# ---------- Open: go to the chat the mention came from ----------
# "Unread message Group chat Project X Has pinned messages" -> name, group or not, and whether a mention is waiting
function Read-ChatItem([string]$label) {
  if ($label -notmatch '^(?<u>Unread messages? )?(?<k>Group chat|Meeting chat|Chat) (?<n>.+)$') { return $null }
  $o = @{ unread = [bool]$Matches['u']; group = $Matches['k'] -ne 'Chat'; name = $Matches['n']; mention = $false }
  if ($o.name -match '\(You\)') { return $null }
  $tail = '\s+(Has pinned messages?|Muted|Pinned|Draft|(Everyone |\d+ |Personal |You )?(\S+ )?mentions?( you)?|Available|Away|Busy|Offline|Do not disturb|Be right back|Appear away|Out of office|In a (call|meeting)|Presenting|Focusing|Status unknown)[.,]?$'
  while ($o.name -match $tail) { if ($Matches[0] -match 'mention') { $o.mention = $true }; $o.name = $o.name.Substring(0, $o.name.Length - $Matches[0].Length) }
  $o.name = $o.name.Trim(); $o
}
# which chat in the list belongs to these words? -1 when it is not clear
function Find-Chat($labels, $texts) {
  $best = -1; $top = 0; $tie = $false; $waiting = @(); $labels = @($labels)
  for ($i = 0; $i -lt $labels.Count; $i++) {
    $c = Read-ChatItem $labels[$i]; if (-not $c -or $c.name.Length -lt 2) { continue }
    if ($c.unread -and $c.mention) { $waiting += $i }
    $name = $c.name.TrimEnd([char]0x2026, '.', ' '); $score = 0
    foreach ($t in $texts) {
      if ($t -eq $c.name) { $score = [Math]::Max($score, 1000) }
      elseif ($t -match ('(?<![\p{L}\p{N}])' + [regex]::Escape($name) + '(?![\p{L}\p{N}])')) { $score = [Math]::Max($score, 500 + $name.Length) }
    }
    if (-not $score) { continue }
    if ($c.group) { $score += 5000 } # the sender's own name is always in the pop-up, so a group name says more
    if ($c.unread) { $score += 1500 }; if ($c.mention) { $score += 1500 }
    if ($score -gt $top) { $top = $score; $best = $i; $tie = $false } elseif ($score -eq $top) { $tie = $true }
  }
  if ($top -lt 5000 -and $waiting.Count -eq 1) { return $waiting[0] } # no group named, but just one chat has a mention waiting
  if ($tie) { return -1 }
  $best
}
function Open-Chat($id) {
  $texts = @($script:kept[$id]) | Where-Object { $_ }
  if (-not $texts) { return 'no words kept for this mention' }
  $item = New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::TreeItem)
  $button = New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
  $why = 'Teams window not found'; $pressed = $false; $until = (Get-Date).AddSeconds(9)
  while ((Get-Date) -lt $until) {
    $main = Get-Process $PopupProcess -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($main) {
      $root = [Windows.Automation.AutomationElement]::FromHandle($main.MainWindowHandle)
      $items = @($root.FindAll('Descendants', $item)); $labels = @($items | ForEach-Object { try { "$($_.Current.Name)" } catch { '' } })
      $chats = @($labels | Where-Object { Read-ChatItem $_ }).Count
      if ($chats) {
        $why = "no clear match among $chats chats"; $at = Find-Chat $labels $texts
        if ($at -ge 0) {
          $name = (Read-ChatItem $labels[$at]).name
          $items[$at].GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select()
          for ($n = 0; $n -lt 8; $n++) { Start-Sleep -Milliseconds 250; if ($root.Current.Name.Contains($name)) { return 'opened the chat' } }
          $why = 'chose the chat, but Teams did not switch'
        }
      } elseif (-not $pressed) { # Teams is on Calendar or another page
        $why = 'chat list not found'
        $go = $root.FindAll('Descendants', $button) | Where-Object { $_.Current.Name -match '^Chat\b' -and $_.Current.BoundingRectangle.Height -ge 45 } | Select-Object -First 1
        if ($go) { $pressed = $true; $p = $null; if ($go.TryGetCurrentPattern([Windows.Automation.InvokePattern]::Pattern, [ref]$p)) { $p.Invoke() } elseif ($go.TryGetCurrentPattern([Windows.Automation.TogglePattern]::Pattern, [ref]$p)) { $p.Toggle() } }
      }
    }
    Start-Sleep -Milliseconds 500
  }
  $why
}
$orders = New-Object System.IO.StreamReader([Console]::OpenStandardInput()); $order = $orders.ReadLineAsync()
function Read-Orders {
  if (-not $script:order -or -not $script:order.IsCompleted) { return }
  $line = $script:order.Result
  if ($null -eq $line) { $script:order = $null; return }
  $script:order = $orders.ReadLineAsync()
  if ($line -match '^open (\w+)$') { $r = try { Open-Chat $Matches[1] } catch { 'error: ' + $_.Exception.GetType().Name }; Send-Line @{ type = 'went'; result = "$r" } }
}

Send-Line @{ type = 'status'; access = $access; popups = $popups }
if (-not $listener -and -not $popups -and -not $dayJob) { exit 1 }
$held = $false
function Watch-Button { # looks ten times a second
  for ($n = 0; $n -lt 4; $n++) {
    if ($popups) { $left = [TeamsWindows]::LeftPressed(); if ($left -and -not $script:held) { Send-Line @{ type = 'left' } }; $script:held = $left }
    Start-Sleep -Milliseconds 100
  }
}
for ($i = 0; ; $i++) {
  if ($i % 12 -eq 0 -and $Parent -and -not (Get-Process -Id $Parent -ErrorAction SilentlyContinue)) { [Environment]::Exit(0) }
  if ($dayJob -and "$($dayJob.InvocationStateInfo.State)" -ne 'Running') { [Environment]::Exit(1) } # the pet starts both again
  if ($i -eq 25) { [GC]::Collect() } # what was only needed to get started
  if ($popups) { try { Read-Popups } catch { }; try { Read-Orders } catch { } }
  if ($listener -and $access -eq 'Allowed' -and $i % 4 -eq 0) { try { Read-WindowsNotifications } catch { } }
  Watch-Button
}

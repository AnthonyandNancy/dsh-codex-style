param(
  [Parameter(Mandatory = $true)][string]$DesktopExecutable,
  [Parameter(Mandatory = $true)][string]$TitleFile,
  [Parameter(Mandatory = $true)][string]$BodyFile,
  [string]$ProjectFile = ''
)

$ErrorActionPreference = 'Stop'

if (-not [IO.File]::Exists($DesktopExecutable)) { exit 3 }

$expected = [IO.Path]::GetFullPath($DesktopExecutable)
$programFolders = @(
  [Environment]::GetFolderPath([Environment+SpecialFolder]::Programs)
  [Environment]::GetFolderPath([Environment+SpecialFolder]::CommonPrograms)
)
$shortcuts = New-Object -ComObject WScript.Shell
$shell = New-Object -ComObject Shell.Application
$aumid = $null
foreach ($root in $programFolders) {
  if (-not $root -or -not [IO.Directory]::Exists($root)) { continue }
  foreach ($entry in (Get-ChildItem -LiteralPath $root -Filter '*.lnk' -File -Recurse -ErrorAction SilentlyContinue)) {
    try {
      $target = [Environment]::ExpandEnvironmentVariables($shortcuts.CreateShortcut($entry.FullName).TargetPath)
      if (-not $target -or -not [IO.Path]::IsPathRooted($target)) { continue }
      if (-not [String]::Equals([IO.Path]::GetFullPath($target), $expected, [StringComparison]::OrdinalIgnoreCase)) { continue }
      $folder = $shell.NameSpace($entry.DirectoryName)
      if ($null -eq $folder) { continue }
      $item = $folder.ParseName($entry.Name)
      if ($null -eq $item) { continue }
      $id = $item.ExtendedProperty('System.AppUserModel.ID')
      if ($id -is [string] -and -not [String]::IsNullOrWhiteSpace($id)) {
        $aumid = $id
        break
      }
    } catch {
      # An inaccessible shortcut does not establish identity.
      continue
    }
  }
  if ($aumid) { break }
}
if (-not $aumid) { exit 3 }

[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.UI.Notifications.ToastNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
$doc = New-Object Windows.Data.Xml.Dom.XmlDocument
$doc.LoadXml('<toast><visual><binding template="ToastGeneric"><text/><text/><text/></binding></visual></toast>')
$nodes = $doc.GetElementsByTagName('text')
$body = [IO.File]::ReadAllText($BodyFile, [Text.Encoding]::UTF8)
$project = if ($ProjectFile) { [IO.File]::ReadAllText($ProjectFile, [Text.Encoding]::UTF8) } else { '' }
[void]$nodes.Item(0).AppendChild($doc.CreateTextNode([IO.File]::ReadAllText($TitleFile, [Text.Encoding]::UTF8)))
if ($project) {
  [void]$nodes.Item(1).AppendChild($doc.CreateTextNode($project))
  if ($body) { [void]$nodes.Item(2).AppendChild($doc.CreateTextNode($body)) }
} elseif ($body) {
  [void]$nodes.Item(1).AppendChild($doc.CreateTextNode($body))
}
if (-not ($project -and $body)) {
  $unused = $nodes.Item(2)
  [void]$unused.ParentNode.RemoveChild($unused)
}
$toast = New-Object Windows.UI.Notifications.ToastNotification $doc
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($aumid).Show($toast)

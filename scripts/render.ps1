# 用 PowerPoint 把 pptx 渲染成逐页 PNG + 一张总览图 sheet.png
# powershell -NoProfile -ExecutionPolicy Bypass -File render.ps1 -InputFile deck.pptx [-OutFolder dir] [-WidthPX 1600] [-Cols 3]
param([Parameter(Mandatory = $true)][string]$InputFile, [string]$OutFolder = '', [int]$WidthPX = 1600, [int]$Cols = 3, [int]$TileW = 640)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8   # 中文路径输出不乱码
$InputFile = (Resolve-Path -LiteralPath $InputFile).Path
if (-not $OutFolder) {
  $OutFolder = Join-Path ([IO.Path]::GetDirectoryName($InputFile)) ('render-' + [IO.Path]::GetFileNameWithoutExtension($InputFile))
}
[IO.Directory]::CreateDirectory($OutFolder) | Out-Null
Get-ChildItem -LiteralPath $OutFolder -Filter '*.png' | Remove-Item -Force

$app = New-Object -ComObject PowerPoint.Application
$old = $app.AutomationSecurity
$app.AutomationSecurity = 3
try {
  $deck = $app.Presentations.Open($InputFile, -1, 0, 0)
  try {
    $h = [int]($WidthPX * $deck.PageSetup.SlideHeight / $deck.PageSetup.SlideWidth)
    foreach ($s in $deck.Slides) { $s.Export((Join-Path $OutFolder ('{0:D2}.png' -f $s.SlideIndex)), 'PNG', $WidthPX, $h) }
    $count = $deck.Slides.Count
  } finally { $deck.Close() }
} finally {
  $app.AutomationSecurity = $old
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app)
}

Add-Type -AssemblyName System.Drawing
$files = Get-ChildItem -LiteralPath $OutFolder -Filter '??.png' | Sort-Object Name
$tw = $TileW; $th = [int]($tw * 9 / 16); $gap = 14; $lab = 26
$rows = [math]::Ceiling($files.Count / $Cols)
$bmp = New-Object System.Drawing.Bitmap ([int]($Cols * ($tw + $gap) + $gap)), ([int]($rows * ($th + $lab + $gap) + $gap))
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = 'HighQualityBicubic'
$g.Clear([System.Drawing.Color]::FromArgb(222, 228, 225))
$font = New-Object System.Drawing.Font('Arial', 12)
$i = 0
foreach ($f in $files) {
  $x = $gap + ($i % $Cols) * ($tw + $gap); $y = $gap + [math]::Floor($i / $Cols) * ($th + $lab + $gap)
  $img = [System.Drawing.Image]::FromFile($f.FullName)
  $g.DrawImage($img, $x, $y, $tw, $th); $img.Dispose()
  $g.DrawString($f.BaseName, $font, [System.Drawing.Brushes]::Black, $x, $y + $th + 4)
  $i++
}
$sheet = Join-Path $OutFolder 'sheet.png'
$bmp.Save($sheet, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "Rendered $count slides -> $OutFolder (sheet.png)"

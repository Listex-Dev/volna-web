# Запуск Волны в режиме живой разработки (Vite HMR + Rust Debug + логи API в терминале)
$ErrorActionPreference = "Stop"
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"

$vite = Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run dev" -WorkingDirectory "$PSScriptRoot\frontend" -PassThru -NoNewWindow
Write-Host "Жду запуска Vite HMR (http://127.0.0.1:5173)..." -ForegroundColor Cyan

for ($i = 0; $i -lt 40; $i++) {
    try {
        $c = New-Object System.Net.Sockets.TcpClient
        $c.Connect("127.0.0.1", 5173)
        $c.Close()
        break
    } catch {
        Start-Sleep -Milliseconds 250
    }
}

try {
    Set-Location $PSScriptRoot
    cargo run
} finally {
    if ($vite -and -not $vite.HasExited) {
        Stop-Process -Id $vite.Id -Force -ErrorAction SilentlyContinue
    }
}

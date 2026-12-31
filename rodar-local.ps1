# Roda o monitor DFe localmente: checa os portais, abre issue se houver novidade
# e commita o estado. Chamado pelo Agendador de Tarefas (tarefa "DFe Monitor").
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$logDir = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir ("monitor-{0}.log" -f (Get-Date -Format 'yyyy-MM-dd'))
Start-Transcript -Path $log -Append | Out-Null

function Show-Aviso([string]$titulo, [string]$texto) {
    try {
        [void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
        $xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent('ToastText02')
        $nos = $xml.GetElementsByTagName('text')
        [void]$nos.Item(0).AppendChild($xml.CreateTextNode($titulo))
        [void]$nos.Item(1).AppendChild($xml.CreateTextNode($texto))
        $appId = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
        [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show([Windows.UI.Notifications.ToastNotification]::new($xml))
    }
    catch { Write-Warning "Aviso na tela falhou: $_" }
}

try {
    Remove-Item changes.md, body.md -ErrorAction SilentlyContinue

    node dfe-monitor.js check --out changes.md
    if ($LASTEXITCODE -ne 0) { throw "dfe-monitor.js saiu com codigo $LASTEXITCODE" }

    # A issue vem antes do commit do estado: se algo falhar, o proximo ciclo
    # avisa de novo em vez de perder a novidade.
    if (Test-Path changes.md) {
        gh label create dfe --color 1351b4 --description "Novidades dos portais DFe" --force | Out-Null
        $titulo = "DFe: novidades {0}" -f (Get-Date -Format 'dd/MM/yyyy HH:mm')
        # repositório e dono vêm do remote atual, então funciona em qualquer fork
        $repo = gh repo view --json nameWithOwner,owner | ConvertFrom-Json
        if (-not $repo) { throw "gh nao achou o repositorio (rode 'gh auth login' e confira o remote origin)" }
        $corpo = (Get-Content changes.md -Raw -Encoding utf8) + "`n`ncc @$($repo.owner.login)`n"
        Set-Content body.md $corpo -Encoding utf8
        gh issue create --repo $repo.nameWithOwner --title $titulo --body-file body.md --label dfe
        if ($LASTEXITCODE -ne 0) { throw "falha ao abrir issue" }

        # Copia local e aviso na tela: o GitHub nao manda e-mail de issue aberta pelo proprio dono.
        New-Item -ItemType Directory -Force novidades | Out-Null
        Copy-Item changes.md ("novidades\{0}.md" -f (Get-Date -Format 'yyyy-MM-dd_HHmm'))
        Show-Aviso 'DFe: novidades nos portais' 'Veja a issue no repositorio dfe-monitor ou a pasta novidades.'
    }

    git add state
    git diff --cached --quiet
    if ($LASTEXITCODE -ne 0) {
        git commit -m "chore: atualiza estado do monitor"
        git push
        if ($LASTEXITCODE -ne 0) { throw "falha no git push" }
    }
}
finally {
    Remove-Item changes.md, body.md -ErrorAction SilentlyContinue
    Stop-Transcript | Out-Null
}

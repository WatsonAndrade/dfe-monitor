<#
.SYNOPSIS
Cria (ou remove) a tarefa do Agendador do Windows que roda o monitor todo dia.

.EXAMPLE
.\agendar.ps1                 # todo dia às 08:15
.\agendar.ps1 -Hora 07:30     # outro horário
.\agendar.ps1 -Remover        # apaga a tarefa
#>
param(
    [ValidatePattern('^([01]\d|2[0-3]):[0-5]\d$')]
    [string]$Hora = '08:15',
    [string]$Nome = 'DFe Monitor',
    [switch]$Remover
)
$ErrorActionPreference = 'Stop'

if ($Remover) {
    Unregister-ScheduledTask -TaskName $Nome -Confirm:$false
    Write-Host "Tarefa '$Nome' removida."
    return
}

$script = Join-Path $PSScriptRoot 'rodar-local.ps1'
$argumentos = '-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $script

$acao = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argumentos -WorkingDirectory $PSScriptRoot
$gatilho = New-ScheduledTaskTrigger -Daily -At $Hora
# StartWhenAvailable: se o PC estava desligado na hora, roda assim que ligar
$config = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries

Register-ScheduledTask -TaskName $Nome -Action $acao -Trigger $gatilho -Settings $config `
    -Description 'Checa os portais DFe da SVRS e abre issue se houver novidade' -Force | Out-Null

$proxima = (Get-ScheduledTaskInfo -TaskName $Nome).NextRunTime
Write-Host "Tarefa '$Nome' criada. Próxima execução: $proxima"

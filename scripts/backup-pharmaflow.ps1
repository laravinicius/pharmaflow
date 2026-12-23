# Na primeira execução, use -Configurar na conta Windows que executará a tarefa.
[CmdletBinding()]
param(
    [switch]$Configurar,
    [string]$PastaBackup = 'C:\Users\farmacia\Documents\bkp_pharma',
    [string]$Servidor = '127.0.0.1',
    [ValidateRange(1, 65535)]
    [int]$Porta = 3306,
    [ValidatePattern('^(?:[01][0-9]|2[0-3]):[0-5][0-9]$')]
    [string]$Horario = '02:00',
    [string]$ExecutavelDump
)

$ErrorActionPreference = 'Stop'
$pastaConfiguracao = Join-Path $env:LOCALAPPDATA 'PharmaFlow\Backup'
$arquivoConfiguracao = Join-Path $pastaConfiguracao 'conexao.xml'
$arquivoLog = Join-Path $pastaConfiguracao 'ultimo-backup.log'
$usuarioWindows = [Security.Principal.WindowsIdentity]::GetCurrent()
$codificacao = [Text.UTF8Encoding]::new($false)

function Get-ExecutavelDump {
    if ($ExecutavelDump) {
        return (Get-Item -LiteralPath $ExecutavelDump).FullName
    }

    $comando = Get-Command mariadb-dump.exe -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if ($comando) {
        return $comando.Source
    }

    $clienteDBeaver = Join-Path $env:APPDATA 'DBeaverData\drivers\clients\mariadb\win\mariadb-dump.exe'
    if (Test-Path -LiteralPath $clienteDBeaver -PathType Leaf) {
        return $clienteDBeaver
    }

    $instalado = Get-Item -Path (Join-Path $env:ProgramFiles 'MariaDB*\bin\mariadb-dump.exe') -ErrorAction SilentlyContinue |
        Sort-Object -Property { $_.VersionInfo.ProductMajorPart }, { $_.VersionInfo.ProductMinorPart } -Descending |
        Select-Object -First 1
    if ($instalado) {
        return $instalado.FullName
    }

    throw 'Instale o cliente MariaDB ou informe o caminho de mariadb-dump.exe com -ExecutavelDump.'
}

function ConvertTo-OpcaoMariaDB([string]$Valor) {
    return '"' + $Valor.Replace('\', '\\').Replace('"', '\"').Replace([string][char]13, '\r').Replace([string][char]10, '\n') + '"'
}

function Invoke-Backup($Conexao, [string]$Executavel, [string]$Destino) {
    [void][IO.Directory]::CreateDirectory($Destino)
    $arquivoBloqueio = Join-Path $Destino 'pharmaflow-backup.lock'
    $bloqueio = [IO.File]::Open($arquivoBloqueio, 'OpenOrCreate', 'ReadWrite', 'None')
    $arquivoOpcoes = Join-Path $pastaConfiguracao ('mariadb-' + [Guid]::NewGuid().ToString('N') + '.cnf')
    $data = [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fffffff', [Globalization.CultureInfo]::InvariantCulture)
    $arquivoFinal = Join-Path $Destino "pharmaflow-$data.sql"
    $arquivoParcial = "$arquivoFinal.partial"

    try {
        [void](New-Item -Path $arquivoOpcoes -ItemType File)
        $acl = [Security.AccessControl.FileSecurity]::new()
        $acl.SetAccessRuleProtection($true, $false)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($usuarioWindows.User, 'FullControl', 'Allow'))
        Set-Acl -LiteralPath $arquivoOpcoes -AclObject $acl
        [IO.File]::WriteAllLines($arquivoOpcoes, [string[]]@(
            '[client]'
            'protocol=tcp'
            ('host=' + (ConvertTo-OpcaoMariaDB $Conexao.Servidor))
            ('port=' + $Conexao.Porta)
            ('user=' + (ConvertTo-OpcaoMariaDB $Conexao.Credencial.UserName))
            ('password=' + (ConvertTo-OpcaoMariaDB $Conexao.Credencial.GetNetworkCredential().Password))
        ), $codificacao)

        $opcoesDump = @(
            "--defaults-file=$arquivoOpcoes"
            '--single-transaction', '--skip-lock-tables', '--quick'
            '--routines', '--events', '--triggers', '--hex-blob'
            '--default-character-set=utf8mb4'
            "--result-file=$arquivoParcial"
            '--databases', 'pharmaflow'
        )
        & $Executavel @opcoesDump | Out-Host
        if ($LASTEXITCODE -ne 0) {
            throw "mariadb-dump falhou com código $LASTEXITCODE."
        }
        if (!(Test-Path -LiteralPath $arquivoParcial -PathType Leaf) -or
            (Get-Item -LiteralPath $arquivoParcial).Length -eq 0) {
            throw 'O MariaDB não gerou um arquivo de backup com conteúdo.'
        }

        [IO.File]::Move($arquivoParcial, $arquivoFinal)
        Get-ChildItem -LiteralPath $Destino -File -Filter 'pharmaflow-*.sql' |
            Where-Object { $_.Name -cmatch '^pharmaflow-[0-9]{8}-[0-9]{6}-[0-9]{7}\.sql$' } |
            Sort-Object Name -Descending |
            Select-Object -Skip 3 |
            ForEach-Object { Remove-Item -LiteralPath $_.FullName }

        return $arquivoFinal
    }
    finally {
        try {
            foreach ($arquivo in @($arquivoOpcoes, $arquivoParcial)) {
                if (Test-Path -LiteralPath $arquivo -PathType Leaf) {
                    Remove-Item -LiteralPath $arquivo
                }
            }
        }
        finally {
            $bloqueio.Dispose()
        }
    }
}

try {
    $executavel = Get-ExecutavelDump
    $destino = [IO.Path]::GetFullPath($PastaBackup)
    [void][IO.Directory]::CreateDirectory($pastaConfiguracao)

    if ($Configurar) {
        $credencial = Get-Credential -Message 'Informe o usuário e a senha do MariaDB para o backup.'
        if (!$credencial) { throw 'Configuração do backup cancelada.' }
        $conexao = [pscustomobject]@{ Servidor = $Servidor; Porta = $Porta; Credencial = $credencial }
    }
    else {
        if (!(Test-Path -LiteralPath $arquivoConfiguracao -PathType Leaf)) {
            throw 'Execute primeiro com -Configurar na conta Windows da tarefa.'
        }
        $conexao = Import-Clixml -LiteralPath $arquivoConfiguracao
    }

    $backup = Invoke-Backup $conexao $executavel $destino
    $mensagem = "Backup concluído em $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss'). Arquivo $backup"
    [IO.File]::WriteAllText($arquivoLog, $mensagem, $codificacao)
    Write-Output $mensagem

    if ($Configurar) {
        # Export-Clixml protege a senha com DPAPI na conta Windows atual.
        $conexao | Export-Clixml -LiteralPath $arquivoConfiguracao

        $credencialWindows = Get-Credential -Message 'Informe a senha da conta Windows para rodar a tarefa com a sessão fechada.' -UserName $usuarioWindows.Name
        if (!$credencialWindows -or $credencialWindows.UserName -ne $usuarioWindows.Name) {
            throw "Informe a senha da conta Windows atual ($($usuarioWindows.Name)) para agendar."
        }

        $windowsPowerShell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
        $argumentos = '-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "{0}" -PastaBackup "{1}" -ExecutavelDump "{2}"' -f
            $PSCommandPath, ($destino -replace '(\\+)$', '$1$1'), $executavel
        $hora = [DateTime]::ParseExact($Horario, 'HH:mm', [Globalization.CultureInfo]::InvariantCulture)
        $tarefa = @{
            TaskName = 'PharmaFlow - Backup diário'
            Action = New-ScheduledTaskAction -Execute $windowsPowerShell -Argument $argumentos
            Trigger = New-ScheduledTaskTrigger -Daily -At $hora
            Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew
            User = $usuarioWindows.Name
            Password = $credencialWindows.GetNetworkCredential().Password
            Force = $true
        }
        Register-ScheduledTask @tarefa | Out-Null
        Write-Output "Tarefa diária agendada às $Horario."
    }
}
catch {
    if (Test-Path -LiteralPath $pastaConfiguracao -PathType Container) {
        [IO.File]::WriteAllText($arquivoLog, "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $($_.Exception.Message)", $codificacao)
    }
    throw
}

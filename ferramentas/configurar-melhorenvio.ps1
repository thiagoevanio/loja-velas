# Janela para guardar o token do Melhor Envio no cofre do Firebase.
# Aberta pelo arquivo configurar-melhorenvio.bat.
param([string]$Teste = '')

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$Projeto = 'loja-velas-3929'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Testar-Token([string]$v) { return $v -match '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' }

$fonte = New-Object System.Drawing.Font('Segoe UI', 10)
$form = New-Object System.Windows.Forms.Form
$form.Text = 'Token do Melhor Envio'
$form.ClientSize = New-Object System.Drawing.Size(620, 400)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::White
$form.Font = $fonte

function Rotulo($texto, $y, $h, $f) {
  $l = New-Object System.Windows.Forms.Label
  $l.Text = $texto; $l.Location = New-Object System.Drawing.Point(24, $y); $l.Size = New-Object System.Drawing.Size(572, $h)
  if ($f) { $l.Font = $f }
  $form.Controls.Add($l); return $l
}
$null = Rotulo 'Token do Melhor Envio' 18 32 (New-Object System.Drawing.Font('Segoe UI', 15, [System.Drawing.FontStyle]::Bold))
$ajuda = Rotulo "No Melhor Envio: Integrações > Permissões de acesso > Gerar novo token.`r`nMarque pelo menos 'Cotação de fretes', gere e copie o token (é um texto bem comprido que começa com eyJ)." 60 60 $null
$ajuda.ForeColor = [System.Drawing.Color]::FromArgb(90, 90, 90)

$caixa = New-Object System.Windows.Forms.TextBox
$caixa.Location = New-Object System.Drawing.Point(24, 130)
$caixa.Size = New-Object System.Drawing.Size(572, 90)
$caixa.Multiline = $true
$caixa.ScrollBars = 'Vertical'
$caixa.Font = New-Object System.Drawing.Font('Consolas', 9)
$form.Controls.Add($caixa)

$btnColar = New-Object System.Windows.Forms.Button
$btnColar.Text = 'Colar'; $btnColar.Location = New-Object System.Drawing.Point(24, 228); $btnColar.Size = New-Object System.Drawing.Size(100, 34)
$form.Controls.Add($btnColar)
$btnLimpar = New-Object System.Windows.Forms.Button
$btnLimpar.Text = 'Limpar'; $btnLimpar.Location = New-Object System.Drawing.Point(132, 228); $btnLimpar.Size = New-Object System.Drawing.Size(100, 34)
$form.Controls.Add($btnLimpar)

$status = Rotulo '' 272 50 $null

$btnSalvar = New-Object System.Windows.Forms.Button
$btnSalvar.Text = 'Salvar token'
$btnSalvar.Location = New-Object System.Drawing.Point(416, 336); $btnSalvar.Size = New-Object System.Drawing.Size(180, 42)
$btnSalvar.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
$btnSalvar.BackColor = [System.Drawing.Color]::FromArgb(17, 17, 17); $btnSalvar.ForeColor = [System.Drawing.Color]::White; $btnSalvar.FlatStyle = 'Flat'
$btnSalvar.Enabled = $false
$form.Controls.Add($btnSalvar)

function Validar {
  $v = ($caixa.Text -replace '\s', '')
  if ($v -eq '') { $status.Text = ''; $btnSalvar.Enabled = $false; return }
  $ok = Testar-Token $v
  if ($ok) { $msg = 'Certo! O token está no formato esperado.' }
  elseif (([regex]::Matches($v, 'eyJ')).Count -gt 2) { $msg = 'Parece que o token foi colado mais de uma vez. Clique em Limpar e cole só uma vez.' }
  else { $msg = 'Não parece um token do Melhor Envio. Ele começa com eyJ e tem duas partes separadas por pontos.' }
  $status.Text = $msg
  $status.ForeColor = if ($ok) { [System.Drawing.Color]::FromArgb(30, 120, 60) } else { [System.Drawing.Color]::FromArgb(192, 57, 43) }
  $btnSalvar.Enabled = $ok
}
$caixa.Add_TextChanged({ Validar })
$btnColar.Add_Click({ $caixa.Text = ([System.Windows.Forms.Clipboard]::GetText()).Trim() })
$btnLimpar.Add_Click({ $caixa.Text = ''; $caixa.Focus() })
$btnSalvar.Add_Click({ if ($btnSalvar.Enabled) { $form.DialogResult = [System.Windows.Forms.DialogResult]::OK; $form.Close() } })

if ($Teste) {
  $form.Add_Shown({
    $caixa.Text = 'abc'; Write-Host ('errado: ' + $status.Text)
    $caixa.Text = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'; Write-Host ('certo: ' + $status.Text + ' | botao=' + $btnSalvar.Enabled)
    $form.Close()
  })
  [void]$form.ShowDialog()
  return
}

if ($form.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { Write-Host 'Cancelado. Nada foi alterado.'; return }
$token = ($caixa.Text -replace '\s', '')

$arq = [System.IO.Path]::GetTempFileName()
try {
  [System.IO.File]::WriteAllText($arq, $token, (New-Object System.Text.UTF8Encoding($false)))
  Write-Host 'Guardando o token...' -ForegroundColor Cyan
  & npx.cmd firebase functions:secrets:set ME_TOKEN --data-file $arq --project $Projeto --non-interactive | Out-Host
  $ok = ($LASTEXITCODE -eq 0)
} finally {
  Remove-Item $arq -Force -ErrorAction SilentlyContinue
  $token = ''
}
if (-not $ok) {
  [System.Windows.Forms.MessageBox]::Show('Não foi possível guardar o token. Veja a janela preta e avise o Claude.', 'Melhor Envio', 'OK', 'Error') | Out-Null
  return
}

Write-Host 'Atualizando o servidor (leva uns 2 minutos)...' -ForegroundColor Cyan
& npx.cmd firebase deploy --only functions --project $Projeto --force | Out-Host
if ($LASTEXITCODE -eq 0) {
  [System.Windows.Forms.MessageBox]::Show('Pronto! O frete pelo CEP já está ligado. Confira em Painel > Frete > Testar.', 'Melhor Envio', 'OK', 'Information') | Out-Null
} else {
  [System.Windows.Forms.MessageBox]::Show('O token foi guardado, mas a atualização do servidor falhou. Avise o Claude.', 'Melhor Envio', 'OK', 'Warning') | Out-Null
}

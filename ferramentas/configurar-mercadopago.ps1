# Janela para guardar as chaves do Mercado Pago no cofre do Firebase.
# Aberta pelo arquivo configurar-mercadopago.bat.
param([string]$Teste = '')

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$Projeto = 'loja-velas-3929'
$Raiz = Split-Path -Parent $PSScriptRoot
Set-Location $Raiz

function Testar-Token([string]$v) { return $v -match '^(APP_USR|TEST)-\d+-\d+-[0-9a-f]+-\d+$' }
function Testar-Assinatura([string]$v) { return $v -match '^[0-9a-f]{64}$' }

# ---------------- janela ----------------
$fonte = New-Object System.Drawing.Font('Segoe UI', 10)
$fonteTitulo = New-Object System.Drawing.Font('Segoe UI', 15, [System.Drawing.FontStyle]::Bold)
$fonteNegrito = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)

$form = New-Object System.Windows.Forms.Form
$form.Text = 'Chaves do Mercado Pago'
$form.ClientSize = New-Object System.Drawing.Size(620, 470)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::White
$form.Font = $fonte

function Rotulo($texto, $x, $y, $w, $h, $f) {
  $l = New-Object System.Windows.Forms.Label
  $l.Text = $texto; $l.Location = New-Object System.Drawing.Point($x, $y); $l.Size = New-Object System.Drawing.Size($w, $h)
  if ($f) { $l.Font = $f }
  $form.Controls.Add($l); return $l
}

$null = Rotulo 'Chaves do Mercado Pago' 24 18 560 32 $fonteTitulo
$passo = Rotulo 'Passo 1 de 2' 24 58 560 22 $fonteNegrito
$passo.ForeColor = [System.Drawing.Color]::FromArgb(255, 90, 31)
$titulo = Rotulo '' 24 84 572 24 $fonteNegrito
$ajuda = Rotulo '' 24 110 572 66 $null
$ajuda.ForeColor = [System.Drawing.Color]::FromArgb(90, 90, 90)

$caixa = New-Object System.Windows.Forms.TextBox
$caixa.Location = New-Object System.Drawing.Point(24, 184)
$caixa.Size = New-Object System.Drawing.Size(572, 30)
$caixa.Font = New-Object System.Drawing.Font('Consolas', 11)
$form.Controls.Add($caixa)

$btnColar = New-Object System.Windows.Forms.Button
$btnColar.Text = 'Colar'
$btnColar.Location = New-Object System.Drawing.Point(24, 222)
$btnColar.Size = New-Object System.Drawing.Size(100, 34)
$form.Controls.Add($btnColar)

$btnLimpar = New-Object System.Windows.Forms.Button
$btnLimpar.Text = 'Limpar'
$btnLimpar.Location = New-Object System.Drawing.Point(132, 222)
$btnLimpar.Size = New-Object System.Drawing.Size(100, 34)
$form.Controls.Add($btnLimpar)

$status = Rotulo '' 24 268 572 70 $null

$btnVoltar = New-Object System.Windows.Forms.Button
$btnVoltar.Text = 'Voltar'
$btnVoltar.Location = New-Object System.Drawing.Point(24, 400)
$btnVoltar.Size = New-Object System.Drawing.Size(120, 42)
$btnVoltar.Enabled = $false
$form.Controls.Add($btnVoltar)

$btnAvancar = New-Object System.Windows.Forms.Button
$btnAvancar.Text = 'Continuar  >'
$btnAvancar.Location = New-Object System.Drawing.Point(416, 400)
$btnAvancar.Size = New-Object System.Drawing.Size(180, 42)
$btnAvancar.Font = $fonteNegrito
$btnAvancar.BackColor = [System.Drawing.Color]::FromArgb(17, 17, 17)
$btnAvancar.ForeColor = [System.Drawing.Color]::White
$btnAvancar.FlatStyle = 'Flat'
$btnAvancar.Enabled = $false
$form.Controls.Add($btnAvancar)
$form.AcceptButton = $btnAvancar

# ---------------- passos ----------------
$script:etapa = 1
$script:token = ''
$script:assinatura = ''

function Mostrar-Etapa {
  if ($script:etapa -eq 1) {
    $passo.Text = 'Passo 1 de 2'
    $titulo.Text = 'Cole o Access Token'
    $ajuda.Text = "No Mercado Pago: sua aplicação > Início > Credenciais de teste > Access Token (botão de copiar).`r`nEle começa com APP_USR- e é bem comprido."
    $caixa.Text = $script:token
    $btnVoltar.Enabled = $false
    $btnAvancar.Text = 'Continuar  >'
  } else {
    $passo.Text = 'Passo 2 de 2'
    $titulo.Text = 'Cole a Assinatura secreta'
    $ajuda.Text = "No Mercado Pago: sua aplicação > Configuração de webhooks > Assinatura secreta (clique no olhinho e copie).`r`nSão 64 letras e números."
    $caixa.Text = $script:assinatura
    $btnVoltar.Enabled = $true
    $btnAvancar.Text = 'Salvar chaves'
  }
  Validar
  $caixa.Focus()
}

function Validar {
  $v = $caixa.Text.Trim()
  if ($v -eq '') {
    $status.Text = ''
    $btnAvancar.Enabled = $false
    return
  }
  if ($script:etapa -eq 1) {
    $ok = Testar-Token $v
    $vezes = ([regex]::Matches($v, 'APP_USR-|TEST-')).Count
    if ($ok) { $msg = 'Certo! O Access Token está no formato esperado.' }
    elseif ($vezes -gt 1) { $msg = 'Parece que a chave foi colada mais de uma vez. Clique em Limpar e cole só uma vez.' }
    elseif ($v -match '^APP_USR-[0-9a-f]{8}-[0-9a-f]{4}-') { $msg = 'Isso é a Public Key. Precisamos do Access Token (o de baixo, com o olhinho).' }
    elseif (Testar-Assinatura $v) { $msg = 'Isso parece a Assinatura secreta. Ela vai no passo 2. Aqui é o Access Token.' }
    else { $msg = 'Não parece um Access Token. Confira se copiou o campo certo.' }
  } else {
    $ok = Testar-Assinatura $v
    if ($ok) { $msg = 'Certo! A assinatura está no formato esperado.' }
    elseif ($v.Length -gt 64 -and $v -match '^[0-9a-f]+$') { $msg = 'Parece que foi colada mais de uma vez. Clique em Limpar e cole só uma vez.' }
    elseif ($v -match '^(APP_USR|TEST)-') { $msg = 'Isso é uma credencial (Access Token / Public Key). Aqui vai a Assinatura secreta do webhook.' }
    else { $msg = 'Não parece a Assinatura secreta. Confira se copiou o campo certo.' }
  }
  $status.Text = $msg
  $status.ForeColor = if ($ok) { [System.Drawing.Color]::FromArgb(30, 120, 60) } else { [System.Drawing.Color]::FromArgb(192, 57, 43) }
  $btnAvancar.Enabled = $ok
}

$caixa.Add_TextChanged({ Validar })
$btnLimpar.Add_Click({ $caixa.Text = ''; $caixa.Focus() })
$btnColar.Add_Click({ $caixa.Text = ([System.Windows.Forms.Clipboard]::GetText()).Trim(); $caixa.SelectionStart = $caixa.Text.Length })
$btnVoltar.Add_Click({ $script:assinatura = $caixa.Text.Trim(); $script:etapa = 1; Mostrar-Etapa })
$btnAvancar.Add_Click({
  if (-not $btnAvancar.Enabled) { return }
  if ($script:etapa -eq 1) {
    $script:token = $caixa.Text.Trim(); $script:etapa = 2; Mostrar-Etapa
  } else {
    $script:assinatura = $caixa.Text.Trim()
    $form.DialogResult = [System.Windows.Forms.DialogResult]::OK
    $form.Close()
  }
})

# Modo de teste automático (usado só para conferir a janela): abre e fecha sozinha.
if ($Teste) {
  $form.Add_Shown({
    $caixa.Text = 'APP_USR-123-456-abc-789APP_USR-123-456-abc-789'; Write-Host ('dupla: ' + $status.Text)
    $caixa.Text = 'APP_USR-123-456-abc-789'; Write-Host ('certa: ' + $status.Text + ' | botao=' + $btnAvancar.Enabled)
    $form.Close()
  })
  [void]$form.ShowDialog()
  return
}

Mostrar-Etapa
$resultado = $form.ShowDialog()
if ($resultado -ne [System.Windows.Forms.DialogResult]::OK) {
  Write-Host 'Cancelado. Nada foi alterado.'
  return
}

# ---------------- salvar no Firebase ----------------
function Salvar-Segredo([string]$nome, [string]$valor) {
  $arq = [System.IO.Path]::GetTempFileName()
  try {
    [System.IO.File]::WriteAllText($arq, $valor, (New-Object System.Text.UTF8Encoding($false)))
    & npx.cmd firebase functions:secrets:set $nome --data-file $arq --project $Projeto --non-interactive | Out-Host
    return ($LASTEXITCODE -eq 0)
  } finally {
    Remove-Item $arq -Force -ErrorAction SilentlyContinue
  }
}

Write-Host ''
Write-Host 'Guardando o Access Token...' -ForegroundColor Cyan
$ok1 = Salvar-Segredo 'MP_ACCESS_TOKEN' $script:token
Write-Host 'Guardando a Assinatura secreta...' -ForegroundColor Cyan
$ok2 = Salvar-Segredo 'MP_WEBHOOK_SECRET' $script:assinatura
$script:token = ''; $script:assinatura = ''

if (-not ($ok1 -and $ok2)) {
  [System.Windows.Forms.MessageBox]::Show('Não foi possível guardar as chaves. Veja a mensagem na janela preta e avise o Claude.', 'Chaves do Mercado Pago', 'OK', 'Error') | Out-Null
  return
}

Write-Host ''
Write-Host 'Atualizando o servidor de pagamentos (leva uns 2 minutos)...' -ForegroundColor Cyan
& npx.cmd firebase deploy --only functions --project $Projeto --force | Out-Host
if ($LASTEXITCODE -eq 0) {
  [System.Windows.Forms.MessageBox]::Show('Pronto! As chaves foram guardadas e o servidor de pagamentos foi atualizado.', 'Chaves do Mercado Pago', 'OK', 'Information') | Out-Null
} else {
  [System.Windows.Forms.MessageBox]::Show('As chaves foram guardadas, mas a atualização do servidor falhou. Avise o Claude.', 'Chaves do Mercado Pago', 'OK', 'Warning') | Out-Null
}

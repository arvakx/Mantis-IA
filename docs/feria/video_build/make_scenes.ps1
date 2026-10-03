Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
$assets = Join-Path $root 'docs\feria\video_assets'
$graphs = Join-Path $root 'docs\feria\graficas'
$public = Join-Path $root 'public'
$out = Join-Path $PSScriptRoot 'scenes'
New-Item -ItemType Directory -Force -Path $out | Out-Null

$W = 1920
$H = 1080
$fontRegular = 'Segoe UI'
$fontBold = 'Segoe UI Semibold'
$navy = [System.Drawing.Color]::FromArgb(10, 26, 56)
$navy2 = [System.Drawing.Color]::FromArgb(17, 49, 91)
$ink = [System.Drawing.Color]::FromArgb(239, 246, 255)
$muted = [System.Drawing.Color]::FromArgb(177, 195, 220)
$green = [System.Drawing.Color]::FromArgb(121, 242, 134)
$teal = [System.Drawing.Color]::FromArgb(60, 217, 190)
$violet = [System.Drawing.Color]::FromArgb(116, 83, 255)
$amber = [System.Drawing.Color]::FromArgb(255, 194, 87)

function New-RoundPath([float]$x,[float]$y,[float]$w,[float]$h,[float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x,$y,$d,$d,180,90); $p.AddArc($x+$w-$d,$y,$d,$d,270,90)
  $p.AddArc($x+$w-$d,$y+$h-$d,$d,$d,0,90); $p.AddArc($x,$y+$h-$d,$d,$d,90,90)
  $p.CloseFigure(); return $p
}

function New-Canvas([string]$name) {
  $bmp = New-Object System.Drawing.Bitmap($W,$H)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $rect = New-Object System.Drawing.Rectangle(0,0,$W,$H)
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect,$navy,$navy2,25)
  $g.FillRectangle($brush,$rect); $brush.Dispose()
  $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(20,90,255,190))
  $g.FillEllipse($glow,1250,-420,900,900); $glow.Dispose()
  return @{ Bitmap=$bmp; Graphics=$g; Name=$name }
}

function Finish-Canvas($c) {
  $p = Join-Path $out ($c.Name + '.png')
  $c.Bitmap.Save($p,[System.Drawing.Imaging.ImageFormat]::Png)
  $c.Graphics.Dispose(); $c.Bitmap.Dispose()
}

function Font([float]$size,[bool]$bold=$false) {
  $family = if ($bold) { $fontBold } else { $fontRegular }
  return New-Object System.Drawing.Font($family,$size,[System.Drawing.FontStyle]::Regular,[System.Drawing.GraphicsUnit]::Pixel)
}

function Draw-Text($g,[string]$text,[float]$x,[float]$y,[float]$w,[float]$h,[float]$size,[System.Drawing.Color]$color,[bool]$bold=$false,[string]$align='Near') {
  $f = Font $size $bold; $b = New-Object System.Drawing.SolidBrush($color)
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::$align
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Near
  $sf.Trimming = [System.Drawing.StringTrimming]::EllipsisWord
  $sf.FormatFlags = [System.Drawing.StringFormatFlags]::LineLimit
  $g.DrawString($text,$f,$b,(New-Object System.Drawing.RectangleF($x,$y,$w,$h)),$sf)
  $sf.Dispose(); $b.Dispose(); $f.Dispose()
}

function Draw-Card($g,[float]$x,[float]$y,[float]$w,[float]$h,[int]$alpha=225) {
  $path = New-RoundPath $x $y $w $h 28
  $fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb($alpha,245,249,255))
  $line = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(70,150,190,255),2)
  $g.FillPath($fill,$path); $g.DrawPath($line,$path)
  $line.Dispose(); $fill.Dispose(); $path.Dispose()
}

function Draw-Header($g,[string]$eyebrow,[string]$title,[string]$subtitle='') {
  Draw-Text $g $eyebrow.ToUpper() 96 62 1728 36 24 $teal $true
  Draw-Text $g $title 96 104 1728 100 64 $ink $true
  if ($subtitle) { Draw-Text $g $subtitle 100 205 1660 74 30 $muted $false }
}

function Draw-Logo($g,[float]$x,[float]$y,[float]$size) {
  $logo = [System.Drawing.Image]::FromFile((Join-Path $public 'mantis-logo-96.png'))
  $g.DrawImage($logo,$x,$y,$size,$size); $logo.Dispose()
}

function Draw-ImageContain($g,[string]$path,[float]$x,[float]$y,[float]$w,[float]$h,[bool]$card=$true) {
  if ($card) { Draw-Card $g $x $y $w $h 245 }
  $img = [System.Drawing.Image]::FromFile($path)
  $scale = [Math]::Min(($w-36)/$img.Width,($h-36)/$img.Height)
  $dw=$img.Width*$scale; $dh=$img.Height*$scale; $dx=$x+($w-$dw)/2; $dy=$y+($h-$dh)/2
  $g.DrawImage($img,$dx,$dy,$dw,$dh); $img.Dispose()
}

function Draw-Footer($g,[string]$section,[int]$step) {
  Draw-Text $g 'MANTIS · XIV FERIA DE CIENCIA, TECNOLOGÍA E INNOVACIÓN USTA 2026' 96 1018 1500 30 18 $muted $true
  Draw-Text $g $section 1490 1018 330 30 18 $teal $true 'Far'
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(80,255,255,255),3)
  $g.DrawLine($pen,96,996,1824,996); $pen.Dispose()
  $prog = New-Object System.Drawing.Pen($green,5)
  $g.DrawLine($prog,96,996,96+(1728*$step/14),996); $prog.Dispose()
}

function Draw-Bullet($g,[string]$text,[float]$x,[float]$y,[float]$w,[System.Drawing.Color]$color=$ink) {
  $b = New-Object System.Drawing.SolidBrush($green); $g.FillEllipse($b,$x,$y+13,14,14); $b.Dispose()
  Draw-Text $g $text ($x+32) $y $w 80 31 $color $false
}

# 01 · Portada
$c=New-Canvas '01_portada'; $g=$c.Graphics
$hero=[System.Drawing.Image]::FromFile((Join-Path $assets 'industrial-hero.jpg')); $g.DrawImage($hero,0,0,$W,$H); $hero.Dispose()
$veil=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(150,4,16,38)); $g.FillRectangle($veil,0,0,$W,$H); $veil.Dispose()
Draw-Logo $g 105 105 132
Draw-Text $g 'MANTIS' 105 280 1200 130 92 $ink $true
Draw-Text $g 'Gestión visual y trazable del mantenimiento preventivo' 110 405 1380 100 43 $green $true
Draw-Text $g 'Gabriel Santiago Calderón Ortiz · Ingeniería Mecánica' 110 555 1500 54 31 $ink $false
Draw-Text $g 'Universidad Santo Tomás · Seccional Villavicencio' 110 615 1500 50 28 $muted $false
Draw-Text $g 'XIV Feria de Ciencia, Tecnología e Innovación USTA 2026' 110 835 1500 45 24 $teal $true
Finish-Canvas $c

# 02 · Problema y objetivo
$c=New-Canvas '02_problema_objetivo'; $g=$c.Graphics; Draw-Header $g 'El problema' 'Información dispersa, decisiones lentas' 'Hojas de cálculo, documentos y evidencias separadas dificultan priorizar y comprobar el mantenimiento.'
Draw-ImageContain $g (Join-Path $assets 'office-inventario.png') 100 320 805 475
Draw-ImageContain $g (Join-Path $assets 'office-servicios.png') 1015 320 805 475
Draw-Card $g 260 835 1400 110 220
Draw-Text $g 'OBJETIVO' 300 860 200 32 21 $violet $true
Draw-Text $g 'Evaluar si Mantis reduce el tiempo y los errores frente a un método basado en Office.' 500 850 1110 65 30 ([System.Drawing.Color]::FromArgb(15,28,52)) $true
Draw-Footer $g 'INTRODUCCIÓN' 2; Finish-Canvas $c

# 03 · STEAM
$c=New-Canvas '03_steam'; $g=$c.Graphics; Draw-Header $g 'Metodología' 'Una solución construida desde STEAM' 'El prototipo conecta fundamento técnico, desarrollo web, medición y diseño visual.'
$labels=@(
  @('S','Ciencia','Mantenimiento preventivo y RCM',$green),
  @('T','Tecnología','Aplicación web adaptable',$teal),
  @('E','Ingeniería','Tareas vinculadas a fallas',$amber),
  @('A','Arte','Prioridades visibles de un vistazo',$violet),
  @('M','Matemáticas','Índice preventivo por horas',$green)
)
for($i=0;$i -lt 5;$i++){
  $x=85+$i*366; Draw-Card $g $x 350 330 455 230
  $circle=New-Object System.Drawing.SolidBrush($labels[$i][3]); $g.FillEllipse($circle,$x+105,390,120,120); $circle.Dispose()
  Draw-Text $g $labels[$i][0] ($x+105) 412 120 72 52 $navy $true 'Center'
  Draw-Text $g $labels[$i][1] ($x+28) 545 274 54 31 $navy $true 'Center'
  Draw-Text $g $labels[$i][2] ($x+28) 610 274 120 25 ([System.Drawing.Color]::FromArgb(60,76,103)) $false 'Center'
}
Draw-Footer $g 'METODOLOGÍA' 3; Finish-Canvas $c

# 04 · Cálculo
$c=New-Canvas '04_indice'; $g=$c.Graphics; Draw-Header $g 'Cómo prioriza Mantis' 'Índice preventivo transparente' 'La aplicación no adivina: calcula, explica y conserva la fuente de cada registro.'
Draw-Card $g 140 330 1640 410 235
Draw-Text $g 'horas para el próximo servicio' 250 385 630 50 33 $navy2 $true 'Center'
Draw-Text $g 'intervalo de mantenimiento' 250 585 630 50 33 $navy2 $true 'Center'
Draw-Text $g '× 100' 1000 485 240 70 48 $violet $true 'Center'
$p=New-Object System.Drawing.Pen($violet,5); $g.DrawLine($p,240,535,900,535); $p.Dispose()
Draw-Text $g '≤ 15 %' 1320 410 310 80 58 $navy $true 'Center'
Draw-Text $g 'ATENCIÓN PRÓXIMA' 1260 515 430 52 27 ([System.Drawing.Color]::FromArgb(170,92,22)) $true 'Center'
Draw-Text $g 'Cada lectura y servicio guarda responsable, fecha y evidencia.' 350 805 1220 65 31 $ink $true 'Center'
Draw-Footer $g 'METODOLOGÍA' 4; Finish-Canvas $c

# 05 · Compresor
$c=New-Canvas '05_compresor'; $g=$c.Graphics; Draw-Header $g 'Demostración' 'El sistema señala qué atender primero' 'El compresor debía recibir servicio a las 2.500 h y acumula 47 h de retraso.'
Draw-ImageContain $g (Join-Path $assets 'mantis-detalle.png') 145 300 620 645
Draw-Card $g 855 320 860 565 235
Draw-Text $g 'MANTENIMIENTO VENCIDO' 930 380 710 45 26 ([System.Drawing.Color]::FromArgb(194,47,68)) $true 'Center'
Draw-Text $g '47 h' 930 445 710 110 82 ([System.Drawing.Color]::FromArgb(194,47,68)) $true 'Center'
Draw-Text $g '2.000 h + 500 h = 2.500 h' 960 600 650 54 34 $navy $true 'Center'
Draw-Text $g 'Próximo servicio programado' 960 660 650 42 24 ([System.Drawing.Color]::FromArgb(65,82,108)) $false 'Center'
Draw-Text $g '2.547 h − 2.500 h = 47 h' 960 745 650 54 34 $violet $true 'Center'
Draw-Text $g 'Retraso actual' 960 805 650 42 24 ([System.Drawing.Color]::FromArgb(65,82,108)) $false 'Center'
Draw-Footer $g 'DEMOSTRACIÓN' 5; Finish-Canvas $c

# 06 · Registrar servicio
$c=New-Canvas '06_servicio'; $g=$c.Graphics; Draw-Header $g 'Demostración' 'Registrar una intervención con evidencia' 'Mantis guía el registro y conserva el horómetro actual, la fecha, el responsable y la fuente.'
Draw-ImageContain $g (Join-Path $assets 'mantis-servicio-1.png') 120 300 800 630
Draw-ImageContain $g (Join-Path $assets 'mantis-servicio-2.png') 1000 300 800 630
Draw-Footer $g 'DEMOSTRACIÓN' 6; Finish-Canvas $c

# 07 · Trazabilidad RCM
$c=New-Canvas '07_trazabilidad'; $g=$c.Graphics; Draw-Header $g 'Demostración' 'Del servicio a la trazabilidad' 'El siguiente servicio queda programado a las 3.000 h y la intervención aparece en el historial.'
Draw-ImageContain $g (Join-Path $assets 'mantis-detalle.png') 185 305 650 610
Draw-Card $g 930 330 760 500 225
Draw-Bullet $g 'Historial de lecturas y servicios' 1005 405 610
Draw-Bullet $g 'Fuente asociada a cada registro' 1005 515 610
Draw-Bullet $g 'Casos RCM con puerta de calidad' 1005 625 610
Draw-Text $g 'La decisión final siempre la valida una persona.' 1000 745 620 60 26 ([System.Drawing.Color]::FromArgb(61,76,103)) $true 'Center'
Draw-Footer $g 'DEMOSTRACIÓN' 7; Finish-Canvas $c

# 08 · Experimento
$c=New-Canvas '08_experimento'; $g=$c.Graphics; Draw-Header $g 'Evaluación experimental' 'Las mismas tareas, dos métodos' 'Comparación pareada con tiempos y errores observados.'
$methods=@(@('OFFICE',[System.Drawing.Color]::FromArgb(80,83,210)),@('MANTIS',$teal))
for($i=0;$i -lt 2;$i++){ $x=180+$i*990; Draw-Card $g $x 315 570 500 235; $b=New-Object System.Drawing.SolidBrush($methods[$i][1]); $g.FillEllipse($b,$x+210,365,150,150); $b.Dispose(); Draw-Text $g $methods[$i][0] $x 410 570 60 34 $navy $true 'Center'; Draw-Text $g "1. Ubicar la máquina vencida`n`n2. Registrar el mantenimiento`n`n3. Confirmar los datos" ($x+70) 555 430 220 29 ([System.Drawing.Color]::FromArgb(42,57,84)) $true }
Draw-Text $g 'Prueba piloto: 3 participantes   ·   Segunda prueba: 5 participantes' 300 865 1320 50 29 $ink $true 'Center'
Draw-Footer $g 'EXPERIMENTO' 8; Finish-Canvas $c

# 09 · Piloto
$c=New-Canvas '09_piloto'; $g=$c.Graphics; Draw-Header $g 'Resultados' 'Dos pruebas, la misma tendencia' 'En la prueba piloto, los tres participantes fueron más rápidos con Mantis.'
Draw-ImageContain $g (Join-Path $graphs 'resumen_dos_pruebas.png') 110 285 1700 650
Draw-Text $g 'Evidencia preliminar · n = 3 y n = 5 · datos simulados' 400 945 1120 38 20 $muted $true 'Center'
Draw-Footer $g 'RESULTADOS' 9; Finish-Canvas $c

# 10 · Segunda prueba
$c=New-Canvas '10_segunda_prueba'; $g=$c.Graphics; Draw-Header $g 'Resultados' '43,9 % menos tiempo promedio' 'La segunda prueba conservó también el caso en el que Office fue más rápido.'
Draw-ImageContain $g (Join-Path $graphs 'prueba2_tiempo_por_participante.png') 100 290 1170 640
Draw-Card $g 1335 320 485 540 235
Draw-Text $g '4 de 5' 1370 375 415 100 66 $navy $true 'Center'
Draw-Text $g 'participantes fueron más rápidos con Mantis' 1390 490 375 100 28 ([System.Drawing.Color]::FromArgb(42,57,84)) $true 'Center'
Draw-Text $g '268,3 s → 150,6 s' 1380 640 395 60 33 $violet $true 'Center'
Draw-Text $g '2 errores con Office · 1 con Mantis' 1390 740 375 65 24 ([System.Drawing.Color]::FromArgb(88,44,60)) $true 'Center'
Draw-Text $g 'Evidencia preliminar · muestra pequeña · datos simulados · orden Office → Mantis' 300 945 1320 38 19 $muted $true 'Center'
Draw-Footer $g 'RESULTADOS' 10; Finish-Canvas $c

# 11 · Hallazgo
$c=New-Canvas '11_hallazgo'; $g=$c.Graphics; Draw-Header $g 'Hallazgo principal' 'La mayor diferencia estuvo en registrar' 'El flujo guiado reduce búsqueda, repetición y omisiones.'
Draw-ImageContain $g (Join-Path $graphs 'prueba2_tiempo_por_tarea.png') 110 290 1220 650
Draw-Card $g 1390 355 390 440 235
Draw-Text $g '189,4 s' 1420 410 330 75 52 $navy $true 'Center'
Draw-Text $g 'Office' 1420 500 330 45 25 ([System.Drawing.Color]::FromArgb(77,77,208)) $true 'Center'
Draw-Text $g '110,2 s' 1420 610 330 75 52 ([System.Drawing.Color]::FromArgb(18,143,126)) $true 'Center'
Draw-Text $g 'Mantis' 1420 700 330 45 25 ([System.Drawing.Color]::FromArgb(18,143,126)) $true 'Center'
Draw-Footer $g 'CONCLUSIONES' 11; Finish-Canvas $c

# 12 · Impacto
$c=New-Canvas '12_impacto'; $g=$c.Graphics; Draw-Header $g 'Impacto' 'Información clara para cuidar los equipos' 'Priorizar a tiempo ayuda a evitar fallas, reparaciones costosas y registros dispersos.'
Draw-Card $g 140 345 760 460 225; Draw-Card $g 1020 345 760 460 225
$b=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(244,132,48)); $g.FillEllipse($b,225,430,170,170); $b.Dispose(); Draw-Text $g '9' 225 470 170 95 64 ([System.Drawing.Color]::White) $true 'Center'
Draw-Text $g 'INDUSTRIA E INNOVACIÓN' 430 440 390 95 32 $navy $true
Draw-Text $g 'Procesos más confiables y trazables.' 430 570 390 90 27 ([System.Drawing.Color]::FromArgb(52,68,95)) $false
$b=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(191,139,46)); $g.FillEllipse($b,1105,430,170,170); $b.Dispose(); Draw-Text $g '12' 1105 470 170 95 64 ([System.Drawing.Color]::White) $true 'Center'
Draw-Text $g 'CONSUMO RESPONSABLE' 1310 440 390 95 32 $navy $true
Draw-Text $g 'Más vida útil y menos papel.' 1310 570 390 90 27 ([System.Drawing.Color]::FromArgb(52,68,95)) $false
Draw-Footer $g 'SOSTENIBILIDAD' 12; Finish-Canvas $c

# 13 · Siguiente paso
$c=New-Canvas '13_siguiente_paso'; $g=$c.Graphics; Draw-Header $g 'Trabajo futuro' 'Del prototipo al laboratorio real' 'La evidencia abre una ruta clara para la siguiente etapa.'
Draw-Card $g 180 330 1560 500 220
$steps=@('1  Probar con responsables del laboratorio','2  Cargar información real de los activos','3  Repetir con más participantes','4  Alternar el orden Office ↔ Mantis')
for($i=0;$i -lt 4;$i++){ Draw-Bullet $g $steps[$i] 300 (405+$i*100) 1250 ([System.Drawing.Color]::FromArgb(35,51,78)) }
Draw-Footer $g 'TRABAJO FUTURO' 13; Finish-Canvas $c

# 14 · Cierre
$c=New-Canvas '14_cierre'; $g=$c.Graphics
Draw-Logo $g 860 150 200
Draw-Text $g 'MANTIS' 240 390 1440 110 80 $ink $true 'Center'
Draw-Text $g 'Información clara para cuidar las máquinas con las que aprendemos.' 300 525 1320 115 40 $green $true 'Center'
Draw-Text $g 'mantis.juancalderonx.chatgpt.site' 390 720 1140 60 31 $ink $false 'Center'
Draw-Text $g 'Gabriel Santiago Calderón Ortiz · Universidad Santo Tomás' 340 855 1240 45 24 $muted $false 'Center'
Draw-Footer $g 'CIERRE' 14; Finish-Canvas $c

Write-Host "Escenas generadas en $out"

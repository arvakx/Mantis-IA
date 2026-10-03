param(
  [Parameter(Mandatory=$true)][string]$AudioPath,
  [int]$ChunkSeconds = 7
)

Add-Type -AssemblyName System.Speech
$ffmpeg = 'C:\Program Files\SOLIDWORKS Corp\SOLIDWORKS\FloXpress\bin\ffmpeg.exe'
$chunkDir = Join-Path $PSScriptRoot 'audio_chunks'
New-Item -ItemType Directory -Force -Path $chunkDir | Out-Null
Get-ChildItem -LiteralPath $chunkDir -File | Remove-Item -Force

& $ffmpeg -hide_banner -loglevel error -y -i $AudioPath -f segment -segment_time $ChunkSeconds -ar 16000 -ac 1 -c:a pcm_s16le (Join-Path $chunkDir 'chunk_%03d.wav')

$index = 0
foreach ($file in (Get-ChildItem -LiteralPath $chunkDir -Filter 'chunk_*.wav' | Sort-Object Name)) {
  $recognizer = [System.Speech.Recognition.SpeechRecognitionEngine]::new()
  $recognizer.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
  $recognizer.SetInputToWaveFile($file.FullName)
  $parts = @()
  try {
    while ($true) {
      $result = $recognizer.Recognize([TimeSpan]::FromSeconds(10))
      if ($null -eq $result) { break }
      $parts += $result.Text
    }
  } catch [System.InvalidOperationException] {
  } finally {
    $recognizer.Dispose()
  }
  $start = $index * $ChunkSeconds
  '{0:000}-{1:000}: {2}' -f $start,($start+$ChunkSeconds),($parts -join ' ')
  $index++
}

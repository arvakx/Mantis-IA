param([Parameter(Mandatory=$true)][string]$WavePath)

Add-Type -AssemblyName System.Speech
$recognizer = [System.Speech.Recognition.SpeechRecognitionEngine]::new()
$recognizer.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
$recognizer.SetInputToWaveFile((Resolve-Path $WavePath))
try {
  while ($true) {
    $result = $recognizer.Recognize([TimeSpan]::FromSeconds(30))
    if ($null -eq $result) { break }
    $start = $result.Audio.AudioPosition.TotalSeconds
    $duration = $result.Audio.Duration.TotalSeconds
    '{0,7:0.00}-{1,7:0.00} [{2:0.00}] {3}' -f $start,($start+$duration),$result.Confidence,$result.Text
  }
} catch [System.InvalidOperationException] {
} finally {
  $recognizer.Dispose()
}

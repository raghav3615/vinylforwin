[CmdletBinding()]
Param()

Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { 
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and 
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' 
})[0]

function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    return $netTask.Result
}

$SessionManagerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]
$sessionManager = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) $SessionManagerType

$currentSession = $sessionManager.GetCurrentSession()

if ($currentSession) {
    $mediaPropertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]
    $mediaProperties = Await ($currentSession.TryGetMediaPropertiesAsync()) $mediaPropertiesType
    
    $result = @{
        Source = $currentSession.SourceAppUserModelId
        Title = $mediaProperties.Title
        Artist = $mediaProperties.Artist
    }
    $result | ConvertTo-Json -Compress
} else {
    Write-Output "null"
}

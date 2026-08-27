try {
  $r = Invoke-WebRequest -Uri 'https://map.pogen.im/payment-result?status=success&type=source-code&invoice=TEST&token=abc' -Method Get -MaximumRedirection 0
  Write-Output $r.StatusCode
  Write-Output $r.BaseResponse.ResponseUri
} catch {
  Write-Output $_.Exception.Response.StatusCode.value__
  Write-Output $_.Exception.Response.Headers.Location
}

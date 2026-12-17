// Loopback reachability check only. No storage, network requests or logging.
$done({
  status: "HTTP/1.1 200 OK",
  headers: {"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store","Connection":"close"},
  body: "QX OK"
});

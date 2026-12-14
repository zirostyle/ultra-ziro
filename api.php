<?php
// Same-origin proxy: /ultra-ziro/api.php/scores -> Node API /api/scores
$path = isset($_GET['path']) ? $_GET['path'] : (isset($_SERVER['PATH_INFO']) ? $_SERVER['PATH_INFO'] : '');
unset($_GET['path']);
$qs = $_GET ? '?' . http_build_query($_GET) : '';
$url = 'http://127.0.0.1:3925/api' . $path . $qs;
$method = $_SERVER['REQUEST_METHOD'];
$body = file_get_contents('php://input');
$ctx = stream_context_create(['http' => [
  'method' => $method,
  'header' => "Content-Type: application/json\r\nX-Forwarded-For: " . ($_SERVER['REMOTE_ADDR'] ?? '') . "\r\n",
  'content' => $body,
  'ignore_errors' => true,
  'timeout' => 8,
]]);
$resp = @file_get_contents($url, false, $ctx);
if ($resp === false) {
  http_response_code(502);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode(['error' => 'api unavailable']);
  exit;
}
if (isset($http_response_header[0]) && preg_match('#\s(\d{3})\s#', $http_response_header[0], $m)) {
  http_response_code((int)$m[1]);
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
echo $resp;

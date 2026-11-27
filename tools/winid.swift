import CoreGraphics
let list = CGWindowListCopyWindowInfo([.optionAll], kCGNullWindowID) as! [[String: Any]]
for w in list where (w[kCGWindowOwnerName as String] as? String) == "Spotify" {
  let b = w[kCGWindowBounds as String] as! [String: Any]
  if let h = b["Height"] as? Double, h > 400 { print(w[kCGWindowNumber as String]!); break }
}

import Foundation
import CryptoKit

// The verification process receives public information only.
let args = CommandLine.arguments
guard args.count == 4,
      let info = try PropertyListSerialization.propertyList(
        from: Data(contentsOf: URL(fileURLWithPath: args[1])), format: nil) as? [String: Any],
      let encoded = info["SUPublicEDKey"] as? String,
      let publicKey = Data(base64Encoded: encoded),
      let signature = Data(base64Encoded: args[3]) else {
  fputs("Missing Sparkle public key or signature.\n", stderr)
  exit(1)
}
let key = try Curve25519.Signing.PublicKey(rawRepresentation: publicKey)
let image = try Data(contentsOf: URL(fileURLWithPath: args[2]), options: .mappedIfSafe)
guard key.isValidSignature(signature, for: image) else {
  fputs("Update signature does not match the key embedded in yatt.\n", stderr)
  exit(1)
}

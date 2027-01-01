import Foundation

let fs = FileManager.default
let root = fs.temporaryDirectory.appendingPathComponent("yatt-scripts-" + UUID().uuidString)
let dir = root.appendingPathComponent("Demo")
let src = dir.appendingPathComponent("src")
try fs.createDirectory(at: src, withIntermediateDirectories: true)
defer { try? fs.removeItem(at: root) }

func write(_ file: String, _ text: String) throws {
  try text.write(to: dir.appendingPathComponent(file), atomically: true, encoding: .utf8)
}
func tasks() -> [String] {
  ProjectScript.discover(from: src.path, home: root.path).tasks.map(\.command)
}

try write("package.json", """
{"scripts":{"test:ui":"echo hi","-x":"skip","x;echo":"skip","dev":"vite","unsafe\\nname":"skip","oops":5}}
""")
try write("Makefile", """
.PHONY: build
SHELL := /bin/sh
VAR = a: b
FILE := $(shell touch never)
build test: shared
\t@echo safe
define hidden
fake:
endef
%.o: %.c
build: more
""")
try write("justfile", """
preview:
    echo ready
deploy destination:
    echo params
[private]
internal:
    echo hidden
_local:
    echo local
""")
precondition(tasks() == ["npm run dev","npm run test:ui","make -f Makefile build","make -f Makefile test","just --justfile justfile preview"])
precondition(!fs.fileExists(atPath: dir.appendingPathComponent("never").path))
try write("pnpm-lock.yaml","")
precondition(tasks().first == "pnpm run dev")
try write("package.json", #"{"scripts":{"dev":"vite"},"packageManager":"yarn@4.0.0"}"#)
precondition(tasks().first == "yarn run dev")
try write("package.json","{broken")
precondition(tasks().count == 3)
try write("Makefile",String(repeating:"x",count:1024*1024+1))
precondition(tasks() == ["just --justfile justfile preview"])
try write("src/.git","gitdir: ../elsewhere")
precondition(tasks().isEmpty)
try fs.createSymbolicLink(at: src.appendingPathComponent("justfile"), withDestinationURL: dir.appendingPathComponent("justfile"))
precondition(tasks().isEmpty)
print("Verified project task discovery, package managers, safe names and repository boundaries.")

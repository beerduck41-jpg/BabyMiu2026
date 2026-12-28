"""Keep the entry script and its imports on the same release in browser caches."""
import json
from pathlib import Path
import re
import subprocess

LEGACY_RELEASE = "9b9e1ed024fd24f45652797ba9778ee16825cd5a"
PUBLIC = Path("public")


def git(*args):
    return subprocess.check_output(["git", *args])


def historical_modules(commit):
    for name in git("ls-tree", "--name-only", f"{commit}:public").decode().splitlines():
        if name.endswith(".js"):
            yield name, git("show", f"{commit}:public/{name}")


def store_modules(directory, modules):
    directory.mkdir(parents=True, exist_ok=True)
    for name, body in modules:
        (directory / name).write_bytes(body)


def main():
    commit = git("rev-parse", "HEAD").decode().strip()
    version = commit[:12]
    release = PUBLIC / "_release"
    current = [(p.name, p.read_bytes()) for p in sorted(PUBLIC.glob("*.js"))]
    store_modules(release / version, current)
    previous = git("rev-list", "--first-parent", "--max-count=5", "HEAD").decode().splitlines()[1:]
    for ancestor in previous:
        modules = list(historical_modules(ancestor))
        if any(name == "asset-load.js" for name, _ in modules):
            store_modules(release / ancestor[:12], modules)

    # Cached HTML from the pre-optimization release can still resolve its original unversioned scripts.
    store_modules(PUBLIC, historical_modules(LEGACY_RELEASE))

    html = PUBLIC / "index.html"
    source = html.read_text(encoding="utf-8")
    updated, count = re.subn(r'(<script type="module" src=")\./app\.js(">)',
                              rf'\g<1>./_release/{version}/app.js\2', source)
    if count != 1:
        raise ValueError("Could not identify the report entry module")
    html.write_text(updated, encoding="utf-8")
    (PUBLIC / "release.json").write_text(
        json.dumps({"version": version, "commit": commit}, separators=(",", ":")) + "\n",
        encoding="utf-8")


if __name__ == "__main__":
    main()

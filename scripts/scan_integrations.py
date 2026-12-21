"""Run with a fresh temporary cache directory. Output candidates only."""
import concurrent.futures as cf
import json
import re
import sys
import tomllib
from pathlib import Path
import requests

cache = Path(sys.argv[1])
graph = json.loads(Path("data/landscape-ecosystem.json").read_text())
items = requests.get("http://127.0.0.1:3000/api/landscape-live/data/full.json", timeout=60).json()["items"]
names = {i["name"] for i in items}
repos = {i["name"]: i["open_digger"].get("repositoryName") for i in items}
repos.update({k:v[0] for k,v in graph["stars"].items()})
repos.update(json.loads(Path("data/ecosystem-repos.json").read_text()))
extra = {"Codex":"codex-rs/Cargo.toml","Goose":"crates/goose/Cargo.toml","Dify":"api/pyproject.toml",
         "AutoGPT":"autogpt_platform/backend/pyproject.toml","OpenCode":"packages/opencode/package.json",
         "Continue":"core/package.json","Mastra":"packages/core/package.json","n8n":"packages/@n8n/nodes-langchain/package.json",
         "Agno":"libs/agno/pyproject.toml","crewAI":"lib/crewai/pyproject.toml","SGLang":"python/pyproject.toml"}


def fetch(job):
    name, repo, path = job
    file = cache / (repo.replace("/", "_") + "__" + path.replace("/", "_"))
    if file.exists():
        return file.read_text()
    result = requests.get(f"https://raw.githubusercontent.com/{repo}/HEAD/{path}",timeout=12)
    if result.status_code != 404:
        result.raise_for_status()
    text = result.text if result.ok else ""
    file.write_text(text)
    return text


def scan():
    jobs = [(n,r,p) for n,r in repos.items() if n in names and r
            for p in ["README.md","package.json","Cargo.toml","go.mod","pyproject.toml","requirements.txt", "pom.xml", *([extra[n]] if n in extra else [])]]
    with cf.ThreadPoolExecutor(14) as pool:
        tasks = {pool.submit(fetch,j):j for j in jobs}
        for f in cf.as_completed(tasks):
            if f.exception():
                print(tasks[f], type(f.exception()).__name__, file=sys.stderr)
            elif f.result():
                yield (*tasks[f],f.result())


def dependencies(path, text):
    if path.endswith("package.json"):
        doc = json.loads(text)
        for key in ("dependencies", "peerDependencies", "optionalDependencies"):
            for package in doc.get(key, {}):
                yield package, key != "dependencies"
    elif path.endswith("Cargo.toml"):
        doc = tomllib.loads(text)
        for package, spec in doc.get("dependencies", {}).items():
            attrs = spec if isinstance(spec, dict) else {}
            yield attrs.get("package", package), bool(attrs.get("optional"))
    elif path == "go.mod":
        for line in text.splitlines():
            match = re.fullmatch(r"\s*(?:require\s+)?(\S+)\s+v\S+\s*", line)
            if match:
                yield match[1], False
    elif path == "pom.xml":
        from xml.etree import ElementTree
        root = ElementTree.fromstring(text)
        for dep in root.findall("./{*}dependencies/{*}dependency"):
            if dep.findtext("{*}scope") != "test":
                yield dep.findtext("{*}groupId","")+":"+dep.findtext("{*}artifactId",""), dep.findtext("{*}optional")=="true"
    else:
        from packaging.requirements import Requirement, InvalidRequirement
        if path == "requirements.txt":
            lines = text.splitlines()
        else:
            doc = tomllib.loads(text)
            lines = doc.get("project", {}).get("dependencies", [])
            for key, spec in doc.get("tool", {}).get("poetry", {}).get("dependencies", {}).items():
                yield key, isinstance(spec,dict) and spec.get("optional",False)
        for line in lines:
            try:
                req = Requirement(line.split("#")[0].strip())
                yield req.name.lower().replace("_","-"), bool(req.marker)
            except InvalidRequirement:
                continue


def candidates():
    packages = json.loads(Path("data/ecosystem-packages.json").read_text())
    for name, repo, path, text in scan():
        url = f"https://github.com/{repo}/blob/HEAD/{path}"
        if path == "README.md":
            for num,line in enumerate(text.splitlines(),1):
                if any(hit.casefold() != name.casefold() for hit in doc_pattern.findall(line)):
                    yield [name,"review",line[:240],url+"#L"+str(num)]
            continue
        try:
            for key, optional in dependencies(path,text):
                if key not in packages:
                    continue
                other, purpose = packages[key]
                if other in names and other != name:
                    yield [name,other,("Optional or conditional" if optional else "Declared dependency")+f": {key} for {purpose}.",url]
        except (ValueError, SyntaxError) as exc:
            print(repo,path,str(exc)[:100],file=sys.stderr)


if __name__ == "__main__":
    for name in sorted(names):
        if not repos.get(name):
            print(json.dumps(["missing_repository",name]))
    doc_terms = names | {"MCP", "A2A"}
    doc_pattern = re.compile(r"(?<!\w)(?:" + "|".join(map(re.escape, sorted(doc_terms,key=len,reverse=True))) + r")(?!\w)", re.I)
    current = {(e["consumer"], e["provider"]): e for e in graph["edges"]}
    assert len(current) == len(graph["edges"]), "Duplicate project pair"
    found = set()
    for entry in candidates():
        key = tuple(entry[:2])
        if key in current and current[key]["source"] == entry[3] and current[key]["usage"] == entry[2]:
            found.add(key)
        else:
            print(json.dumps(entry,ensure_ascii=False))
    for pair, edge in current.items():
        if pair not in found:
            print(json.dumps(["recheck", edge], ensure_ascii=False))

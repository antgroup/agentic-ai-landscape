"""Run from repo root with the local site running. Print candidate JSON for review."""
import concurrent.futures as cf
import json
import re
import tomllib
from datetime import datetime, timezone

import requests
from dotenv import dotenv_values

items = requests.get("http://127.0.0.1:3000/api/landscape-live/data/full.json", timeout=60).json()["items"]
repos = {i["name"]: i["open_digger"].get("repositoryName") for i in items}
repos.update({"PyTorch":"pytorch/pytorch", "LangChain":"langchain-ai/langchain",
              "Transformers":"huggingface/transformers", "Ray":"ray-project/ray",
              "Milvus":"milvus-io/milvus", "Chroma":"chroma-core/chroma",
              "SGLang":"sgl-project/sglang", "Open WebUI":"open-webui/open-webui",
              "LiteLLM":"BerriAI/litellm", "vLLM":"vllm-project/vllm",
              "Safetensors":"huggingface/safetensors", "LanceDB":"lancedb/lancedb"})
packages = {
    "torch": ("PyTorch","tensor operations and neural networks"),
    "transformers": ("Transformers","model and tokenizer loading"),
    "ray": ("Ray","distributed execution"),
    "vllm": ("vLLM","model inference"),
    "sglang": ("SGLang","model serving"),
    "litellm": ("LiteLLM","model provider API calls"),
    "safetensors": ("Safetensors","reading or writing model weights"),
    "pymilvus": ("Milvus","vector search via the Python client"),
    "chromadb": ("Chroma","vector storage and retrieval"),
    "lancedb": ("LanceDB","vector storage and retrieval"),
    "langchain": ("LangChain","LLM application workflows"),
    "langchain-core": ("LangChain","shared interfaces for LLM applications"),
    "langgraph": ("LangGraph","stateful agent workflows"),
    "mlflow": ("MLflow","experiment tracking"),
    "langfuse": ("Langfuse","LLM tracing"),
    "gradio": ("Gradio","interactive web interfaces"),
    "streamlit": ("Streamlit","interactive web applications"),
    "deepspeed": ("DeepSpeed","distributed model execution"),
    "trl": ("TRL","language model fine-tuning"),
    "flash-attn": ("FlashAttention","optimized attention kernels"),
    "pgvector": ("pgvector","vector queries in PostgreSQL"),
}


def scan(pair):
    name, repo = pair
    if not repo:
        return []
    path = {"SGLang":"python/pyproject.toml","Transformers":"setup.py"}.get(name,"pyproject.toml")
    if path == "setup.py":
        return []
    response = requests.get(f"https://raw.githubusercontent.com/{repo}/HEAD/{path}", timeout=12)
    if response.status_code == 404:
        return []
    response.raise_for_status()
    doc = tomllib.loads(response.text)
    project = doc.get("project", {})
    required = project.get("dependencies", []) + list(doc.get("tool", {}).get("poetry", {}).get("dependencies", {}))
    optional = project.get("optional-dependencies", {})
    seen = set()
    edges = []
    for group, requirements in [("", required), *optional.items()]:
        if re.search("test|dev|docs|bench|lint|example", group, re.I):
            continue
        for req in requirements:
            key = re.split(r"[^a-z0-9_.-]", req.lower().strip())[0].replace("_","-")
            if key not in packages:
                continue
            target, use = packages[key]
            if name == target or target in seen or target not in repos:
                continue
            seen.add(target)
            label = f"Optional ({group})" if group else "Declared dependency"
            edges.append([name,target,f"{label}: {key} for {use}.",f"https://github.com/{repo}/blob/HEAD/{path}"])
    return edges


token = dotenv_values(".env").get("GITHUB_TOKEN")
def stars(name):
    repo = repos[name]
    if not repo:
        return None
    response = requests.get(f"https://api.github.com/repos/{repo}", timeout=15,
                            headers={"Authorization":f"Bearer {token}"} if token else {})
    response.raise_for_status()
    return response.json()["stargazers_count"]


if __name__ == "__main__":
    import sys
    edges = [["LangChain","NucliaDB","Optional integration: the LangChain Community adapter indexes documents and searches NucliaDB.",
              "https://github.com/langchain-ai/langchain-community/blob/HEAD/libs/community/langchain_community/vectorstores/nucliadb.py"]]
    counts = {}
    with cf.ThreadPoolExecutor(8) as pool:
        for func, inputs in [(scan, repos.items()), (stars, repos.keys())]:
            jobs = {pool.submit(func, arg):arg for arg in inputs}
            for job in cf.as_completed(jobs):
                if job.exception():
                    print(jobs[job], type(job.exception()).__name__, file=sys.stderr)
                elif func == scan:
                    edges.extend(job.result())
                elif job.result() is not None:
                    counts[jobs[job]] = [repos[jobs[job]], job.result()]
    print(json.dumps(dict(month=datetime.now(timezone.utc).strftime("%Y-%m"), stars=counts, python_candidates=sorted(edges)),sort_keys=True))
